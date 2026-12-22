
import { useEffect, useState } from 'react'
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
} from 'react-leaflet'
import { supabase } from '../lib/supabase'
import 'leaflet/dist/leaflet.css'

const DEFAULT_POSITION = [26.4499, 74.6399]

export default function StreetLighting() {
  const [reports, setReports] = useState([])
  const [filter, setFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function loadReports() {
    setLoading(true)
    setError('')

    try {
      const { data, error } = await supabase
        .from('safety_reports')
        .select(
          'id, report_type, description, latitude, longitude, created_at, verification_status'
        )
        .eq('report_type', 'Broken streetlight')
        .neq('verification_status', 'rejected')
        .order('created_at', { ascending: false })

      if (error) throw error

      const validReports = (data || []).filter(
        (report) =>
          Number.isFinite(Number(report.latitude)) &&
          Number.isFinite(Number(report.longitude)) &&
          report.latitude !== null &&
          report.longitude !== null
      )

      setReports(validReports)
    } catch (err) {
      setError(err.message || 'Unable to load streetlight reports.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadReports()
  }, [])

  const filteredReports = reports.filter((report) => {
    if (filter === 'verified') {
      return report.verification_status === 'verified'
    }

    if (filter === 'pending') {
      return report.verification_status === 'pending'
    }

    return true
  })

  const center = filteredReports.length
    ? [
        Number(filteredReports[0].latitude),
        Number(filteredReports[0].longitude),
      ]
    : DEFAULT_POSITION

  return (
    <section className="journey-container">
      <h2>💡 Street Lighting Monitor</h2>

      <p>
        View community-reported broken streetlights and
        their verification status.
      </p>

      <div className="streetlight-stats">
        <p>
          <strong>Total reports:</strong> {reports.length}
        </p>
        <p>
          <strong>Verified:</strong>{' '}
          {reports.filter(
            (r) => r.verification_status === 'verified'
          ).length}
        </p>
        <p>
          <strong>Pending:</strong>{' '}
          {reports.filter(
            (r) => r.verification_status === 'pending'
          ).length}
        </p>
      </div>

      <label htmlFor="streetlight-filter">
        Filter reports:
      </label>

      <select
        id="streetlight-filter"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      >
        <option value="all">All reports</option>
        <option value="verified">Verified reports</option>
        <option value="pending">Pending reports</option>
      </select>

      <button
        type="button"
        onClick={loadReports}
        disabled={loading}
        style={{ marginLeft: '10px' }}
      >
        {loading ? 'Loading...' : '🔄 Refresh'}
      </button>

      {error && <p role="alert">{error}</p>}

      {loading ? (
        <p>Loading streetlight reports...</p>
      ) : (
        <>
          <p>
            Showing {filteredReports.length} streetlight report(s).
          </p>

          <MapContainer
            key={filteredReports[0]?.id || 'default-map'}
            center={center}
            zoom={13}
            scrollWheelZoom
            style={{
              height: '350px',
              width: '100%',
              marginTop: '16px',
              borderRadius: '12px',
            }}
          >
            <TileLayer
              attribution="&copy; OpenStreetMap contributors"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {filteredReports.map((report) => (
              <Marker
                key={report.id}
                position={[
                  Number(report.latitude),
                  Number(report.longitude),
                ]}
              >
                <Popup>
                  <strong>💡 Broken Streetlight</strong>
                  <br />
                  {report.description || 'No description provided'}
                  <br />
                  <strong>Status:</strong>{' '}
                  {report.verification_status || 'Pending'}
                  <br />
                  <strong>Reported:</strong>{' '}
                  {new Date(report.created_at).toLocaleString()}
                  <br />
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${report.latitude},${report.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Get directions
                  </a>
                </Popup>
              </Marker>
            ))}
          </MapContainer>

          {filteredReports.length === 0 ? (
            <p>No streetlight reports found for this filter.</p>
          ) : (
            <div>
              <h3>Streetlight Reports</h3>

              {filteredReports.map((report) => (
                <article key={report.id}>
                  <h4>💡 Broken Streetlight</h4>
                  <p>
                    {report.description || 'No description provided'}
                  </p>
                  <p>
                    Status: {report.verification_status || 'Pending'}
                  </p>
                  <a
                    href={`https://www.google.com/maps?q=${report.latitude},${report.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    View location
                  </a>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      <small>
        Community reports are user-submitted and may not reflect
        the current physical condition of a streetlight.
        Admin verification does not guarantee physical inspection.
      </small>
    </section>
  )
}
