
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

function Drivers() {
  const [teams, setTeams] = useState([])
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

      const { data: season, error: seasonError } = await supabase
        .from('seasons')
        .select('id')
        .eq('season_number', 9)
        .single()

      if (seasonError) {
        setError('No se pudo encontrar la temporada.')
        setLoading(false)
        return
      }

      const [
        { data: entries, error: entriesError },
        { data: drivers, error: driversError },
        { data: teamData, error: teamsError },
        { data: divisionData, error: divisionsError }
      ] = await Promise.all([
        supabase
          .from('season_entries')
          .select('division_id, driver_id, team_id, car_number')
          .eq('season_id', season.id),

        supabase
          .from('drivers')
          .select('id, name, psn_id, country, photo_path'),

        supabase
          .from('teams')
          .select('id, name, logo_path'),

        supabase
          .from('divisions')
          .select('id, name, sort_order')
          .eq('season_id', season.id)
          .order('sort_order')
      ])

      if (
        entriesError ||
        driversError ||
        teamsError ||
        divisionsError
      ) {
        setError('Hubo un problema al cargar los pilotos.')
        setLoading(false)
        return
      }

      const driverMap = Object.fromEntries(
        drivers.map(driver => [driver.id, driver])
      )

      const divisionMap = Object.fromEntries(
        divisionData.map(division => [division.id, division])
      )

      const groupedTeams = teamData
        .map(team => ({
          ...team,
          pilots: entries
            .filter(entry => entry.team_id === team.id)
            .map(entry => ({
              ...driverMap[entry.driver_id],
              division: divisionMap[entry.division_id],
              car_number: entry.car_number,
              team_name: team.name
            }))
            .filter(pilot => pilot.id)
            .sort((a, b) =>
              (a.division?.sort_order ?? 0) -
              (b.division?.sort_order ?? 0)
            )
        }))
        .filter(team => team.pilots.length > 0)
        .sort((a, b) => a.name.localeCompare(b.name))

      setTeams(groupedTeams)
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
        <p>Cargando pilotos...</p>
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
            ORU SUPER FORMULA 2026
          </span>
          <h2>Nuestros equipos.</h2>
          <p>
            Conoce las escuderías y sus pilotos de la Temporada 9.
          </p>
        </div>
      </div>

      {teams.map(team => (
        <div className="drivers-division" key={team.id}>
          <div className="drivers-division-heading">
            <div className="team-heading-info">
              {team.logo_path && (
                <img
                  className="team-logo"
                  src={getPhotoUrl(team.logo_path)}
                  alt={`Logo ${team.name}`}
                />
              )}

              <h3>{team.name}</h3>
            </div>

            <span>{team.pilots.length} PILOTOS</span>
          </div>

          <div className="drivers-table-wrapper">
            <table className="drivers-table">
              <thead>
                <tr>
                  <th>FOTO</th>
                  <th>N.º</th>
                  <th>PILOTO</th>
                  <th>PSN ID</th>
                  <th>LIGA</th>
                </tr>
              </thead>

              <tbody>
                {team.pilots.map(pilot => (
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

                    <td className="driver-car-number">
                      {pilot.car_number ?? '—'}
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
                      {pilot.division?.name || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}

      {/* VENTANA DE PERFIL DEL PILOTO */}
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
                TEMPORADA 9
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
                  PILOTO OFICIAL
                </span>

                <h2>{selectedPilot.name}</h2>

                <div className="driver-modal-divider" />

                <div className="driver-modal-data">
                  <div>
                    <span>PLAYSTATION NETWORK ID</span>
                    <strong>{selectedPilot.psn_id || '—'}</strong>
                  </div>

                  <div>
                    <span>ESCUDERÍA</span>
                    <strong>{selectedPilot.team_name}</strong>
                  </div>

                  <div>
                    <span>DIVISIÓN</span>
                    <strong>{selectedPilot.division?.name || '—'}</strong>
                  </div>

                  <div>
                    <span>NÚMERO DE AUTO</span>
                    <strong>{selectedPilot.car_number ?? '—'}</strong>
                  </div>
                </div>
              </div>
            </div>

            <div className="driver-modal-footer">
              ORU SUPER FORMULA 2026
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

export default Drivers
