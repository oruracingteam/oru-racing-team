
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

function Drivers() {
  const [drivers, setDrivers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedPilot, setSelectedPilot] = useState(null)

  function getPhotoUrl(path) {
    if (!path) return null

    return path.startsWith('http')
      ? path
      : supabase.storage
          .from('oru-assets')
          .getPublicUrl(path).data.publicUrl
  }

  useEffect(() => {
    async function loadDrivers() {
      setLoading(true)
      setError('')

      const { data, error: driversError } = await supabase
        .from('drivers')
        .select('id, name, psn_id, country, photo_path, is_active')
        .eq('is_active', true)
        .order('name', { ascending: true })

      if (driversError) {
        console.error('Error cargando miembros activos:', driversError)
        setError('Hubo un problema al cargar los miembros de ORU Racing Team.')
        setLoading(false)
        return
      }

      setDrivers(data || [])
      setLoading(false)
    }

    loadDrivers()
  }, [])

  // Cerrar el perfil con Escape
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setSelectedPilot(null)
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  // Evitar desplazamiento de la página con la ventana abierta
  useEffect(() => {
    document.body.style.overflow = selectedPilot ? 'hidden' : ''

    return () => {
      document.body.style.overflow = ''
    }
  }, [selectedPilot])

  if (loading) {
    return (
      <section className="content-section">
        <p>Cargando miembros de ORU Racing Team...</p>
      </section>
    )
  }

  if (error) {
    return (
      <section className="content-section">
        <p>{error}</p>
      </section>
    )
  }

  return (
    <section className="content-section drivers-page">
      <div className="section-heading">
        <div>
          <span className="section-kicker">
            ORU RACING TEAM · COMUNIDAD
          </span>
          <h2>Nuestros pilotos.</h2>
          <p>
            Conoce a los miembros activos que forman parte de nuestra comunidad.
          </p>
        </div>
      </div>

      <div className="drivers-division">
        <div className="drivers-division-heading">
          <div className="team-heading-info">
            <h3>Miembros de ORU Racing Team</h3>
          </div>

          <span>{drivers.length} MIEMBROS ACTIVOS</span>
        </div>

        {drivers.length === 0 ? (
          <div className="team-standings-message">
            Todavía no hay miembros activos registrados.
          </div>
        ) : (
          <div className="drivers-table-wrapper">
            <table className="drivers-table">
              <thead>
                <tr>
                  <th>FOTO</th>
                  <th>PILOTO</th>
                  <th>PSN ID</th>
                  <th>PAÍS</th>
                </tr>
              </thead>

              <tbody>
                {drivers.map(pilot => (
                  <tr key={pilot.id}>
                    <td>
                      <button
                        type="button"
                        className="driver-profile-trigger"
                        onClick={() => setSelectedPilot(pilot)}
                        aria-label={`Ver perfil de ${pilot.name}`}
                      >
                        {pilot.photo_path ? (
                          <img
                            className="driver-photo"
                            src={getPhotoUrl(pilot.photo_path)}
                            alt={pilot.name}
                          />
                        ) : (
                          <div className="driver-photo-placeholder">
                            ORU
                          </div>
                        )}
                      </button>
                    </td>

                    <td className="driver-name">
                      <button
                        type="button"
                        className="driver-name-button"
                        onClick={() => setSelectedPilot(pilot)}
                      >
                        {pilot.name}
                      </button>
                    </td>

                    <td className="driver-psn">
                      {pilot.psn_id || '—'}
                    </td>

                    <td className="driver-team">
                      {pilot.country || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* VENTANA DE PERFIL DEL MIEMBRO */}
      {selectedPilot && (
        <div
          className="driver-modal-overlay"
          onClick={() => setSelectedPilot(null)}
        >
          <div
            className="driver-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`Perfil de ${selectedPilot.name}`}
            onClick={event => event.stopPropagation()}
          >
            <button
              type="button"
              className="driver-modal-close"
              onClick={() => setSelectedPilot(null)}
              aria-label="Cerrar perfil"
            >
              ×
            </button>

            <div className="driver-modal-header">
              <span>ORU RACING TEAM</span>
              <span className="driver-modal-season">
                MIEMBRO ACTIVO
              </span>
            </div>

            <div className="driver-modal-content">
              <div className="driver-modal-photo-container">
                {selectedPilot.photo_path ? (
                  <img
                    className="driver-modal-photo"
                    src={getPhotoUrl(selectedPilot.photo_path)}
                    alt={selectedPilot.name}
                  />
                ) : (
                  <div className="driver-modal-photo-placeholder">
                    ORU
                  </div>
                )}
              </div>

              <div className="driver-modal-info">
                <span className="driver-modal-kicker">
                  MIEMBRO DE LA COMUNIDAD
                </span>

                <h2>{selectedPilot.name}</h2>

                <div className="driver-modal-divider" />

                <div className="driver-modal-data">
                  <div>
                    <span>PLAYSTATION NETWORK ID</span>
                    <strong>{selectedPilot.psn_id || '—'}</strong>
                  </div>

                  <div>
                    <span>PAÍS</span>
                    <strong>{selectedPilot.country || '—'}</strong>
                  </div>

                  <div>
                    <span>ESTADO</span>
                    <strong>ACTIVO</strong>
                  </div>
                </div>
              </div>
            </div>

            <div className="driver-modal-footer">
              ORU RACING TEAM
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

export default Drivers
