import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

function Classifications() {
  const [activeTab, setActiveTab] = useState('drivers')
  const [activeDivision, setActiveDivision] = useState('')
  const [seasonNumber, setSeasonNumber] = useState(null)
  const [seasonYear, setSeasonYear] = useState(null)
  const [divisions, setDivisions] = useState([])
  const [drivers, setDrivers] = useState([])
  const [teams, setTeams] = useState([])
  const [selectedPilot, setSelectedPilot] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  function getAssetUrl(path) {
    if (!path) return null
    return path.startsWith('http')
      ? path
      : supabase.storage.from('oru-assets').getPublicUrl(path).data.publicUrl
  }

  useEffect(() => {
    async function loadClassifications() {
      setLoading(true)
      setError('')

      // Detectar la temporada más reciente.
      const { data: season, error: seasonError } = await supabase
        .from('seasons')
        .select('id, season_number, year')
        .order('season_number', { ascending: false })
        .limit(1)
        .single()

      if (seasonError || !season) {
        console.error('Error buscando temporada:', seasonError)
        setError('No se pudo encontrar la temporada del campeonato.')
        setLoading(false)
        return
      }

      // T9 usa las tablas finales. Las temporadas posteriores usan las vistas actuales.
      const isFinalSeason = Number(season.season_number) === 9
      const driverQuery = isFinalSeason
        ? supabase.from('season_final_driver_standings').select('*').eq('season_id', season.id)
        : supabase.from('driver_standings').select('*').eq('season_id', season.id)
      const teamQuery = isFinalSeason
        ? supabase.from('season_final_team_standings').select('*').eq('season_id', season.id)
        : supabase.from('team_standings').select('*').eq('season_id', season.id)

      const [
        { data: divisionData, error: divisionError },
        { data: driverStandings, error: driverError },
        { data: teamStandings, error: teamError },
        { data: driverData, error: driversError },
        { data: teamData, error: teamsError },
        { data: entries, error: entriesError }
      ] = await Promise.all([
        supabase.from('divisions').select('id, name, sort_order')
          .eq('season_id', season.id).order('sort_order'),
        driverQuery,
        teamQuery,
        supabase.from('drivers').select('id, name, psn_id, country, photo_path'),
        supabase.from('teams').select('id, name, logo_path'),
        supabase.from('season_entries')
          .select('driver_id, team_id, division_id, car_number')
          .eq('season_id', season.id)
      ])

      if (divisionError || driverError || teamError || driversError || teamsError || entriesError) {
        console.error({ divisionError, driverError, teamError, driversError, teamsError, entriesError })
        setError('Hubo un problema al cargar las clasificaciones.')
        setLoading(false)
        return
      }

      const driverMap = Object.fromEntries((driverData || []).map(d => [d.id, d]))
      const teamMap = Object.fromEntries((teamData || []).map(t => [t.id, t]))
      const entryMap = Object.fromEntries((entries || []).map(e => [`${e.driver_id}-${e.division_id}`, e]))

      let formattedDrivers = (driverStandings || []).map(row => {
        const entry = entryMap[`${row.driver_id}-${row.division_id}`]
        return {
          ...row,
          id: row.id || `${row.driver_id}-${row.division_id}`,
          driver: driverMap[row.driver_id],
          team: teamMap[row.team_id],
          division: (divisionData || []).find(d => d.id === row.division_id),
          car_number: entry?.car_number,
          points: Number(isFinalSeason ? row.points : row.total_points || 0),
          status: row.status || 'normal',
          participation_type: row.participation_type || 'titular'
        }
      })

      if (isFinalSeason) {
        // Mantener el orden oficial de titulares, relevos y descalificados.
        formattedDrivers.sort((a, b) => Number(a.position) - Number(b.position))
      } else {
        formattedDrivers.sort((a, b) =>
          b.points - a.points || (a.driver?.name || '').localeCompare(b.driver?.name || '')
        )
        formattedDrivers = formattedDrivers.map((row, i) => ({ ...row, position: i + 1 }))
      }

      let formattedTeams = (teamStandings || []).map(row => ({
        ...row,
        team: teamMap[row.team_id],
        points: Number(isFinalSeason ? row.points : row.total_points || 0)
      }))

      if (isFinalSeason) {
        formattedTeams.sort((a, b) => Number(a.position) - Number(b.position))
      } else {
        formattedTeams.sort((a, b) =>
          b.points - a.points || (a.team?.name || '').localeCompare(b.team?.name || '')
        )
        formattedTeams = formattedTeams.map((row, i) => ({ ...row, position: i + 1 }))
      }

      setSeasonNumber(Number(season.season_number))
      setSeasonYear(season.year || null)
      setDivisions(divisionData || [])
      setActiveDivision(divisionData?.[0]?.id || '')
      setDrivers(formattedDrivers)
      setTeams(formattedTeams)
      setLoading(false)
    }

    loadClassifications()
  }, [])

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') setSelectedPilot(null)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  useEffect(() => {
    document.body.style.overflow = selectedPilot ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [selectedPilot])

  const visibleDrivers = drivers.filter(d => d.division_id === activeDivision)
  // El podio incluye únicamente titulares normales en las posiciones 1 a 3.
  const podium = visibleDrivers.filter(d =>
    Number(d.position) <= 3 && d.status !== 'descalificado' && d.participation_type === 'titular'
  )
  const podiumIds = new Set(podium.map(p => p.id))
  const remainingDrivers = visibleDrivers.filter(p => !podiumIds.has(p.id))

  function openPilotProfile(pilot) {
    setSelectedPilot(pilot)
  }

  function renderPilotButton(pilot, className = '') {
    return (
      <button type="button" className={className} onClick={() => openPilotProfile(pilot)}
        aria-label={`Ver perfil de ${pilot.driver?.name || pilot.driver_name}`}>
        {pilot.driver?.photo_path
          ? <img src={getAssetUrl(pilot.driver.photo_path)} alt={pilot.driver.name} />
          : <span className="team-placeholder">ORU</span>}
        <strong>{pilot.driver?.name || pilot.driver_name}</strong>
      </button>
    )
  }

  function getPilotStatusLabel(pilot) {
    if (pilot.status === 'descalificado') return 'DESCALIFICADO'
    if (pilot.participation_type === 'relevo') return 'RELEVO'
    return ''
  }

  const seasonLabel = seasonNumber ? `TEMPORADA ${seasonNumber}` : 'TEMPORADA'
  const yearLabel = seasonYear || (seasonNumber === 9 ? 2026 : '')

  return (
    <section className="content-section standings-section">
      <div className="section-heading">
        <div>
          <span className="section-kicker">ORU SUPER FORMULA {yearLabel} · {seasonLabel}</span>
          <h2>Clasificaciones.</h2>
          <p>La lucha por los campeonatos de pilotos y equipos.</p>
        </div>
      </div>

      <div className="classification-tabs">
        <button className={activeTab === 'drivers' ? 'active' : ''} onClick={() => setActiveTab('drivers')}>Pilotos</button>
        <button className={activeTab === 'teams' ? 'active' : ''} onClick={() => setActiveTab('teams')}>Equipos</button>
      </div>

      {loading ? (
        <div className="team-standings-message">Cargando clasificaciones...</div>
      ) : error ? (
        <div className="team-standings-message error">{error}</div>
      ) : (
        <>
          {activeTab === 'drivers' ? (
            <section className="team-standings">
              <div className="team-standings-heading">
                <div>
                  <span className="section-kicker">CAMPEONATO DE PILOTOS</span>
                  <h3>Clasificación <span>individual.</span></h3>
                  <p>Posiciones oficiales por división.</p>
                </div>
                <div className="team-trophy">🏆</div>
              </div>

              <div className="classification-divisions">
                {divisions.map(division => (
                  <button key={division.id}
                    className={activeDivision === division.id ? 'active' : ''}
                    onClick={() => setActiveDivision(division.id)}>
                    {division.name}
                  </button>
                ))}
              </div>

              {visibleDrivers.length === 0 ? (
                <div className="team-standings-message">Todavía no hay puntos registrados en esta división.</div>
              ) : (
                <>
                  {podium.length > 0 && (
                    <div className="classification-podium">
                      {podium.map(pilot => {
                        const position = Number(pilot.position)
                        return (
                          <div key={pilot.id} className={`podium-card podium-place-${position}`}>
                            <button type="button" className="podium-photo-button"
                              onClick={() => openPilotProfile(pilot)}
                              aria-label={`Ver perfil de ${pilot.driver?.name || pilot.driver_name}`}>
                              {pilot.driver?.photo_path
                                ? <img className="podium-photo" src={getAssetUrl(pilot.driver.photo_path)} alt={pilot.driver.name} />
                                : <div className="podium-photo-placeholder">ORU</div>}
                              <span className={`podium-rank rank-${position}`}>{String(position).padStart(2, '0')}</span>
                            </button>
                            <div className="podium-driver-name">{renderPilotButton(pilot, 'podium-name-button')}</div>
                            <div className="podium-team">
                              {pilot.team?.logo_path && <img src={getAssetUrl(pilot.team.logo_path)} alt={pilot.team.name} />}
                              <span>{pilot.team?.name || '—'}</span>
                            </div>
                            <strong className="podium-points">{pilot.points.toLocaleString('es-HN')}<small> PTS.</small></strong>
                          </div>
                        )
                      })}
                    </div>
                  )}

                  {remainingDrivers.length > 0 && (
                    <div className="team-table-wrapper">
                      <table className="team-table classification-table">
                        <thead><tr><th>POS.</th><th>PILOTO</th><th>EQUIPO</th><th className="points-heading">PUNTOS</th></tr></thead>
                        <tbody>
                          {remainingDrivers.map(row => {
                            const statusLabel = getPilotStatusLabel(row)
                            return (
                              <tr key={row.id}>
                                <td><span className="team-position">{String(row.position).padStart(2, '0')}</span></td>
                                <td>
                                  <div className="classification-driver">
                                    <div>
                                      {renderPilotButton(row, 'classification-driver-button')}
                                      {statusLabel && <span style={{
                                        display: 'block', marginTop: '4px',
                                        color: row.status === 'descalificado' ? '#ed4654' : '#aaa',
                                        fontSize: '9px', fontWeight: 800, letterSpacing: '1px'
                                      }}>{statusLabel}</span>}
                                    </div>
                                  </div>
                                </td>
                                <td>
                                  <div className="classification-team">
                                    {row.team?.logo_path && <img src={getAssetUrl(row.team.logo_path)} alt={row.team.name} />}
                                    <span>{row.team?.name || '—'}</span>
                                  </div>
                                </td>
                                <td className="team-points">{row.points.toLocaleString('es-HN')}</td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}
            </section>
          ) : (
            <section className="team-standings">
              <div className="team-standings-heading">
                <div>
                  <span className="section-kicker">CAMPEONATO DE EQUIPOS</span>
                  <h3>Clasificación <span>general.</span></h3>
                  <p>Puntos acumulados de las tres divisiones.</p>
                </div>
                <div className="team-trophy">🏆</div>
              </div>

              {teams.length === 0 ? (
                <div className="team-standings-message">Todavía no hay puntos registrados.</div>
              ) : (
                <div className="team-table-wrapper">
                  <table className="team-table">
                    <thead><tr><th>POS.</th><th>EQUIPO</th><th className="points-heading">PUNTOS</th></tr></thead>
                    <tbody>
                      {teams.map(row => (
                        <tr key={row.id || row.team_id}>
                          <td><span className={`team-position ${Number(row.position) <= 3 ? 'top-position' : ''}`}>{String(row.position).padStart(2, '0')}</span></td>
                          <td>
                            <div className="team-name-cell">
                              {row.team?.logo_path
                                ? <img className="team-logo" src={getAssetUrl(row.team.logo_path)} alt={row.team.name} />
                                : <span className="team-placeholder">{row.team?.name?.slice(0, 2).toUpperCase() || 'OR'}</span>}
                              <strong>{row.team?.name || row.team_name}</strong>
                            </div>
                          </td>
                          <td className="team-points">{row.points.toLocaleString('es-HN')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </>
      )}

      {selectedPilot && (
        <div className="driver-modal-overlay" onClick={() => setSelectedPilot(null)}>
          <div className="driver-modal" role="dialog" aria-modal="true"
            aria-label={`Perfil de ${selectedPilot.driver?.name || selectedPilot.driver_name}`}
            onClick={event => event.stopPropagation()}>
            <button type="button" className="driver-modal-close"
              onClick={() => setSelectedPilot(null)} aria-label="Cerrar perfil">×</button>
            <div className="driver-modal-header">
              <span>ORU RACING TEAM</span>
              <span className="driver-modal-season">{seasonLabel}</span>
            </div>
            <div className="driver-modal-content">
              <div className="driver-modal-photo-container">
                {selectedPilot.driver?.photo_path
                  ? <img className="driver-modal-photo" src={getAssetUrl(selectedPilot.driver.photo_path)} alt={selectedPilot.driver.name} />
                  : <div className="driver-modal-photo-placeholder">ORU</div>}
              </div>
              <div className="driver-modal-info">
                <span className="driver-modal-kicker">
                  {selectedPilot.status === 'descalificado' ? 'PILOTO DESCALIFICADO'
                    : selectedPilot.participation_type === 'relevo' ? 'PILOTO RELEVO' : 'PILOTO OFICIAL'}
                </span>
                <h2>{selectedPilot.driver?.name || selectedPilot.driver_name}</h2>
                <div className="driver-modal-divider" />
                <div className="driver-modal-data">
                  <div><span>PLAYSTATION NETWORK ID</span><strong>{selectedPilot.driver?.psn_id || '—'}</strong></div>
                  <div><span>ESCUDERÍA</span><strong>{selectedPilot.team?.name || '—'}</strong></div>
                  <div><span>DIVISIÓN</span><strong>{selectedPilot.division?.name || '—'}</strong></div>
                  <div><span>NÚMERO DE AUTO</span><strong>{selectedPilot.car_number ?? '—'}</strong></div>
                </div>
              </div>
            </div>
            <div className="driver-modal-footer">ORU SUPER FORMULA {yearLabel}</div>
          </div>
        </div>
      )}
    </section>
  )
}

export default Classifications
