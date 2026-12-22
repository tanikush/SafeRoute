
import { useEffect, useState } from 'react'
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMap
} from 'react-leaflet'
import 'leaflet/dist/leaflet.css'

const DEFAULT_POSITION = [26.4499, 74.6399]

const OVERPASS_SERVERS = [
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass-api.de/api/interpreter'
]

function LocationUpdater({ position }) {
  const map = useMap()

  useEffect(() => {
    map.setView(position, 14)
  }, [position, map])

  return null
}

async function searchNearbyPlaces(lat, lng) {
  const query = `
    [out:json][timeout:20];
    (
      node(around:5000,${lat},${lng})[amenity~"^(police|hospital|clinic)$"];
      way(around:5000,${lat},${lng})[amenity~"^(police|hospital|clinic)$"];
      relation(around:5000,${lat},${lng})[amenity~"^(police|hospital|clinic)$"];
    );
    out center tags;
  `

  let lastError = null

  for (const endpoint of OVERPASS_SERVERS) {
    const controller = new AbortController()
    const timeoutId = setTimeout(
      () => controller.abort(),
      15000
    )

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type':
            'application/x-www-form-urlencoded;charset=UTF-8',
          Accept: 'application/json'
        },
        body: new URLSearchParams({
          data: query
        }).toString(),
        signal: controller.signal
      })

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }

      const responseText = await response.text()
      let data

      try {
        data = JSON.parse(responseText)
      } catch {
        throw new Error('Invalid response from map server')
      }

      if (!Array.isArray(data.elements) || data.remark) {
        throw new Error('Map server returned incomplete data')
      }

      return data.elements
        .map((item) => {
          const type = item.tags?.amenity

          return {
            id: `${item.type}-${item.id}`,
            name:
              item.tags?.name ||
              (type === 'police'
                ? 'Unnamed police station'
                : type === 'hospital'
                  ? 'Unnamed hospital'
                  : 'Unnamed clinic'),
            type,
            lat: Number(item.lat ?? item.center?.lat),
            lng: Number(item.lon ?? item.center?.lon)
          }
        })
        .filter(
          (place) =>
            ['police', 'hospital', 'clinic'].includes(place.type) &&
            Number.isFinite(place.lat) &&
            Number.isFinite(place.lng)
        )
    } catch (error) {
      lastError = error
      console.warn(
        `Overpass server failed: ${endpoint}`,
        error.message
      )
    } finally {
      clearTimeout(timeoutId)
    }
  }

  throw new Error(
    lastError?.name === 'AbortError'
      ? 'Map search timed out. Please try again.'
      : 'Live map data is temporarily unavailable.'
  )
}

export default function NearbyHelp() {
  const [position, setPosition] = useState(DEFAULT_POSITION)
  const [places, setPlaces] = useState([])
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState(
    'Showing Ajmer demo location. Click below to find help near you.'
  )

  async function findHelp() {
    if (!navigator.geolocation) {
      setMessage(
        'Location is not supported by your browser. Use Google Maps below.'
      )
      return
    }

    setLoading(true)
    setPlaces([])
    setMessage('Getting your location...')

    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const lat = coords.latitude
        const lng = coords.longitude

        setPosition([lat, lng])

        try {
          setMessage('Searching nearby police stations and hospitals...')

          const results = await searchNearbyPlaces(lat, lng)

          setPlaces(results)

          setMessage(
            results.length
              ? `Found ${results.length} mapped places within approximately 5 km.`
              : 'No mapped places found within 5 km. Try Google Maps below.'
          )
        } catch (error) {
          console.error('Nearby Help error:', error)

          setMessage(
            'Live map data is temporarily unavailable. Use Google Maps below.'
          )
        } finally {
          setLoading(false)
        }
      },
      (error) => {
        const reason =
          error.code === 1
            ? 'Location permission denied.'
            : error.code === 3
              ? 'Location request timed out.'
              : 'Could not detect your location.'

        setMessage(
          `${reason} Allow location access or use Google Maps below.`
        )
        setLoading(false)
      },
      {
        enableHighAccuracy: false,
        timeout: 15000,
        maximumAge: 60000
      }
    )
  }

  const [lat, lng] = position

  const mapLinks = [
    {
      label: '🚔 Find nearby police stations',
      url: `https://www.google.com/maps/search/police+station/@${lat},${lng},14z`
    },
    {
      label: '🏥 Find nearby hospitals',
      url: `https://www.google.com/maps/search/hospital/@${lat},${lng},14z`
    },
    {
      label: 'Find nearby clinics',
      url: `https://www.google.com/maps/search/clinic/@${lat},${lng},14z`
    }
  ]

  return (
    <section className="journey-container">
      <h2>Find Help Nearby</h2>

      <p role="status" aria-live="polite">
        {message}
      </p>

      <button
        type="button"
        onClick={findHelp}
        disabled={loading}
      >
        {loading
          ? 'Searching...'
          : '📍 Use My Location & Find Help'}
      </button>

      <MapContainer
        center={DEFAULT_POSITION}
        zoom={13}
        scrollWheelZoom={true}
        style={{
          height: '350px',
          width: '100%',
          marginTop: '16px',
          borderRadius: '12px'
        }}
      >
        <LocationUpdater position={position} />

        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <Marker position={position}>
          <Popup>
            Your current or demo location
          </Popup>
        </Marker>

        {places.map((place) => (
          <Marker
            key={place.id}
            position={[place.lat, place.lng]}
          >
            <Popup>
              <strong>{place.name}</strong>
              <br />
              Type: {place.type}
              <br />
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Get directions
              </a>
            </Popup>
          </Marker>
        ))}
      </MapContainer>

      {places.length > 0 && (
        <div>
          <h3>Nearby Help Locations</h3>

          {places.map((place) => (
            <p key={place.id}>
              <strong>{place.name}</strong>
              {' — '}
              {place.type}
              {' '}
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Get directions
              </a>
            </p>
          ))}
        </div>
      )}

      <h3>Search on Google Maps</h3>

      {mapLinks.map((link) => (
        <p key={link.label}>
          <a
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {link.label}
          </a>
        </p>
      ))}

      <small>
        OpenStreetMap data may be incomplete or outdated.
        Verify locations before travelling.
        For immediate emergency help in India, call 112.
        This app is not an emergency-response service.
      </small>
    </section>
  )
}
