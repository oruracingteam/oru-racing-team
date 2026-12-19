
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  UserRound,
  Trophy,
  Flag,
  CalendarDays,
  Medal,
  History,
  Settings,
  LogOut,
  Users,
  ChevronRight
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import './MiCuenta.css'

function MiCuenta() {
  const navigate = useNavigate()

  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [driver, setDriver] = useState(null)
  const [history, setHistory] = useState([])
const [raceResults, setRaceResults] = useState([])
const [availableDrivers, setAvailableDrivers] = useState([])
const [claimRequests, setClaimRequests] = useState([])
const [requestMode, setRequestMode] = useState(null)
const [selectedDriverId, setSelectedDriverId] = useState('')
const [requestedName, setRequestedName] = useState('')
const [requestedCountry, setRequestedCountry] = useState('')
const [requestedPsnId, setRequestedPsnId] = useState('')
const [submittingRequest, setSubmittingRequest] = useState(false)
const [requestMessage, setRequestMessage] = useState('')
const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)
  const [activeMobileSection, setActiveMobileSection] = useState('perfil')

  useEffect(() => {
    let active = true

    async function loadAccount() {
      setLoading(true)
      setError('')

      const { data: authData, error: authError } =
        await supabase.auth.getUser()

      if (authError || !authData.user) {
        if (active) {
          setUser(null)
          setLoading(false)
        }
        return
      }

      const currentUser = authData.user

      const [
        { data: profileData, error: profileError },
        { data: driverData, error: driverError }
      ] = await Promise.all([
        supabase
          .from('profiles')
          .select('display_name, role')
          .eq('id', currentUser.id)
          .maybeSingle(),

        supabase
          .from('drivers')
          .select('id, name, country, photo_path, psn_id, is_active')
          .eq('discord_user_id', currentUser.id)
          .maybeSingle()
      ])

      if (!active) return

      setUser(currentUser)
      setProfile(profileData)
      setDriver(driverData)
      // Cargar solicitudes realizadas por este usuario
const { data: requests, error: requestsError } = await supabase
  .from('driver_claim_requests')
  .select('id, driver_id, requested_name, status, created_at, admin_notes')
  .eq('user_id', currentUser.id)
  .order('created_at', { ascending: false })

if (!active) return

if (requestsError) {
  console.error('Error cargando solicitudes:', requestsError)
} else {
  setClaimRequests(requests || [])
}

// Si todavía no tiene piloto, buscar pilotos disponibles
if (!driverData) {
  const { data: available, error: availableError } = await supabase
    .from('drivers')
    .select('id, name, country, psn_id')
    .eq('is_active', true)
    .is('discord_user_id', null)
    .order('name', { ascending: true })

  if (!active) return

  if (availableError) {
    console.error('Error buscando pilotos disponibles:', availableError)
  } else {
    const pendingDriverIds = new Set(
      (requests || [])
        .filter(request => request.status === 'pending' && request.driver_id)
        .map(request => request.driver_id)
    )

    setAvailableDrivers(
      (available || []).filter(item => !pendingDriverIds.has(item.id))
    )
  }
}

      if (profileError) {
        console.error('Error cargando perfil:', profileError)
      }

      if (driverError) {
        console.error('Error buscando piloto:', driverError)
        setError('No se pudo consultar la vinculación del piloto.')
      }

      if (driverData) {
        // Consultar los resultados directamente por driver_id. Esto incluye
        // titulares, relevos, reservas y reemplazos manuales.
        const { data: results, error: resultsError } = await supabase
          .from('race_results')
          .select('id, race_id, driver_id, team_id, finishing_position, status, driver_points, participation_type, is_pole_position')
          .eq('driver_id', driverData.id)

        if (!active) return

        if (resultsError) {
          console.error('Error cargando resultados:', resultsError)
          setError('No se pudieron cargar los resultados del piloto.')
          setRaceResults([])
          setHistory([])
        } else {
          const driverResults = results || []
          setRaceResults(driverResults)

          const raceIds = [...new Set(driverResults.map(item => item.race_id).filter(Boolean))]
          const [
            { data: races, error: racesError },
            { data: standings, error: standingsError }
          ] = await Promise.all([
            raceIds.length
              ? supabase.from('races')
                  .select('id, season_id, division_id, round_number')
                  .in('id', raceIds)
              : Promise.resolve({ data: [], error: null }),
            supabase.from('season_final_driver_standings')
              .select('season_id, division_id, team_id, position, points')
              .eq('driver_id', driverData.id)
          ])

          if (!active) return

          if (racesError) {
            console.error('Error cargando carreras del historial:', racesError)
            setError('No se pudieron relacionar los resultados con sus carreras.')
            setHistory([])
          } else {
            const raceById = Object.fromEntries((races || []).map(item => [item.id, item]))
            const seasonIds = [...new Set((races || []).map(item => item.season_id).filter(Boolean))]
            const divisionIds = [...new Set((races || []).map(item => item.division_id).filter(Boolean))]
            const teamIds = [...new Set(driverResults.map(item => item.team_id).filter(Boolean))]

            const [
              { data: seasons, error: seasonsError },
              { data: divisions, error: divisionsError },
              { data: teams, error: teamsError }
            ] = await Promise.all([
              seasonIds.length
                ? supabase.from('seasons').select('id, name, season_number').in('id', seasonIds)
                : Promise.resolve({ data: [], error: null }),
              divisionIds.length
                ? supabase.from('divisions').select('id, name').in('id', divisionIds)
                : Promise.resolve({ data: [], error: null }),
              teamIds.length
                ? supabase.from('teams').select('id, name').in('id', teamIds)
                : Promise.resolve({ data: [], error: null })
            ])

            if (!active) return

            if (seasonsError || divisionsError || teamsError) {
              console.error('Error cargando datos del historial:', seasonsError || divisionsError || teamsError)
              setError('No se pudieron cargar los datos de temporadas, divisiones o equipos.')
              setHistory([])
            } else {
              // Agrupar los resultados por temporada, división y equipo.
              const grouped = new Map()

              driverResults.forEach(result => {
                const race = raceById[result.race_id]
                if (!race?.season_id || !race?.division_id) return

                const key = `${race.season_id}-${race.division_id}-${result.team_id || 'no-team'}`
                if (!grouped.has(key)) {
                  grouped.set(key, {
                    season_id: race.season_id,
                    division_id: race.division_id,
                    team_id: result.team_id,
                    points: 0,
                    races_count: 0,
                    results: []
                  })
                }

                const item = grouped.get(key)
                item.points += Number(result.driver_points || 0)
                item.races_count += 1
                item.results.push(result)
              })

              const finalStandings = standings || []
              const enrichedHistory = [...grouped.values()].map(item => {
                const finalStanding = finalStandings.find(value =>
                  value.season_id === item.season_id &&
                  value.division_id === item.division_id &&
                  (!item.team_id || value.team_id === item.team_id)
                )

                return {
                  ...item,
                  position: finalStanding?.position ?? null,
                  // Si hay una clasificación final, conserva sus puntos;
                  // de lo contrario usa la suma de puntos de las carreras.
                  points: finalStanding?.points ?? item.points,
                  season: seasons?.find(value => value.id === item.season_id),
                  division: divisions?.find(value => value.id === item.division_id),
                  team: teams?.find(value => value.id === item.team_id)
                }
              }).sort((a, b) =>
                Number(b.season?.season_number || 0) - Number(a.season?.season_number || 0)
              )

              if (standingsError) {
                console.warn('No se pudo consultar la clasificación final; se mostrarán puntos calculados desde los resultados.', standingsError)
              }

              setHistory(enrichedHistory)
            }
          }
        }
      } else {
        setHistory([])
        setRaceResults([])
      }

      if (active) setLoading(false)
    }

    loadAccount()

    return () => {
      active = false
    }
  }, [])

  async function handleRequestSubmit(event) {
  event.preventDefault()

  if (submittingRequest || !user) return

  setRequestMessage('')

  if (claimRequests.some(request => request.status === 'pending')) {
    setRequestMessage('Ya tienes una solicitud pendiente de revisión.')
    return
  }

  if (requestMode === 'claim' && !selectedDriverId) {
    setRequestMessage('Selecciona un piloto.')
    return
  }

  if (requestMode === 'new' && !requestedName.trim()) {
    setRequestMessage('Escribe el nombre del piloto.')
    return
  }

  setSubmittingRequest(true)

  const requestData = {
    user_id: user.id,
    driver_id: requestMode === 'claim' ? selectedDriverId : null,
    requested_name: requestMode === 'new' ? requestedName.trim() : null,
    requested_country: requestMode === 'new'
      ? requestedCountry.trim() || null
      : null,
    requested_psn_id: requestMode === 'new'
      ? requestedPsnId.trim() || null
      : null,
    status: 'pending'
  }

  const { error: insertError } = await supabase
    .from('driver_claim_requests')
    .insert(requestData)

  if (insertError) {
    console.error('Error enviando solicitud:', insertError)

    setRequestMessage(
      'No se pudo enviar la solicitud. Comprueba si ya tienes una solicitud pendiente.'
    )

    setSubmittingRequest(false)
    return
  }

  const { data: updatedRequests, error: reloadError } = await supabase
    .from('driver_claim_requests')
    .select('id, driver_id, requested_name, status, created_at, admin_notes')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  if (!reloadError) {
    setClaimRequests(updatedRequests || [])
  }

  setSelectedDriverId('')
  setRequestedName('')
  setRequestedCountry('')
  setRequestedPsnId('')
  setRequestMode(null)
  setRequestMessage('¡Solicitud enviada correctamente! Está pendiente de revisión.')

  setSubmittingRequest(false)
}
  async function handleLogout() {
    if (loggingOut) return

    setLoggingOut(true)

    const { error } = await supabase.auth.signOut()

    if (error) {
      console.error('Error cerrando sesión:', error)
      alert('No se pudo cerrar la sesión.')
      setLoggingOut(false)
      return
    }

    navigate('/')
  }

  const discordName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.user_metadata?.preferred_username ||
    'Usuario Discord'

  const discordAvatar = user?.user_metadata?.avatar_url

  const seasonCount = new Set(
  history.map(item => item.season_id)
).size

// Estadísticas generales de todas las temporadas
const totalRaces = raceResults.length

const totalVictories = raceResults.filter(
  item => Number(item.finishing_position) === 1
).length

const totalPodiums = raceResults.filter(
  item => {
    const position = Number(item.finishing_position)
    return position >= 1 && position <= 3
  }
).length

// Identificar la temporada más reciente
const latestSeasonNumber = history.reduce(
  (latest, item) => Math.max(
    latest,
    Number(item.season?.season_number || 0)
  ),
  0
)

const latestSeasonHistory = history.filter(
  item => Number(item.season?.season_number) === latestSeasonNumber
)

const latestHistory = latestSeasonHistory[0]

// Puntos correspondientes únicamente a la última temporada
const latestSeasonPoints = latestSeasonHistory.reduce(
  (total, item) => total + Number(item.points || 0),
  0
)

// Mejor posición registrada en esa temporada
const latestSeasonPositions = latestSeasonHistory
  .map(item => Number(item.position))
  .filter(position => position > 0)

const latestSeasonPosition = latestSeasonPositions.length
  ? Math.min(...latestSeasonPositions)
  : null

  if (loading) {
    return (
      <div className="mi-cuenta-page">
        <div className="account-loading">
          CARGANDO TU CUENTA...
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="mi-cuenta-page">
        <div className="account-message">
          <h1>MI CUENTA</h1>
          <p>Debes iniciar sesión con Discord para acceder a tu perfil.</p>
          <button onClick={() => navigate('/')}>
            VOLVER AL INICIO
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="mi-cuenta-page">
      <div className="account-container">

        {/* ENCABEZADO */}

        <div className="account-heading">
          <div>
            <span className="account-kicker">
              ORU RACING TEAM / ÁREA PERSONAL
            </span>
            <h1>MI <span>CUENTA.</span></h1>
            <p>Tu centro de actividad y trayectoria deportiva.</p>
          </div>

          <div className="account-heading-status">
            <span className="account-online-dot"></span>
            SESIÓN ACTIVA
          </div>
        </div>

        {error && (
          <div className="account-error">{error}</div>
        )}

        {/* NAVEGACIÓN EXCLUSIVA PARA MÓVILES */}
        <nav className="account-mobile-nav" aria-label="Apartados de Mi Cuenta">
          <button type="button" className={activeMobileSection === 'perfil' ? 'active' : ''} aria-pressed={activeMobileSection === 'perfil'} onClick={() => setActiveMobileSection('perfil')}>
            <UserRound size={17} /><span>PERFIL</span>
          </button>
          <button type="button" className={activeMobileSection === 'actividad' ? 'active' : ''} aria-pressed={activeMobileSection === 'actividad'} onClick={() => setActiveMobileSection('actividad')}>
            <History size={17} /><span>ACTIVIDAD</span>
          </button>
          <button type="button" className={activeMobileSection === 'estadisticas' ? 'active' : ''} aria-pressed={activeMobileSection === 'estadisticas'} onClick={() => setActiveMobileSection('estadisticas')}>
            <Medal size={17} /><span>ESTADÍSTICAS</span>
          </button>
          <button type="button" className={activeMobileSection === 'accesos' ? 'active' : ''} aria-pressed={activeMobileSection === 'accesos'} onClick={() => setActiveMobileSection('accesos')}>
            <ChevronRight size={17} /><span>ACCESOS</span>
          </button>
        </nav>

        {/* DISTRIBUCIÓN PRINCIPAL */}

        <div className={`account-dashboard mobile-section-${activeMobileSection}`}>

          {/* COLUMNA IZQUIERDA */}

          <aside className="account-left-column">

            <section className="account-panel account-identity-panel" data-mobile-section="perfil">

              <div className="account-panel-heading">
                <span>01 / IDENTIDAD</span>
                <UserRound size={17} />
              </div>

              <div className="account-avatar">
                {discordAvatar ? (
                  <img src={discordAvatar} alt="Avatar de Discord" />
                ) : (
                  <span>{discordName.charAt(0).toUpperCase()}</span>
                )}
              </div>

              <div className="account-profile-info">
                <span className="account-label">
                  CUENTA DE DISCORD
                </span>

                <h2>{discordName}</h2>

                <p>{user.email || 'Correo no disponible'}</p>
              </div>

              <div className="account-role">
                {profile?.role || 'member'}
              </div>

              <div className="account-identity-footer">
                <span className="account-online-dot"></span>
                Cuenta conectada
              </div>

            </section>

            <section className="account-panel account-driver-panel" data-mobile-section="perfil">
              
              <div className="account-panel-heading">
                <span>02 / PERFIL DEPORTIVO</span>
                <Trophy size={17} />
              </div>

              {driver ? (
                <>
                  {driver.photo_path ? (
                    <img
  src={
    driver.photo_path?.startsWith('http')
      ? driver.photo_path
      : supabase.storage
          .from('oru-assets')
          .getPublicUrl(driver.photo_path).data.publicUrl
  }
  alt={driver.name}
  className="account-driver-photo"
/>
                  ) : (
                    <div className="account-driver-placeholder">
                      <UserRound size={35} />
                    </div>
                  )}

                  <h3>{driver.name}</h3>

                  <div className="account-driver-detail">
                    <Flag size={14} />
                    {driver.country || 'País no registrado'}
                  </div>

                  <div className="account-driver-detail">
                    <Users size={14} />
                    PSN: {driver.psn_id || 'No registrado'}
                  </div>

                  <span className="account-linked-status">
                    PILOTO VINCULADO
                  </span>
                </>
              ) : (
                <div className="account-unlinked-card">
  <UserRound size={30} />

  <h3>Sin piloto vinculado</h3>

  <p>
    Reclama tu piloto actual o solicita crear un nuevo perfil deportivo.
    Ambas opciones requieren aprobación administrativa.
  </p>

  <span className="account-pending-status">
    SIN VINCULACIÓN
  </span>
</div>
              )}

            </section>

            {/* SOLICITUDES DE VINCULACIÓN */}
            {requestMode && !driver && (
  <section className="account-panel account-request-panel" data-mobile-section="perfil">
    <div className="account-panel-heading">
      <span>
        {requestMode === 'claim'
          ? 'RECLAMAR PILOTO'
          : 'REGISTRAR PILOTO'}
      </span>
    </div>

    <form onSubmit={handleRequestSubmit}>
      {requestMode === 'claim' ? (
        <>
          <label htmlFor="claim-driver">
            Selecciona tu piloto
          </label>

          <select
            id="claim-driver"
            value={selectedDriverId}
            onChange={event => setSelectedDriverId(event.target.value)}
            required
          >
            <option value="">Seleccionar piloto...</option>

            {availableDrivers.map(item => (
              <option key={item.id} value={item.id}>
                {item.name} {item.country ? `· ${item.country}` : ''}
              </option>
            ))}
          </select>

          {availableDrivers.length === 0 && (
            <p>No hay pilotos disponibles para reclamar.</p>
          )}
        </>
      ) : (
        <>
          <label htmlFor="requested-name">Nombre del piloto</label>
          <input
            id="requested-name"
            value={requestedName}
            onChange={event => setRequestedName(event.target.value)}
            placeholder="Nombre completo"
            required
          />

          <label htmlFor="requested-country">País</label>
          <input
            id="requested-country"
            value={requestedCountry}
            onChange={event => setRequestedCountry(event.target.value)}
            placeholder="País"
          />

          <label htmlFor="requested-psn">ID de PlayStation</label>
          <input
            id="requested-psn"
            value={requestedPsnId}
            onChange={event => setRequestedPsnId(event.target.value)}
            placeholder="Tu PSN ID"
          />
        </>
      )}

      {requestMessage && (
        <p role="status">{requestMessage}</p>
      )}

      <button
        type="submit"
        className="account-action-button account-action-primary"
        disabled={submittingRequest}
      >
        {submittingRequest ? 'ENVIANDO...' : 'ENVIAR SOLICITUD'}
      </button>

      <button
        type="button"
        className="account-action-button account-action-secondary"
        onClick={() => setRequestMode(null)}
        disabled={submittingRequest}
      >
        CANCELAR
      </button>
    </form>
  </section>
)}

{claimRequests.length > 0 && (
  <section className="account-panel account-request-panel" data-mobile-section="perfil">
    <div className="account-panel-heading">
      <span>04 / MIS SOLICITUDES</span>
      <History size={17} />
    </div>

    <div className="account-request-list">
      {claimRequests.map(request => (
        <div key={request.id} className="account-request-item">
          <div className="account-request-info">
            <strong>
              {request.requested_name ||
                availableDrivers.find(item => item.id === request.driver_id)?.name ||
                'Reclamación de piloto'}
            </strong>

            {request.admin_notes && (
              <p>{request.admin_notes}</p>
            )}
          </div>

          <span className={`account-request-status ${request.status}`}>
            {request.status === 'pending'
              ? 'PENDIENTE'
              : request.status === 'approved'
                ? 'APROBADA'
                : request.status === 'rejected'
                  ? 'RECHAZADA'
                  : request.status?.toUpperCase()}
          </span>
        </div>
      ))}
    </div>
  </section>
)}


            <section className="account-panel account-actions-panel" data-mobile-section="perfil">
              <div className="account-panel-heading">
                <span>03 / GESTIÓN DE CUENTA</span>
                <Settings size={17} />
              </div>

              <p className="account-actions-description">
                Gestiona tu perfil deportivo y tu sesión de ORU Racing Team.
              </p>

              {!driver && (
                <div className="account-action-buttons">
                  <button
                    type="button"
                    className="account-action-button account-action-primary"
                    onClick={() => {
                      setRequestMode('claim')
                      setRequestMessage('')
                    }}
                    disabled={claimRequests.some(request => request.status === 'pending')}
                  >
                    RECLAMAR PILOTO EXISTENTE
                  </button>

                  <button
                    type="button"
                    className="account-action-button account-action-secondary"
                    onClick={() => {
                      setRequestMode('new')
                      setRequestMessage('')
                    }}
                    disabled={claimRequests.some(request => request.status === 'pending')}
                  >
                    REGISTRAR NUEVO PILOTO
                  </button>
                </div>
              )}

              {requestMessage && (
                <p className="account-request-message" role="status">
                  {requestMessage}
                </p>
              )}

              <div className="account-action-divider" />
              {profile?.role === 'admin' && (
  <button
    type="button"
    className="account-action-button account-action-primary"
    onClick={() => navigate('/admin/solicitudes')}
  >
    <Users size={16} />
    REVISAR SOLICITUDES
  </button>
)}

              <button
                type="button"
                className="account-action-button account-action-secondary account-logout-action"
                onClick={handleLogout}
                disabled={loggingOut}
              >
                <LogOut size={16} />
                {loggingOut ? 'CERRANDO SESIÓN...' : 'CERRAR SESIÓN'}
              </button>
            </section>

          </aside>

          {/* COLUMNA CENTRAL */}

          <main className="account-center-column">

            <section className="account-panel account-activity-panel" data-mobile-section="actividad">

              <div className="account-panel-heading">
                <div>
                  <span>04 / ACTIVIDAD</span>
                  <h2>MI ACTIVIDAD.</h2>
                </div>

                <History size={20} />
              </div>

              <div className="account-activity-intro">
                <div>
                  <span className="account-label">
                    HISTORIAL DE COMPETICIÓN
                  </span>
                  <h3>Mi trayectoria deportiva</h3>
                  <p>
                    Tus participaciones y posiciones oficiales
                    registradas en ORU Racing Team.
                  </p>
                </div>
              </div>

              {driver ? (
                history.length > 0 ? (
                  <div className="account-history-list">

                    {history.map((item, index) => (
                      <article
                        className="account-history-card"
                        key={`${item.season_id}-${item.division_id}-${index}`}
                      >
                        <div className="account-history-position">
                          {item.position ? `${item.position}º` : '—'}
                        </div>

                        <div className="account-history-info">
                          <span className="account-kicker">
                            TEMPORADA {item.season?.season_number ?? ''}
                          </span>

                          <h3>
                            {item.season?.name || 'Temporada'}
                          </h3>

                          <p>
                            {item.team?.name || 'Equipo no disponible'}
                            {' · '}
                            {item.division?.name || 'División no disponible'}
                          </p>
                        </div>

                        <div className="account-history-points">
                          <strong>{item.points ?? 0}</strong>
                          <span>PUNTOS</span>
                        </div>

                        <ChevronRight
                          className="account-history-arrow"
                          size={17}
                        />
                      </article>
                    ))}

                  </div>
                ) : (
                  <div className="account-empty-state">
                    <History size={30} />
                    <h3>Todavía no hay actividad</h3>
                    <p>
                      Tus clasificaciones aparecerán aquí cuando
                      existan resultados registrados.
                    </p>
                  </div>
                )
              ) : (
                <div className="account-empty-state">
                  <Trophy size={30} />
                  <h3>Tu trayectoria comienza aquí</h3>
                  <p>
                    Vincula tu perfil deportivo para consultar
                    tus temporadas y resultados.
                  </p>
                </div>
              )}

            </section>

            <section className="account-panel account-seasons-panel" data-mobile-section="actividad">

              <div className="account-panel-heading">
                <div>
                  <span>05 / COMPETICIONES</span>
                  <h2>MIS TEMPORADAS.</h2>
                </div>

                <CalendarDays size={20} />
              </div>

              {latestHistory ? (
                <div className="account-latest-season">
                  <div className="account-season-icon">
                    <Trophy size={25} />
                  </div>

                  <div>
                    <span className="account-label">
                      ÚLTIMA TEMPORADA REGISTRADA
                    </span>

                    <h3>
                      {latestHistory.season?.name || 'Temporada'}
                    </h3>

                    <p>
                      {latestHistory.division?.name || 'División'}
                      {' · '}
                      {latestHistory.team?.name || 'Equipo'}
                    </p>
                  </div>

                  <div className="account-season-position">
                    <strong>
                      {latestHistory.position
                        ? `${latestHistory.position}º`
                        : '—'}
                    </strong>
                    <span>POSICIÓN</span>
                  </div>
                </div>
              ) : (
                <div className="account-empty-inline">
                  Todavía no hay temporadas registradas.
                </div>
              )}

            </section>

          </main>

          {/* COLUMNA DERECHA */}

          <aside className="account-right-column">

            <section className="account-panel account-statistics-panel" data-mobile-section="estadisticas">

              <div className="account-panel-heading">
                <span>06 / ESTADÍSTICAS</span>
                <Medal size={18} />
              </div>

              <h2>MI RESUMEN.</h2>

<p className="account-stats-description">
  Tu trayectoria deportiva en ORU.
</p>

<div className="account-stat">
  <div className="account-stat-icon">
    <Trophy size={18} />
  </div>
  <div>
    <strong>{totalVictories}</strong>
    <span>VICTORIAS</span>
  </div>
</div>

<div className="account-stat">
  <div className="account-stat-icon">
    <Medal size={18} />
  </div>
  <div>
    <strong>{totalPodiums}</strong>
    <span>PODIOS</span>
  </div>
</div>

<div className="account-stat">
  <div className="account-stat-icon">
    <Flag size={18} />
  </div>
  <div>
    <strong>—</strong>
    <span>POLES</span>
  </div>
</div>

<div className="account-stat">
  <div className="account-stat-icon">
    <CalendarDays size={18} />
  </div>
  <div>
    <strong>{totalRaces}</strong>
    <span>CARRERAS REGISTRADAS</span>
  </div>
</div>

<div className="account-latest-stats">
  <span className="account-label">
    ÚLTIMA TEMPORADA
  </span>

  <h3>
  {latestHistory?.season?.name || 'Sin temporada registrada'}
</h3>

  <div className="account-stat">
    <div className="account-stat-icon">
      <Trophy size={18} />
    </div>
    <div>
      <strong>
        {latestSeasonPoints.toLocaleString('es-HN')}
      </strong>
      <span>PUNTOS</span>
    </div>
  </div>

  <div className="account-stat">
    <div className="account-stat-icon">
      <Medal size={18} />
    </div>
    <div>
      <strong>
        {latestSeasonPosition || '—'}
      </strong>
      <span>POSICIÓN FINAL</span>
    </div>
  </div>
</div>

            </section>

            <section className="account-panel account-quick-panel" data-mobile-section="accesos">

              <div className="account-panel-heading">
                <span>07 / ACCESOS</span>
              </div>

              <h3>EXPLORA ORU.</h3>

              <a href="/campeonatos">
                Campeonatos
                <ChevronRight size={16} />
              </a>

              <a href="/temporadas/9/clasificaciones">
                Clasificaciones
                <ChevronRight size={16} />
              </a>

              <a href="/temporadas/9/pilotos">
                Pilotos
                <ChevronRight size={16} />
              </a>

              <a href="/noticias">
                Noticias
                <ChevronRight size={16} />
              </a>

            </section>

          </aside>

        </div>

      </div>
    </div>
  )
}

export default MiCuenta
