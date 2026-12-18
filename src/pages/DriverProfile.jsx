
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import {
  Trophy,
  Medal,
  CalendarDays,
  UserRound,
  AlertCircle
} from 'lucide-react'
import './DriverProfile.css'
import CountryFlag from '../components/CountryFlag'

function getPhotoUrl(path) {
  if (!path) return null

  return path.startsWith('http')
    ? path
    : supabase.storage
        .from('oru-assets')
        .getPublicUrl(path).data.publicUrl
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
  if (!result || result.status === 'dns') return '—'
  if (result.finishing_position == null) return '—'

  return `P${result.finishing_position}`
}

function getRacePoints(result) {
  if (!result) return '—'
  return Number(result.driver_points ?? result.points_awarded ?? 0)
}

function DriverProfile() {
  const { id } = useParams()

  const [driver, setDriver] = useState(null)
  const [history, setHistory] = useState([])
  const [statistics, setStatistics] = useState({
  points: 0,
  victories: 0,
  podiums: 0,
  races: 0,
  fastestLaps: 0,
  poles: 0
})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function loadProfile() {
      setLoading(true)
      setError('')

      try {
        // PERFIL DEL PILOTO
        const { data: driverData, error: driverError } =
          await supabase
            .from('drivers')
            .select('id, name, psn_id, gt7_id, country, photo_path')
            .eq('id', id)
            .single()

        if (driverError) throw driverError

        // INSCRIPCIONES DEL PILOTO
        const { data: entries, error: entriesError } =
          await supabase
            .from('season_entries')
            .select('id, season_id, division_id, team_id, car_number')
            .eq('driver_id', id)

        if (entriesError) throw entriesError

        const rows = entries || []

        const seasonIds = [...new Set(
          rows.map(item => item.season_id).filter(Boolean)
        )]

        const teamIds = [...new Set(
          rows.map(item => item.team_id).filter(Boolean)
        )]

        const divisionIds = [...new Set(
          rows.map(item => item.division_id).filter(Boolean)
        )]

        // INFORMACIÓN DE TEMPORADAS, EQUIPOS Y DIVISIONES
        const [
          { data: seasons, error: seasonsError },
          { data: teams, error: teamsError },
          { data: divisions, error: divisionsError }
        ] = await Promise.all([
          seasonIds.length
            ? supabase
                .from('seasons')
                .select('id, season_number, name')
                .in('id', seasonIds)
            : Promise.resolve({ data: [], error: null }),

          teamIds.length
            ? supabase
                .from('teams')
                .select('id, name, logo_path')
                .in('id', teamIds)
            : Promise.resolve({ data: [], error: null }),

          divisionIds.length
            ? supabase
                .from('divisions')
                .select('id, name')
                .in('id', divisionIds)
            : Promise.resolve({ data: [], error: null })
        ])

        if (seasonsError || teamsError || divisionsError) {
          throw seasonsError || teamsError || divisionsError
        }

        const seasonMap = Object.fromEntries(
          (seasons || []).map(item => [item.id, item])
        )

        const teamMap = Object.fromEntries(
          (teams || []).map(item => [item.id, item])
        )

        const divisionMap = Object.fromEntries(
          (divisions || []).map(item => [item.id, item])
        )

        // RESULTADOS DE CADA TEMPORADA Y DIVISIÓN
        const historyData = await Promise.all(
          rows.map(async entry => {
            const { data: races, error: racesError } =
              await supabase
                .from('races')
                .select('*')
                .eq('season_id', entry.season_id)
                .eq('division_id', entry.division_id)

            if (racesError) throw racesError

            const orderedRaces = [...(races || [])].sort(
              (a, b) =>
                Number(a.round_number || 0) -
                Number(b.round_number || 0)
            )

            if (orderedRaces.length === 0) {
              return {
                ...entry,
                season: seasonMap[entry.season_id],
                team: teamMap[entry.team_id],
                division: divisionMap[entry.division_id],
                races: []
              }
            }

            const raceIds = orderedRaces.map(race => race.id)

            const { data: results, error: resultsError } =
              await supabase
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

            const pilotResults = allResults.filter(
              result => result.entry_id === entry.id
            )

            const raceHistory = orderedRaces.map(race => {
              const raceResults = allResults.filter(
                result => result.race_id === race.id
              )

              const pilotResult = pilotResults.find(
                result => result.race_id === race.id
              )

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

            return {
              ...entry,
              season: seasonMap[entry.season_id],
              team: teamMap[entry.team_id],
              division: divisionMap[entry.division_id],
              races: raceHistory
            }
          })
        )

        historyData.sort((a, b) =>
          (b.season?.season_number || 0) -
          (a.season?.season_number || 0)
        )

        // ESTADÍSTICAS INDIVIDUALES
        const allPilotResults = historyData.flatMap(entry =>
          entry.races
            .filter(race => race.result)
            .map(race => race.result)
        )

        const classifiedResults = allPilotResults.filter(
          result => result.status === 'classified'
        )

        const totalPoints = allPilotResults.reduce(
          (sum, result) =>
            sum + Number(
              result.driver_points ?? result.points_awarded ?? 0
            ),
          0
        )

        const totalVictories = classifiedResults.filter(
          result => Number(result.finishing_position) === 1
        ).length

        const totalFastestLaps = allPilotResults.filter(
  result => result.is_fastest_lap === true
).length

const totalPoles = allPilotResults.filter(
  result => result.is_pole_position === true
).length

        const totalPodiums = classifiedResults.filter(
          result => Number(result.finishing_position) <= 3 &&
            Number(result.finishing_position) >= 1
        ).length

        if (!active) return

        setDriver(driverData)
        setHistory(historyData)
        setStatistics({
  points: totalPoints,
  victories: totalVictories,
  podiums: totalPodiums,
  races: allPilotResults.length,
  fastestLaps: totalFastestLaps,
  poles: totalPoles
})

      } catch (err) {
        console.error('Error cargando perfil:', err)

        if (active) {
          setError('No se pudo cargar el perfil del piloto.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    if (id) loadProfile()

    return () => {
      active = false
    }
  }, [id])

  if (loading) {
    return (
      <section className="content-section driver-profile-page">
        <p>Cargando perfil del piloto...</p>
      </section>
    )
  }

  if (error || !driver) {
    return (
      <section className="content-section driver-profile-page">
        <div className="driver-profile-error">
          <AlertCircle size={28} />
          <h2>PERFIL NO DISPONIBLE</h2>
          <p>{error || 'No encontramos este piloto.'}</p>
        </div>
      </section>
    )
  }

  const photoUrl = getPhotoUrl(driver.photo_path)
  const latestEntry = history[0]

  const totalSeasons = new Set(
    history.map(entry => entry.season_id).filter(Boolean)
  ).size

  const latestTeam = latestEntry?.team?.name || 'Sin registrar'
  const latestCar = latestEntry?.car_number

  return (
    <main className="driver-profile-page">
      <div className="driver-profile-container">

        {/* ENCABEZADO DEL PERFIL */}
        <section className="public-driver-header">

          <div className="public-driver-photo">
            {photoUrl ? (
              <img src={photoUrl} alt={driver.name} />
            ) : (
              <UserRound size={55} />
            )}
          </div>

          <div className="public-driver-info">
            <span className="public-driver-kicker">
              PERFIL DEL PILOTO
            </span>

            <h1>{driver.name}</h1>

            <p className="public-driver-psn">
              PSN: {driver.psn_id || 'No registrado'}
            </p>

            <p className="public-driver-psn">
              GT7: {driver.gt7_id || 'No registrado'}
            </p>

            {driver.country && (
              <div className="public-driver-country">
                <CountryFlag country={driver.country} size={20} />
                <span>{driver.country}</span>
              </div>
            )}
          </div>

          <div className="public-driver-sport-info">
            <h2>INFORMACIÓN DEPORTIVA</h2>

            <div className="public-driver-sport-grid">
              <div>
                <span>EQUIPO / AUTO</span>
                <strong>{latestTeam}</strong>
              </div>

              <div>
                <span>DIVISIÓN</span>
                <strong>{latestEntry?.division?.name || '—'}</strong>
              </div>

              <div>
                <span>TEMPORADAS</span>
                <strong>{totalSeasons}</strong>
              </div>

              <div>
                <span>NÚMERO DE AUTO</span>
                <strong>
                  {latestCar !== null && latestCar !== undefined
                    ? `#${latestCar}`
                    : '—'}
                </strong>
              </div>
            </div>
          </div>
        </section>

        {/* RESUMEN ESTADÍSTICO */}
        <section className="public-driver-statistics">
          <div className="public-driver-section-title">
            <Trophy size={20} />
            <h2>Resumen estadístico</h2>
          </div>

          <div className="public-driver-stats-grid">
            <div className="public-driver-stat">
  <strong>{statistics.fastestLaps}</strong>
  <span>Vueltas rápidas</span>
</div>

<div className="public-driver-stat">
  <strong>{statistics.poles}</strong>
  <span>Pole positions</span>
</div>

            <div className="public-driver-stat">
              <strong>{statistics.podiums}</strong>
              <span>Podios</span>
            </div>

            <div className="public-driver-stat">
              <strong>{statistics.races}</strong>
              <span>Carreras</span>
            </div>
          </div>
        </section>

        {/* TRAYECTORIA */}
        <section className="public-driver-history">
          <div className="public-driver-section-title">
            <Medal size={20} />
            <h2>Trayectoria</h2>
          </div>

          {history.length > 0 ? (
            <div className="public-driver-season-list">
              {history.map(entry => (
                <article
                  className="public-driver-season"
                  key={entry.id}
                >
                  <div className="public-driver-season-heading">
                    <CalendarDays size={19} />

                    <div>
                      <h3>
                        Temporada {entry.season?.season_number ?? '—'}
                      </h3>

                      <span>
                        Equipo / auto: {entry.team?.name || 'Sin registrar'}
                        {entry.car_number !== null &&
                          entry.car_number !== undefined
                          ? ` · #${entry.car_number}`
                          : ''}
                      </span>
                    </div>
                  </div>

                  {entry.division?.name && (
                    <div className="public-driver-season-details">
                      <span>División: {entry.division.name}</span>
                    </div>
                  )}

                  {entry.races.length > 0 ? (
                    <div className="public-driver-race-list">
                      {entry.races.map((race, index) => {
                        const result = race.result
                        const status = getRaceStatus(
                          result,
                          race.completed
                        )

                        return (
                          <div
                            className="public-driver-race"
                            key={race.id}
                          >
                            <div className="public-driver-race-round">
                              <span>FECHA</span>
                              <strong>
                                {String(
                                  race.round ?? index + 1
                                ).padStart(2, '0')}
                              </strong>
                            </div>

                            <div className="public-driver-race-info">
                              <strong>{race.name}</strong>

                              <div className="public-driver-race-status-line">
                                <span className={`public-driver-race-status ${
                                  !race.completed
                                    ? 'pending'
                                    : result?.status === 'dnf'
                                      ? 'dnf'
                                      : result?.status === 'dns'
                                        ? 'dns'
                                        : result
                                          ? 'completed'
                                          : 'unregistered'
                                }`}>
                                  {status}
                                </span>

                                {result && (
                                  <span className="public-driver-race-time">
                                    {result.race_time ||
                                      result.time_gap ||
                                      result.original_result ||
                                      ''}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="public-driver-race-result">
                              <span>POSICIÓN</span>
                              <strong>{getRacePosition(result)}</strong>
                            </div>

                            <div className="public-driver-race-result">
                              <span>PUNTOS</span>
                              <strong>{getRacePoints(result)}</strong>
                            </div>

                            <div className="public-driver-race-result public-driver-race-penalty">
                              <span>PEN. TIEMPO</span>
                              <strong>
                                {Number(result?.time_penalty_seconds) > 0
                                  ? `+${Number(result.time_penalty_seconds)} s`
                                  : '—'}
                              </strong>
                            </div>

                            <div className="public-driver-race-result public-driver-race-penalty points">
                              <span>DESC. PUNTOS</span>
                              <strong>
                                {Number(result?.penalty?.driver_points_deduction) > 0
                                  ? `−${Number(result.penalty.driver_points_deduction)} pts`
                                  : '—'}
                              </strong>
                            </div>

                            <div className="public-driver-race-awards">
                              {result?.is_fastest_lap && (
                                <span className="fastest-lap">VR</span>
                              )}

                              {result?.is_pole_position && (
                                <span className="pole">POLE</span>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="public-driver-season-pending">
                      No hay fechas registradas para esta temporada.
                    </p>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <p className="public-driver-empty">
              Este piloto todavía no tiene participaciones registradas.
            </p>
          )}
        </section>

      </div>
    </main>
  )
}

export default DriverProfile
