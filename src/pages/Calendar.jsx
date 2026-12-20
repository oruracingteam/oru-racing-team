import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import './Calendar.css'
import CountryFlag from '../components/CountryFlag'

const SEASON_ID = 'f1264b37-921f-4fae-83d3-bfa32478e9ca'

const grandPrixInfo = {
  1: { name: 'GP Brasil', country: 'BRASIL', laps: 41 },
  2: { name: 'GP Cataluña', country: 'ESPAÑA', laps: 39 },
  3: { name: 'GP Japón Suzuka', country: 'JAPÓN', laps: 35 },
  4: { name: 'GP Alemania', country: 'ALEMANIA', laps: 34 },
  5: { name: 'GP Japón Fuji', country: 'JAPÓN', laps: 43 },
  6: { name: 'GP Bélgica', country: 'BÉLGICA', laps: 30 },
  7: { name: 'GP Austria', country: 'AUSTRIA', laps: 43 },
  8: { name: 'GP Italia', country: 'ITALIA', laps: 40 },
  9: { name: 'GP Canadá', country: 'CANADÁ', laps: 42 },
  10: { name: 'GP Abu Dhabi', country: 'EMIRATOS ÁRABES', laps: 38 }
}

const divisionOrder = { 'Liga 3': 1, 'Liga 2': 2, 'Liga 1': 3 }

function formatDate(date) {
  if (!date) return 'Fecha pendiente'
  return new Intl.DateTimeFormat('es-MX', {
    day: 'numeric', month: 'short', timeZone: 'America/Mexico_City'
  }).format(new Date(date))
}

function formatTime(date) {
  if (!date) return 'Por confirmar'
  return new Intl.DateTimeFormat('es-MX', {
    hour: 'numeric', minute: '2-digit', hour12: true,
    timeZone: 'America/Mexico_City'
  }).format(new Date(date))
}

function formatDateRange(races) {
  const dates = races.map(race => race.scheduled_at).filter(Boolean)
    .map(date => new Date(date)).sort((a, b) => a - b)
  if (!dates.length) return 'Fechas por confirmar'
  const first = formatDate(dates[0])
  const last = formatDate(dates[dates.length - 1])
  return first === last ? first : `${first} – ${last}`
}

function formatAdjustedTime(value, penaltySeconds = 0) {
  const original = String(value || '').trim()
  const penalty = Math.max(0, Number(penaltySeconds) || 0)
  if (!original) return '—'
  if (/\d+\s*vueltas?/i.test(original) || penalty === 0) return original

  const isGap = original.startsWith('+')
  const raw = isGap ? original.slice(1).trim() : original
  const parts = raw.split(':')
  let seconds

  if (parts.length === 2) seconds = Number(parts[0]) * 60 + Number(parts[1])
  else if (parts.length === 1) seconds = Number(parts[0])
  else return original

  if (!Number.isFinite(seconds)) return original
  const adjusted = seconds + penalty
  const minutes = Math.floor(adjusted / 60)
  const remaining = (adjusted - minutes * 60).toFixed(3).padStart(6, '0')
  const formatted = minutes > 0 ? `${minutes}:${remaining}` : remaining
  return isGap ? `+${formatted}` : formatted
}

function statusLabel(status) {
  return ({
    classified: 'Clasificado',
    dnf: 'DNF',
    dns: 'DNS',
    dsq: 'DSQ'
  })[status] || status || 'Sin estado'
}

function participationLabel(type) {
  return ({
    titular: 'Titular',
    relevo: 'Relevo',
    reemplazo: 'Reemplazo',
    reserva: 'Reserva'
  })[type] || type || 'Participación'
}

function getPhotoUrl(path) {
  if (!path) return null

  return path.startsWith('http')
    ? path
    : supabase.storage.from('oru-assets').getPublicUrl(path).data.publicUrl
}

function Calendar() {
  const [races, setRaces] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [expandedRound, setExpandedRound] = useState(null)
  const [selectedDivisionByRound, setSelectedDivisionByRound] = useState({})
  const [resultsByRound, setResultsByRound] = useState({})
  const [loadingRound, setLoadingRound] = useState(null)
  const [resultsErrors, setResultsErrors] = useState({})

  useEffect(() => {
    async function loadCalendar() {
      setLoading(true)
      setError('')
      const { data, error: queryError } = await supabase
        .from('races')
        .select(`
          id,
          round_number,
          scheduled_at,
          status,
          circuits ( name ),
          divisions ( name )
        `)
        .eq('season_id', SEASON_ID)
        .order('round_number', { ascending: true })

      if (queryError) {
        console.error('Error cargando calendario:', queryError)
        setError('No se pudo cargar el calendario: ' + queryError.message)
      } else {
        setRaces(data || [])
      }
      setLoading(false)
    }
    loadCalendar()
  }, [])

  const weekends = useMemo(() => Object.values(
    races.reduce((groups, race) => {
      const round = race.round_number
      if (!groups[round]) {
        groups[round] = {
          round,
          circuit: race.circuits?.name || 'Circuito pendiente',
          races: []
        }
      }
      groups[round].races.push(race)
      return groups
    }, {})
  ).sort((a, b) => a.round - b.round), [races])

  async function toggleWeekend(weekend) {
    if (expandedRound === weekend.round) {
      setExpandedRound(null)
      return
    }

    setExpandedRound(weekend.round)
    if (resultsByRound[weekend.round]) return

    const raceIds = weekend.races.map(race => race.id)
    if (!raceIds.length) return

    setLoadingRound(weekend.round)
    setResultsErrors(current => ({ ...current, [weekend.round]: '' }))

    try {
      const [resultsResponse, entriesResponse] = await Promise.all([
        supabase
          .from('race_results')
          .select(`
            id,
            race_id,
            entry_id,
            driver_id,
            team_id,
            original_position,
            finishing_position,
            race_time,
            time_gap,
            status,
            participation_type,
            notes,
            is_pole_position,
            is_fastest_lap,
            time_penalty_seconds,
            driver_points,
            points_awarded
          `)
          .in('race_id', raceIds),

        supabase
          .from('season_entries')
          .select(`
            id,
            driver_id,
            team_id,
            drivers ( id, name, gt7_id, photo_path ),
            teams ( id, name )
          `)
          .eq('season_id', SEASON_ID)
      ])

      if (resultsResponse.error) throw resultsResponse.error
      if (entriesResponse.error) throw entriesResponse.error

      const resultRows = resultsResponse.data || []
      const entries = entriesResponse.data || []
      const resultIds = resultRows.map(result => result.id)
      const participantDriverIds = [...new Set(
        resultRows.map(result => result.driver_id).filter(Boolean)
      )]

      let participantDrivers = []
      if (participantDriverIds.length) {
        const { data, error: driversError } = await supabase
          .from('drivers')
          .select('id, name, gt7_id, photo_path')
          .in('id', participantDriverIds)

        if (driversError) throw driversError
        participantDrivers = data || []
      }

      let penalties = []
      if (resultIds.length) {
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

      const entryById = Object.fromEntries(entries.map(entry => [entry.id, entry]))
      const driverById = Object.fromEntries(
        participantDrivers.map(driver => [driver.id, driver])
      )
      const penaltyByResultId = Object.fromEntries(
        penalties.map(penalty => [penalty.race_result_id, penalty])
      )

      const divisionResults = weekend.races.map(race => {
        const raceResults = resultRows
          .filter(result => result.race_id === race.id)
          .map(result => {
            const entry = result.entry_id ? entryById[result.entry_id] : null
            const replacedEntryId = result.notes?.startsWith('ORU_REPLACED_ENTRY:')
              ? result.notes.split(':')[1]
              : null
            const replacedEntry = replacedEntryId ? entryById[replacedEntryId] : null
            const participant = driverById[result.driver_id] || entry?.drivers || replacedEntry?.drivers
            const teamEntry = entry || replacedEntry
            const penalty = penaltyByResultId[result.id] || {}

            return {
              ...result,
              driverName: participant?.name || 'Piloto no identificado',
              photoPath:
                participant?.photo_path ||
                entry?.drivers?.photo_path ||
                replacedEntry?.drivers?.photo_path ||
                '',
              gt7Id: participant?.gt7_id || '',
              teamName: teamEntry?.teams?.name || 'Sin equipo',
              replacedDriverName: result.participation_type === 'reemplazo'
                ? (entry?.drivers?.name || '')
                : '',
              driverDeduction: Number(penalty.driver_points_deduction || 0),
              teamDeduction: Number(penalty.team_points_deduction || 0),
              points: Number(result.driver_points ?? result.points_awarded ?? 0)
            }
          })

        raceResults.sort((a, b) => {
          const aPosition = Number(a.finishing_position ?? a.original_position)
          const bPosition = Number(b.finishing_position ?? b.original_position)
          const aHasPosition = Number.isFinite(aPosition) && aPosition > 0
          const bHasPosition = Number.isFinite(bPosition) && bPosition > 0
          if (aHasPosition && bHasPosition) return aPosition - bPosition
          if (aHasPosition) return -1
          if (bHasPosition) return 1
          return (a.driverName || '').localeCompare(b.driverName || '')
        })

        return {
          raceId: race.id,
          divisionName: race.divisions?.name || 'División',
          status: race.status,
          results: raceResults
        }
      }).sort((a, b) =>
        (divisionOrder[a.divisionName] || 99) -
        (divisionOrder[b.divisionName] || 99)
      )

      setResultsByRound(current => ({ ...current, [weekend.round]: divisionResults }))
      setSelectedDivisionByRound(current => ({
        ...current,
        [weekend.round]: current[weekend.round] || divisionResults[0]?.raceId || ''
      }))
    } catch (err) {
      console.error('Error cargando resultados del calendario:', err)
      setResultsErrors(current => ({
        ...current,
        [weekend.round]: err.message || 'No se pudieron cargar los resultados.'
      }))
    } finally {
      setLoadingRound(null)
    }
  }

  return (
    <section className="content-section calendar-page">
      {loading ? (
        <div className="calendar-message">Cargando calendario...</div>
      ) : error ? (
        <div className="calendar-message error">{error}</div>
      ) : weekends.length === 0 ? (
        <div className="calendar-message">Todavía no hay carreras programadas.</div>
      ) : (
        <div className="calendar-grid">
          {weekends.map(weekend => {
            const info = grandPrixInfo[weekend.round] || {}
            const orderedRaces = [...weekend.races].sort(
              (a, b) =>
                (divisionOrder[a.divisions?.name] || 99) -
                (divisionOrder[b.divisions?.name] || 99)
            )
            const isExpanded = expandedRound === weekend.round
            const roundResults = resultsByRound[weekend.round]

            return (
              <article className={`calendar-card ${isExpanded ? 'is-expanded' : ''}`} key={weekend.round}>
                <button
                  type="button"
                  className="calendar-card-toggle"
                  onClick={() => toggleWeekend(weekend)}
                  aria-expanded={isExpanded}
                >
                  <div className="calendar-card-header">
                    <span className="calendar-round">
                      R{String(weekend.round).padStart(2, '0')}
                    </span>
                    <span className="calendar-country">
                      <CountryFlag country={info.country} size={18} />
                      {info.country || 'ORU RACING'}
                    </span>
                  </div>

                  <div className="calendar-card-main">
                    <h3>{info.name || `Gran Premio ${weekend.round}`}</h3>
                    <p className="calendar-circuit">{weekend.circuit}</p>
                    <div className="calendar-meta">
                      <span>{formatDateRange(weekend.races)}</span>
                      <span>{info.laps || '—'} vueltas</span>
                    </div>
                  </div>

                  <div className="calendar-card-footer">
                    <div className="calendar-liga-summary">
                      {orderedRaces.map(race => (
                        <div className="calendar-liga-row" key={race.id}>
                          <strong>{race.divisions?.name || 'División'}</strong>
                          <span>{formatDate(race.scheduled_at)}</span>
                          <b>{formatTime(race.scheduled_at)}</b>
                        </div>
                      ))}
                    </div>
                    <div className="calendar-card-label">
                      <span className="calendar-status-dot" />
                      {weekend.races.every(race => race.status === 'completed')
                        ? 'Resultados disponibles · Ver resumen'
                        : 'Seleccionar para consultar resultados'}
                    </div>
                  </div>
                  <span className="calendar-expand-hint">
                    {isExpanded ? 'CERRAR RESUMEN' : 'VER RESUMEN DE CARRERA'}
                    <span aria-hidden="true">{isExpanded ? '−' : '+'}</span>
                  </span>
                </button>

                {isExpanded && (
                  <div className="calendar-results-panel">
                    {loadingRound === weekend.round ? (
                      <div className="calendar-results-message">Cargando resultados de las tres ligas...</div>
                    ) : resultsErrors[weekend.round] ? (
                      <div className="calendar-results-message error">{resultsErrors[weekend.round]}</div>
                    ) : !roundResults?.some(item => item.results.length > 0) ? (
                      <div className="calendar-results-message">
                        Todavía no hay resultados registrados para esta fecha.
                      </div>
                    ) : (
                      <>
                        <div className="calendar-division-tabs" role="tablist" aria-label="Seleccionar liga">
                          {roundResults.map(division => (
                            <button
                              type="button"
                              role="tab"
                              aria-selected={(selectedDivisionByRound[weekend.round] || roundResults[0]?.raceId) === division.raceId}
                              className={`calendar-division-tab ${(selectedDivisionByRound[weekend.round] || roundResults[0]?.raceId) === division.raceId ? 'active' : ''}`}
                              key={division.raceId}
                              onClick={() => setSelectedDivisionByRound(current => ({
                                ...current,
                                [weekend.round]: division.raceId
                              }))}
                            >
                              {division.divisionName}
                              <span>{division.results.length}</span>
                            </button>
                          ))}
                        </div>

                        {roundResults
                          .filter(division =>
                            division.raceId === (selectedDivisionByRound[weekend.round] || roundResults[0]?.raceId)
                          )
                          .map(division => (
                            <section className="calendar-division-results" key={division.raceId} role="tabpanel">
                              <div className="calendar-division-heading">
                                <div>
                                  <span>RESULTADOS OFICIALES</span>
                                  <h4>{division.divisionName}</h4>
                                </div>
                                <span className={`calendar-result-status ${division.status === 'completed' ? 'completed' : ''}`}>
                                  {division.status === 'completed' ? 'COMPLETADA' : 'RESULTADOS REGISTRADOS'}
                                </span>
                              </div>

                              {division.results.length === 0 ? (
                                <p className="calendar-no-division-results">No hay resultados registrados en esta liga.</p>
                              ) : (
                                <div className="calendar-results-table-wrap">
                                  <table className="calendar-results-table">
                                    <thead>
                                      <tr>
                                        <th>POS.</th>
                                        <th>FOTO</th>
                                        <th>PILOTO</th>
                                        <th>GT7 ID</th>
                                        <th>EQUIPO</th>
                                        <th>PTS.</th>
                                        <th>POS. GT7</th>
                                        <th>TIEMPO GT7</th>
                                        <th>TIEMPO AJUSTADO</th>
                                        <th>ESTADO</th>
                                        <th>POLE</th>
                                        <th>V. RÁPIDA</th>
                                        <th>PEN. (s)</th>
                                        <th>DESC. PTS.</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {division.results.map(result => (
                                        <tr key={result.id} className={result.participation_type === 'reemplazo' ? 'replacement-result' : ''}>
                                          <td className="calendar-result-position-cell">
                                            <span className={`calendar-result-position-badge ${
                                              Number(result.finishing_position ?? result.original_position) === 1
                                                ? 'position-gold'
                                                : Number(result.finishing_position ?? result.original_position) === 2
                                                  ? 'position-silver'
                                                  : Number(result.finishing_position ?? result.original_position) === 3
                                                    ? 'position-bronze'
                                                    : 'position-standard'
                                            }`}>
                                              {result.finishing_position ?? '—'}
                                            </span>
                                          </td>
                                          <td className="calendar-result-photo-cell">
                                            {result.photoPath ? (
                                              <img
                                                className="calendar-result-driver-photo"
                                                src={getPhotoUrl(result.photoPath)}
                                                alt={result.driverName}
                                                loading="lazy"
                                              />
                                            ) : (
                                              <span className="calendar-result-driver-photo-placeholder">
                                                {result.driverName?.charAt(0) || '?'}
                                              </span>
                                            )}
                                          </td>
                                          <td className="calendar-result-name-cell">
                                            <span className="calendar-result-driver-info">
                                              <strong>{result.driverName}</strong>
                                              <small>
                                                {participationLabel(result.participation_type)}
                                                {result.participation_type === 'reemplazo' && result.replacedDriverName
                                                  ? ` · Reemplaza a ${result.replacedDriverName}`
                                                  : ''}
                                                {result.participation_type === 'relevo' && result.notes
                                                  ? ` · ${result.notes}`
                                                  : ''}
                                              </small>
                                            </span>
                                          </td>
                                          <td className="calendar-result-gt7">{result.gt7Id || '—'}</td>
                                          <td>{result.teamName}</td>
                                          <td className="calendar-result-points">{result.points}</td>
                                          <td>{result.original_position ?? '—'}</td>
                                          <td>{result.race_time || result.time_gap || '—'}</td>
                                          <td>{formatAdjustedTime(result.race_time || result.time_gap, result.time_penalty_seconds)}</td>
                                          <td>
                                            <span className={`calendar-result-state state-${result.status || 'unknown'}`}>
                                              {statusLabel(result.status)}
                                            </span>
                                          </td>
                                          <td>{result.is_pole_position ? 'Sí' : '—'}</td>
                                          <td>{result.is_fastest_lap ? 'Sí' : '—'}</td>
                                          <td>{Number(result.time_penalty_seconds || 0) > 0 ? `+${result.time_penalty_seconds}` : '—'}</td>
                                          <td>{result.driverDeduction > 0 ? `-${result.driverDeduction}` : '—'}</td>
                                          
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </section>
                          ))}
                      </>
                    )}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}

export default Calendar
