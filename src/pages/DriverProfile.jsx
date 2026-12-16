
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

function getPhotoUrl(path) {
  if (!path) return null

  return path.startsWith('http')
    ? path
    : supabase.storage
        .from('oru-assets')
        .getPublicUrl(path).data.publicUrl
}

function getCountryFlag(country) {
  if (!country) return null

  const normalized = country.trim().toLowerCase()

  const flags = {
    honduras: '🇭🇳',
    mexico: '🇲🇽',
    méxico: '🇲🇽',
    guatemala: '🇬🇹',
    'el salvador': '🇸🇻',
    nicaragua: '🇳🇮',
    'costa rica': '🇨🇷',
    panama: '🇵🇦',
    panamá: '🇵🇦',
    'estados unidos': '🇺🇸',
    usa: '🇺🇸',
    'united states': '🇺🇸',
    colombia: '🇨🇴',
    venezuela: '🇻🇪',
    argentina: '🇦🇷',
    brasil: '🇧🇷',
    brazil: '🇧🇷',
    chile: '🇨🇱',
    peru: '🇵🇪',
    españa: '🇪🇸',
    spain: '🇪🇸'
  }

  return flags[normalized] || '🏁'
}

function DriverProfile() {
  const { id } = useParams()

  const [driver, setDriver] = useState(null)
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function loadProfile() {
      setLoading(true)
      setError('')

      try {
        const { data: driverData, error: driverError } =
          await supabase
            .from('drivers')
            .select('id, name, psn_id, country, photo_path')
            .eq('id', id)
            .single()

        if (driverError) throw driverError

        const { data: entries, error: entriesError } =
          await supabase
            .from('season_entries')
            .select('id, season_id, division_id, team_id, car_number')
            .eq('driver_id', id)

        if (entriesError) throw entriesError

        const rows = entries || []

        const seasonIds = [
          ...new Set(rows.map(item => item.season_id).filter(Boolean))
        ]

        const teamIds = [
          ...new Set(rows.map(item => item.team_id).filter(Boolean))
        ]

        const divisionIds = [
          ...new Set(rows.map(item => item.division_id).filter(Boolean))
        ]

        const [
          { data: seasons, error: seasonsError },
          { data: teams, error: teamsError },
          { data: divisions, error: divisionsError }
        ] = await Promise.all([
          seasonIds.length
            ? supabase
                .from('seasons')
                .select('id, season_number')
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

        const historyData = rows.map(entry => ({
          ...entry,
          season: seasonMap[entry.season_id],
          team: teamMap[entry.team_id],
          division: divisionMap[entry.division_id]
        })).sort((a, b) =>
          (b.season?.season_number || 0) -
          (a.season?.season_number || 0)
        )

        if (!active) return

        setDriver(driverData)
        setHistory(historyData)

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
    history
      .map(entry => entry.season_id)
      .filter(Boolean)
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
              {driver.psn_id || 'PSN ID no registrado'}
            </p>

            {driver.country && (
              <div className="public-driver-country">
                <span>{getCountryFlag(driver.country)}</span>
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
                <strong>
                  {latestEntry?.division?.name || '—'}
                </strong>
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
              <strong>—</strong>
              <span>Puntos</span>
            </div>

            <div className="public-driver-stat">
              <strong>—</strong>
              <span>Victorias</span>
            </div>

            <div className="public-driver-stat">
              <strong>—</strong>
              <span>Podios</span>
            </div>

            <div className="public-driver-stat">
              <strong>—</strong>
              <span>Carreras</span>
            </div>

          </div>

          <p className="public-driver-stats-note">
            Las estadísticas históricas estarán disponibles
            cuando se registren los resultados de las carreras.
          </p>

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
                      <span>
                        División: {entry.division.name}
                      </span>
                    </div>
                  )}

                  <p className="public-driver-season-pending">
                    Resultados de temporada pendientes de registro.
                  </p>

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
