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
  const [seasonId, setSeasonId] = useState(null)
  const [raceHistory, setRaceHistory] = useState([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState('')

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

      
const driverQuery = supabase
  .from('driver_standings')
  .select('*')
  .eq('season_id', season.id)

const teamQuery = supabase
  .from('team_standings')
  .select('*')
  .eq('season_id', season.id)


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

      
const formattedDrivers = (driverStandings || []).map(row => {
  const entry = entryMap[`${row.driver_id}-${row.division_id}`]

  return {
    ...row,
    id: row.id || `${row.driver_id}-${row.division_id}`,
    driver: driverMap[row.driver_id],
    team: teamMap[row.team_id],
    division: (divisionData || []).find(d => d.id === row.division_id),
    car_number: entry?.car_number,
    points: Number(row.total_points || 0),
    position: null,
    status: 'normal',
    participation_type:
      row.participation_type ||
      (row.participation_group === 'relevo' ? 'relevo' : 'titular')
  }
})


formattedDrivers.sort((a, b) =>
  (a.division_id || '').localeCompare(b.division_id || '') ||
  (a.participation_type === 'titular' ? 0 : 1) -
  (b.participation_type === 'titular' ? 0 : 1) ||
  b.points - a.points ||
  (a.driver?.name || a.driver_name || '').localeCompare(
    b.driver?.name || b.driver_name || ''
  )
)

let currentDivision = ''
let currentPosition = 0

formattedDrivers.forEach(row => {
  if (row.division_id !== currentDivision) {
    currentDivision = row.division_id
    currentPosition = 1
  } else {
    currentPosition++
  }

  row.position = currentPosition
})


const formattedTeams = (teamStandings || []).map(row => ({
  ...row,
  team: teamMap[row.team_id],
  points: Number(row.total_points || 0)
}))

formattedTeams.sort((a, b) =>
  b.points - a.points ||
  (a.team?.name || a.team_name || '').localeCompare(
    b.team?.name || b.team_name || ''
  )
)

formattedTeams.forEach((row, index) => {
  row.position = index + 1
})


      setSeasonNumber(Number(season.season_number))
      setSeasonYear(season.year || null)
      setSeasonId(season.id)
      setDivisions(divisionData || [])
      setActiveDivision(divisionData?.[0]?.id || '')
      setDrivers(formattedDrivers)
      setTeams(formattedTeams)
      setLoading(false)
    }

    loadClassifications()
  }, [])

useEffect(() => {
  let cancelled = false

  async function loadPilotHistory() {
    if (!selectedPilot || !seasonId || !selectedPilot.driver_id || !selectedPilot.division_id) {
      setRaceHistory([])
      return
    }

    setHistoryLoading(true)
    setHistoryError('')

    try {
      // Buscar todas las inscripciones de este piloto en esta división.
      const { data: entries, error: entriesError } = await supabase
        .from('season_entries')
        .select('id')
        .eq('season_id', seasonId)
        .eq('division_id', selectedPilot.division_id)
        .eq('driver_id', selectedPilot.driver_id)

      if (entriesError) throw entriesError

      if (!entries || entries.length === 0) {
        if (!cancelled) setRaceHistory([])
        return
      }

      const entryIds = entries.map(entry => entry.id)

      // Obtener todas las carreras de la división, incluidas las futuras.
      const { data: races, error: racesError } = await supabase
        .from('races')
        .select('*')
        .eq('season_id', seasonId)
        .eq('division_id', selectedPilot.division_id)
        .order('round_number', { ascending: true })

      if (racesError) throw racesError

      if (!races || races.length === 0) {
        if (!cancelled) setRaceHistory([])
        return
      }

      const raceIds = races.map(race => race.id)

      // Consultar resultados de todas las carreras para saber cuáles ya se disputaron.
      const { data: results, error: resultsError } = await supabase
        .from('race_results')
        .select(`
  id,
  race_id,
  entry_id,
  finishing_position,
  status,
  driver_points,
  points_awarded,
  time_penalty_seconds,
  is_pole_position,
  is_fastest_lap,
  race_time,
  time_gap,
  original_result
`)
        .in('race_id', raceIds)

      if (resultsError) throw resultsError

      const resultIds = (results || []).map(result => result.id)

let penalties = []

if (resultIds.length > 0) {
  const { data, error: penaltiesError } = await supabase
    .from('penalties')
    .select(`
      race_result_id,
      driver_points_deduction,
      team_points_deduction
    `)
    .in('race_result_id', resultIds)

  if (penaltiesError) throw penaltiesError

  penalties = data || []
}

const penaltyMap = Object.fromEntries(
  penalties.map(penalty => [penalty.race_result_id, penalty])
)

      const allResults = results || []

      const pilotResults = allResults.filter(result =>
        entryIds.includes(result.entry_id)
      )

      const history = races.map(race => {
        const raceResults = allResults.filter(
          result => result.race_id === race.id
        )

        const pilotResult = pilotResults.find(
          result => result.race_id === race.id
        )

        const completed = raceResults.length > 0

        const penalty = pilotResult
  ? penaltyMap[pilotResult.id] || null
  : null

return {
  id: race.id,
  round: race.round_number,
  name:
    race.track_name ||
    race.track ||
    race.circuit_name ||
    race.name ||
    `Fecha ${race.round_number}`,
  completed: raceResults.length > 0,
  result: pilotResult
    ? {
        ...pilotResult,
        penalty: penaltyMap[pilotResult.id] || null
      }
    : null
}
      })

      if (!cancelled) {
        setRaceHistory(history)
      }
    } catch (err) {
      console.error('Error cargando historial del piloto:', err)

      if (!cancelled) {
        setHistoryError('No se pudo cargar el historial de carreras.')
      }
    } finally {
      if (!cancelled) {
        setHistoryLoading(false)
      }
    }
  }

  loadPilotHistory()

  return () => {
    cancelled = true
  }
}, [selectedPilot, seasonId])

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

function getRaceStatus(result, completed) {
  if (!completed) return 'PENDIENTE'
  if (!result) return 'SIN REGISTRO'

  const status = (result.status || '').toLowerCase()

  if (status === 'dnf') return 'DNF'
  if (status === 'dns') return 'DNS'
  if (status === 'classified') return 'COMPLETADA'

  return status ? status.toUpperCase() : 'COMPLETADA'
}

function getRacePosition(result) {
  if (!result) return '—'

  if (result.status === 'dns') return '—'
  if (result.finishing_position == null) return '—'

  return `P${result.finishing_position}`
}

  const seasonLabel = seasonNumber ? `TEMPORADA ${seasonNumber}` : 'TEMPORADA'
  const yearLabel = seasonYear || (seasonNumber === 9 ? 2026 : '')

  return (
    <section className="content-section standings-section">
      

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
      ? <img
          className="driver-modal-photo"
          src={getAssetUrl(selectedPilot.driver.photo_path)}
          alt={selectedPilot.driver.name}
        />
      : <div className="driver-modal-photo-placeholder">ORU</div>}
  </div>

  <div className="driver-modal-info">
    <span className="driver-modal-kicker">
      {selectedPilot.status === 'descalificado'
        ? 'PILOTO DESCALIFICADO'
        : selectedPilot.participation_type === 'relevo'
          ? 'PILOTO RELEVO'
          : 'PILOTO OFICIAL'}
    </span>

    <h2>{selectedPilot.driver?.name || selectedPilot.driver_name}</h2>
    <div className="driver-modal-divider" />

    <div className="driver-modal-data">
      <div>
        <span>PLAYSTATION NETWORK ID</span>
        <strong>{selectedPilot.driver?.psn_id || '—'}</strong>
      </div>
      <div>
        <span>ESCUDERÍA</span>
        <strong>{selectedPilot.team?.name || '—'}</strong>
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

<div className="driver-history">
  <div className="driver-history-heading">
    <div>
      <span className="driver-history-kicker">TRAYECTORIA</span>
      <h3>Historial de <span>carreras.</span></h3>
    </div>
    <span className="driver-history-count">
      {raceHistory.length} FECHAS
    </span>
  </div>

  {historyLoading ? (
    <div className="driver-history-message">Cargando resultados...</div>
  ) : historyError ? (
    <div className="driver-history-message error">{historyError}</div>
  ) : raceHistory.length === 0 ? (
    <div className="driver-history-message">
      No hay fechas registradas para esta división.
    </div>
  ) : (
    <div className="driver-history-list">
      {raceHistory.map((race, index) => {
        const result = race.result
        const status = getRaceStatus(result, race.completed)

        return (
          <div className="driver-history-row" key={race.id}>
            <div className="driver-history-round">
              <span>FECHA</span>
              <strong>{String(race.round ?? index + 1).padStart(2, '0')}</strong>
            </div>

            
<div className="driver-history-race">
  <strong>{race.name}</strong>

  <div className="driver-history-status-line">
    <span className={`driver-history-status ${
      !race.completed ? 'pending'
        : result?.status === 'dnf' ? 'dnf'
        : result?.status === 'dns' ? 'dns'
        : result ? 'completed' : 'unregistered'
    }`}>
      {status}
    </span>

    {result && (
      <span className="driver-history-time">
        {result.race_time || result.time_gap || result.original_result || ''}
      </span>
    )}
  </div>
</div>


            
<div className="driver-history-result">
  <span>POSICIÓN</span>
  <strong>{getRacePosition(result)}</strong>
</div>

<div className="driver-history-result">
  <span>PUNTOS</span>
  <strong>{result ? Number(result.points_awarded || 0) : '—'}</strong>
</div>

<div className="driver-history-result">
  <span>PEN. TIEMPO</span>
  <strong className={Number(result?.time_penalty_seconds) > 0 ? 'penalty-value' : ''}>
    {Number(result?.time_penalty_seconds) > 0
      ? `+${Number(result.time_penalty_seconds)} s`
      : '—'}
  </strong>
</div>

<div className="driver-history-result">
  <span>DESC. PUNTOS</span>
  <strong className={Number(result?.penalty?.driver_points_deduction) > 0 ? 'penalty-value' : ''}>
    {Number(result?.penalty?.driver_points_deduction) > 0
      ? `−${Number(result.penalty.driver_points_deduction)} pts`
      : '—'}
  </strong>
</div>

<div className="driver-history-awards">
  {result?.is_fastest_lap && (
    <span className="driver-history-award fastest-lap">VR</span>
  )}
  {result?.is_pole_position && (
    <span className="driver-history-award pole">POLE</span>
  )}
</div>




            {result && (
              <div className="driver-history-time">
                {result.race_time || result.time_gap || result.original_result || ''}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )}
</div>

          </div>
        </div>
      )}
    </section>
  )
}

export default Classifications
