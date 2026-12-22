
import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { supabase } from '../lib/supabase'
import * as turf from '@turf/turf'

const AJMER_CENTER = [26.4499, 74.6399]
const LIGHTING_RADIUS_METERS = 100

const KNOWN_PLACES = [
  {
    keywords: ['ana sagar', 'anasagar'],
    lat: 26.475,
    lon: 74.625,
    name: 'Ana Sagar Lake, Ajmer',
  },
  {
    keywords: ['ajmer junction', 'ajmer railway station'],
    lat: 26.4583,
    lon: 74.6389,
    name: 'Ajmer Junction',
  },
]

async function geocode(place) {
  const cleanedPlace = place.trim()

  if (!cleanedPlace) {
    throw new Error('Please enter a location.')
  }

  const normalized = cleanedPlace.toLowerCase()

  const known = KNOWN_PLACES.find((item) =>
    item.keywords.some((keyword) => normalized.includes(keyword))
  )

  if (known) {
    return {
      lat: known.lat,
      lon: known.lon,
      name: `${known.name}, Rajasthan, India`,
    }
  }

  const queries = [
    `${cleanedPlace}, Ajmer, Rajasthan, India`,
    `${cleanedPlace}, Rajasthan, India`,
    cleanedPlace,
  ]

  for (const query of [...new Set(queries)]) {
    const params = new URLSearchParams({
      format: 'jsonv2',
      limit: '5',
      countrycodes: 'in',
      q: query,
    })

    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?${params}`
    )

    if (!response.ok) {
      throw new Error('Location service unavailable. Please try again.')
    }

    const results = await response.json()

    if (results.length > 0) {
      return {
        lat: Number(results[0].lat),
        lon: Number(results[0].lon),
        name: results[0].display_name,
      }
    }
  }

  throw new Error(
    `Location not found: ${cleanedPlace}. Try a nearby landmark or full address.`
  )
}

function distanceInMeters(lat1, lon1, lat2, lon2) {
  const toRad = (value) => (value * Math.PI) / 180
  const earthRadius = 6371000

  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) ** 2

  return (
    2 *
    earthRadius *
    Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  )
}

function countReportsNearRoute(routeCoordinates, reports) {
  let negative = 0
  let helpful = 0

  const negativeTypes = [
    'Broken streetlight',
    'Isolated stretch',
    'Blocked walkway',
  ]

  for (const report of reports) {
    if (
      report.latitude == null ||
      report.longitude == null
    ) {
      continue
    }

    const isNearRoute = routeCoordinates.some(([lat, lon]) =>
      distanceInMeters(
        lat,
        lon,
        Number(report.latitude),
        Number(report.longitude)
      ) <= 200
    )

    if (!isNearRoute) continue

    if (negativeTypes.includes(report.report_type)) {
      negative += 1
    } else if (report.report_type === 'Helpful public place') {
      helpful += 1
    }
  }

  return { negative, helpful }
}

// Match actual GeoJSON road geometry against a 100m route corridor.
function getLightingAlongRoute(routeCoordinates, geojson) {
  if (
    !geojson?.features ||
    !Array.isArray(geojson.features) ||
    !routeCoordinates?.length
  ) {
    return null
  }

  const routeLine = turf.lineString(
    routeCoordinates.map(([lat, lon]) => [lon, lat])
  )

  const routeBuffer = turf.buffer(
    routeLine,
    LIGHTING_RADIUS_METERS / 1000,
    { units: 'kilometers' }
  )

  if (!routeBuffer) return null

  const counts = {
    totalRoadSegments: 0,
    lit: 0,
    unlit: 0,
    unknown: 0,
    streetlightPoints: 0,
  }

  const nearbyFeatures = []

  for (const feature of geojson.features) {
    if (!feature.geometry) continue

    try {
      const geometryType = feature.geometry.type
      const properties = feature.properties || {}

      const featureObject = turf.feature(feature.geometry)

      const isNearby = turf.booleanIntersects(
        routeBuffer,
        featureObject
      )

      if (!isNearby) continue

      // Individual streetlight points, if present in the dataset.
      if (
        geometryType === 'Point' &&
        properties.highway === 'street_lamp'
      ) {
        counts.streetlightPoints += 1
        nearbyFeatures.push(feature)
        continue
      }

      // Count actual road geometries, not point centroids.
      if (
        geometryType !== 'LineString' &&
        geometryType !== 'MultiLineString'
      ) {
        continue
      }

      if (!properties.highway) continue

      counts.totalRoadSegments += 1

      const lit = String(properties.lit || '').toLowerCase()

      if (lit === 'yes') {
        counts.lit += 1
      } else if (lit === 'no') {
        counts.unlit += 1
      } else {
        counts.unknown += 1
      }

      nearbyFeatures.push(feature)
    } catch (error) {
      console.warn('Could not process lighting feature:', error)
    }
  }

  return {
    ...counts,
    radius: LIGHTING_RADIUS_METERS,
    nearbyFeatures,
  }
}

function formatDistance(meters) {
  return meters >= 1000
    ? `${(meters / 1000).toFixed(1)} km`
    : `${Math.round(meters)} m`
}

function formatDuration(seconds) {
  const minutes = Math.round(seconds / 60)

  if (minutes < 60) return `${minutes} min`

  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60

  return `${hours} hr ${remainingMinutes} min`
}

export default function SaferRoute({ onClose }) {
  const mapElement = useRef(null)
  const mapRef = useRef(null)
  const routeLayersRef = useRef([])
  const lightingLayerRef = useRef(null)

  const [start, setStart] = useState('')
  const [destination, setDestination] = useState('')
  const [routes, setRoutes] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [reports, setReports] = useState([])
  const [lightingData, setLightingData] = useState(null)
  const [lightingStatus, setLightingStatus] = useState(
    'Loading mapped road-lighting data...'
  )

  // Initialize map and load GeoJSON.
  useEffect(() => {
    if (!mapElement.current || mapRef.current) return

    const map = L.map(mapElement.current).setView(
      AJMER_CENTER,
      13
    )

    L.tileLayer(
      'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }
    ).addTo(map)

    mapRef.current = map

    let active = true

    async function loadLightingData() {
  try {
    setLightingStatus('Loading OpenStreetMap lighting data...')
    console.log('SafeRoute: Fetching lighting data from Overpass...')
    const query = `
      [out:json][timeout:25];
      (
        node["highway"="street_lamp"](around:5000,26.4499,74.6399);
        way["highway"]["lit"](around:5000,26.4499,74.6399);
      );
      out geom;
    `

    const response = await fetch(
      'https://overpass-api.de/api/interpreter',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          Accept: 'application/json',
        },
        body: new URLSearchParams({ data: query }).toString(),
        signal: AbortSignal.timeout(20000),
      }
    )

    if (!response.ok) {
      throw new Error(`Overpass API error: HTTP ${response.status}`)
    }

    // Overpass may return an XML error document instead of JSON.
    // Read as text first so that this failure does not crash JSON parsing.
    const responseText = await response.text()
    let osmData

    try {
      osmData = JSON.parse(responseText)
    } catch {
      throw new Error(
        'Overpass returned a non-JSON response. Lighting data is unavailable right now.'
      )
    }

    if (!Array.isArray(osmData.elements)) {
      throw new Error('Overpass response did not contain map elements.')
    }

    const features = osmData.elements
      .map((element) => {
        const properties = element.tags || {}

        if (element.type === 'node') {
          return {
            type: 'Feature',
            properties,
            geometry: {
              type: 'Point',
              coordinates: [element.lon, element.lat],
            },
          }
        }

        if (element.type === 'way' && element.geometry?.length) {
          return {
            type: 'Feature',
            properties,
            geometry: {
              type: 'LineString',
              coordinates: element.geometry.map((point) => [
                point.lon,
                point.lat,
              ]),
            },
          }
        }

        return null
      })
      .filter(Boolean)

    if (!active) return

    const geojson = {
      type: 'FeatureCollection',
      features,
    }

    setLightingData(geojson)

    const roadCount = features.filter(
      (feature) =>
        feature.geometry.type === 'LineString' &&
        feature.properties.highway
    ).length

    const streetlightCount = features.filter(
      (feature) =>
        feature.geometry.type === 'Point' &&
        feature.properties.highway === 'street_lamp'
    ).length

    setLightingStatus(
      `${roadCount} mapped road segments and ${streetlightCount} streetlight points loaded`
    )
  } catch (err) {
    console.error('Lighting data error:', err)

    if (active) {
      setLightingData(null)
      setLightingStatus('Lighting data unavailable')
    }
  }
}

    loadLightingData()

    return () => {
      active = false
      map.remove()
      mapRef.current = null
      lightingLayerRef.current = null
    }
  }, [])

  // Load community reports from Supabase.
  useEffect(() => {
    let active = true

    async function loadReports() {
      const { data, error: reportError } = await supabase
        .from('safety_reports')
        .select(
          'id, report_type, latitude, longitude, verification_status'
        )
        .neq('verification_status', 'rejected')

      if (!active) return

      if (reportError) {
        console.error('Could not load safety reports:', reportError)
        return
      }

      setReports(data || [])
    }

    loadReports()

    return () => {
      active = false
    }
  }, [])

  async function findRoutes(event) {
    event.preventDefault()

    setError('')
    setRoutes([])

    if (!start.trim() || !destination.trim()) {
      setError('Please enter both starting point and destination.')
      return
    }

    if (!mapRef.current) {
      setError('Map is not ready. Please refresh the page.')
      return
    }

    // Lighting is optional enrichment. Route finding must still work
    // when the external Overpass service is unavailable.

    setLoading(true)

    try {
      const [startPoint, endPoint] = await Promise.all([
        geocode(start),
        geocode(destination),
      ])

      const coordinates =
        `${startPoint.lon},${startPoint.lat};` +
        `${endPoint.lon},${endPoint.lat}`

      const routeUrl =
        `https://router.project-osrm.org/route/v1/driving/${coordinates}` +
        '?overview=full&geometries=geojson&alternatives=3&steps=false'

      const response = await fetch(routeUrl)

      if (!response.ok) {
        throw new Error(
          'Route service is unavailable. Try again later.'
        )
      }

      const routeData = await response.json()

      if (
        routeData.code !== 'Ok' ||
        !routeData.routes?.length
      ) {
        throw new Error(
          'No driving route found between these locations.'
        )
      }

      const formattedRoutes = routeData.routes.map(
        (route, index) => {
          const coordinates = route.geometry.coordinates.map(
            ([lon, lat]) => [lat, lon]
          )

          const reportCounts = countReportsNearRoute(
            coordinates,
            reports
          )

          const lightingCounts = getLightingAlongRoute(
            coordinates,
            lightingData
          )

          return {
            id: index,
            coordinates,
            distance: route.distance,
            duration: route.duration,
            negative: reportCounts.negative,
            helpful: reportCounts.helpful,
            lighting: lightingCounts,
          }
        }
      )

      setRoutes(formattedRoutes)

      // Remove previous route and lighting layers.
      routeLayersRef.current.forEach((layer) => {
        layer.remove()
      })

      routeLayersRef.current = []

      if (lightingLayerRef.current) {
        lightingLayerRef.current.remove()
        lightingLayerRef.current = null
      }

      // Display mapped lighting information near the suggested route.
      const suggestedRoute = formattedRoutes[0]

      if (suggestedRoute.lighting?.nearbyFeatures.length) {
        const lightingLayer = L.geoJSON(
          {
            type: 'FeatureCollection',
            features: suggestedRoute.lighting.nearbyFeatures,
          },
          {
            pointToLayer: (feature, latlng) =>
              L.circleMarker(latlng, {
                radius: 6,
                color: '#b45309',
                fillColor: '#fbbf24',
                fillOpacity: 1,
                weight: 2,
              }),

            style: (feature) => {
              const lit = String(
                feature.properties?.lit || ''
              ).toLowerCase()

              let color = '#94a3b8'

              if (lit === 'yes') color = '#16a34a'
              if (lit === 'no') color = '#dc2626'

              return {
                color,
                weight: 5,
                opacity: 0.85,
              }
            },

            onEachFeature: (feature, layer) => {
              const properties = feature.properties || {}
              const lit = String(
                properties.lit || ''
              ).toLowerCase()

              let label = 'Lighting information unknown'

              if (properties.highway === 'street_lamp') {
                label = 'Mapped streetlight location'
              } else if (lit === 'yes') {
                label = 'Road mapped with lit=yes'
              } else if (lit === 'no') {
                label = 'Road mapped with lit=no'
              }

              if (properties.name) {
                label += `<br/>Road: ${properties.name}`
              }

              layer.bindPopup(label)
            },
          }
        ).addTo(mapRef.current)

        lightingLayerRef.current = lightingLayer
      }

      // Draw route alternatives.
      formattedRoutes.forEach((route, index) => {
        const line = L.polyline(route.coordinates, {
          color: index === 0 ? '#e04a08' : '#64748b',
          weight: index === 0 ? 6 : 4,
          opacity: index === 0 ? 0.95 : 0.7,
          dashArray: index === 0 ? null : '8, 8',
        }).addTo(mapRef.current)

        line.bindPopup(
          `Route ${index + 1}<br/>` +
          `Distance: ${formatDistance(route.distance)}<br/>` +
          `Duration: ${formatDuration(route.duration)}`
        )

        routeLayersRef.current.push(line)
      })

      const startMarker = L.circleMarker(
        [startPoint.lat, startPoint.lon],
        {
          radius: 8,
          color: '#15803d',
          fillColor: '#22c55e',
          fillOpacity: 1,
        }
      )
        .bindPopup(`Start: ${startPoint.name}`)
        .addTo(mapRef.current)

      const endMarker = L.circleMarker(
        [endPoint.lat, endPoint.lon],
        {
          radius: 8,
          color: '#b91c1c',
          fillColor: '#ef4444',
          fillOpacity: 1,
        }
      )
        .bindPopup(`Destination: ${endPoint.name}`)
        .addTo(mapRef.current)

      routeLayersRef.current.push(startMarker, endMarker)

      const bounds = L.latLngBounds(
        formattedRoutes.flatMap((route) => route.coordinates)
      )

      mapRef.current.fitBounds(bounds, {
        padding: [35, 35],
      })
    } catch (err) {
      console.error('Route search error:', err)

      setError(
        err.message || 'Something went wrong while finding routes.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="safer-route">
      <div className="safer-route-header">
        <div>
          <h2>Safer Route Suggestions</h2>
          <p>
            Compare routes using mapped lighting and community reports.
          </p>
        </div>

        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>

      <form className="safer-route-form" onSubmit={findRoutes}>
        <label htmlFor="route-start">Starting point</label>

        <input
          id="route-start"
          type="text"
          value={start}
          onChange={(event) => setStart(event.target.value)}
          placeholder="e.g. Ajmer Junction"
          required
        />

        <label htmlFor="route-destination">Destination</label>

        <input
          id="route-destination"
          type="text"
          value={destination}
          onChange={(event) => setDestination(event.target.value)}
          placeholder="e.g. Ana Sagar Lake, Ajmer"
          required
        />

        <button type="submit" disabled={loading}>
          {loading ? 'Finding routes...' : 'Find Routes'}
        </button>
      </form>

      {error && (
        <p className="error-message">⚠️ {error}</p>
      )}

      <div
        ref={mapElement}
        className="safer-route-map"
        style={{
          width: '100%',
          height: '380px',
          borderRadius: '12px',
          marginTop: '18px',
          zIndex: 0,
        }}
      />

      <div className="lighting-legend">
        <p>
          <strong>Lighting data:</strong> {lightingStatus}
        </p>

        <p>🟡 Mapped individual streetlight point</p>
        <p>🟢 Road mapped with lit=yes</p>
        <p>🔴 Road mapped with lit=no</p>
        <p>⚪ Road lighting information unknown</p>
      </div>

      {routes.length > 0 && (
        <div className="route-results">
          <h3>Available route options</h3>

          <p>
            Orange line = first suggested route.
            Grey dashed lines = alternative routes.
          </p>

          {routes.map((route, index) => (
            <article
              className="route-result-card"
              key={route.id}
            >
              <h4>
                {index === 0
                  ? 'Suggested Route'
                  : `Alternative Route ${index}`}
              </h4>

              <p>
                <strong>Distance:</strong>{' '}
                {formatDistance(route.distance)}
              </p>

              <p>
                <strong>Estimated travel time:</strong>{' '}
                {formatDuration(route.duration)}
              </p>

              {route.lighting ? (
                <>
                  <p>
                    <strong>Mapped road segments nearby:</strong>{' '}
                    {route.lighting.totalRoadSegments}
                  </p>

                  <p>
                    <strong>Roads mapped as lit:</strong>{' '}
                    {route.lighting.lit}
                  </p>

                  <p>
                    <strong>Roads mapped as unlit:</strong>{' '}
                    {route.lighting.unlit}
                  </p>

                  <p>
                    <strong>Roads with unknown lighting:</strong>{' '}
                    {route.lighting.unknown}
                  </p>

                  <p>
                    <strong>Individual mapped streetlight points:</strong>{' '}
                    {route.lighting.streetlightPoints}
                  </p>
                </>
              ) : (
                <p>Lighting data unavailable.</p>
              )}

              <p>
                <strong>Nearby negative reports:</strong>{' '}
                {route.negative}
              </p>

              <p>
                <strong>Nearby helpful-place reports:</strong>{' '}
                {route.helpful}
              </p>

              <p>
                <strong>Community evidence:</strong>{' '}
                {route.negative + route.helpful}
              </p>
            </article>
          ))}
        </div>
      )}

      <div className="route-disclaimer">
        <strong>Important safety note</strong>

        <p>
          Lighting information is based on mapped OpenStreetMap road
          segments within 100 metres of each route. A road marked
          lit=yes is not proof that its lights are installed, working,
          or switched on at the time of travel. A road marked lit=no
          reflects mapped information, not a live inspection.
          Unknown means lighting information is not available in the
          map data. Individual streetlight points are counted separately.
          Community reports may be incomplete or outdated. These are
          route suggestions, not certified safe routes.
        </p>
      </div>
    </section>
  )
}
