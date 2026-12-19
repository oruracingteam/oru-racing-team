
import { useEffect, useState } from 'react'
import {
  Trophy,
  ChartNoAxesColumnIncreasing,
  Users,
  Newspaper,
  Search,
  LogIn
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import '../App.css'
import './Home.css'


function Home() {
  const [championship, setChampionship] = useState(null)
  const [loading, setLoading] = useState(true)
  const [activeDivision, setActiveDivision] = useState('')
  const [divisions, setDivisions] = useState([])
  const [search, setSearch] = useState('')
  const [searchDrivers, setSearchDrivers] = useState([])
  const [searchNews, setSearchNews] = useState([])
  const [searchChampionships, setSearchChampionships] = useState([])
  const [searchLoading, setSearchLoading] = useState(false)
  const [searchPerformed, setSearchPerformed] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [latestStream, setLatestStream] = useState(null)

  const [news, setNews] = useState([])
  const [newsLoading, setNewsLoading] = useState(true)

  const [drivers, setDrivers] = useState([])
  const [teams, setTeams] = useState([])
  const [standingsLoading, setStandingsLoading] = useState(true)
  const [standingsError, setStandingsError] = useState('')

  // CARGAR ÚLTIMA TRANSMISIÓN
  useEffect(() => {
    let active = true

    async function loadLatestStream() {
      const { data, error } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', 'latest_stream')
        .single()

      if (!error && active && data?.value) {
        setLatestStream(data.value)
      }
    }

    loadLatestStream()

    return () => {
      active = false
    }
  }, [])

  // CARGAR NOTICIAS DE GRAN TURISMO
  useEffect(() => {
    let active = true

    async function loadNews() {
      const { data, error } = await supabase
        .from('gt7_news')
        .select('id, title, summary, article_url, image_url, category, published_at, source')
        .order('published_at', { ascending: false })
        .limit(4)

      if (error) {
        console.error('Error cargando noticias GT7:', error)
      }

      if (active) {
        setNews(data || [])
        setNewsLoading(false)
      }
    }

    loadNews()

    return () => {
      active = false
    }
  }, [])

  function getAssetUrl(path) {
    if (!path) return null

    return path.startsWith('http')
      ? path
      : supabase.storage.from('oru-assets').getPublicUrl(path).data.publicUrl
  }

  useEffect(() => {
    async function loadHome() {
      setLoading(true)
      setStandingsLoading(true)

      const { data: championshipData, error: championshipError } =
        await supabase
          .from('championships')
          .select('id, name, slug, description')
          .eq('slug', 'oru-super-formula')
          .maybeSingle()

      if (championshipError) {
        console.error('Error cargando campeonato:', championshipError)
      } else {
        setChampionship(championshipData)
      }

      if (!championshipData) {
        setStandingsError('No se encontró el campeonato.')
        setLoading(false)
        setStandingsLoading(false)
        return
      }

      const { data: season, error: seasonError } = await supabase
        .from('seasons')
        .select('id, season_number')
        .eq('championship_id', championshipData.id)
        .eq('season_number', 9)
        .maybeSingle()

      if (seasonError || !season) {
        console.error('Error buscando temporada:', seasonError)
        setStandingsError('No se pudo cargar la Temporada 9.')
        setLoading(false)
        setStandingsLoading(false)
        return
      }

      // Clasificaciones dinámicas de la Temporada 9
const driverStandingsQuery = supabase
  .from('driver_standings')
  .select('*')
  .eq('season_id', season.id)

const teamStandingsQuery = supabase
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
        supabase
          .from('divisions')
          .select('id, name, sort_order')
          .eq('season_id', season.id)
          .order('sort_order'),

        driverStandingsQuery,

        teamStandingsQuery,

        supabase
          .from('drivers')
          .select('id, name, photo_path'),

        supabase
          .from('teams')
          .select('id, name, logo_path'),

        supabase
          .from('season_entries')
          .select('driver_id, team_id, division_id')
          .eq('season_id', season.id)
      ])

      if (
        divisionError ||
        driverError ||
        teamError ||
        driversError ||
        teamsError ||
        entriesError
      ) {
        console.error({
          divisionError,
          driverError,
          teamError,
          driversError,
          teamsError,
          entriesError
        })

        setStandingsError('No se pudieron cargar las clasificaciones.')
        setLoading(false)
        setStandingsLoading(false)
        return
      }

      const driverMap = Object.fromEntries(
        (driverData || []).map(driver => [driver.id, driver])
      )

      const teamMap = Object.fromEntries(
        (teamData || []).map(team => [team.id, team])
      )

      const formattedDrivers = (driverStandings || [])
        .map(row => {
          return {
            ...row,
            driver: driverMap[row.driver_id],
            team: teamMap[row.team_id],
            division: divisionData.find(
              division => division.id === row.division_id
            ),
            points: Number(row.total_points || 0),
            status: row.status || 'normal',
            participation_type: row.participation_type || 'titular'
          }
        })
        .sort((a, b) =>
  b.points - a.points ||
  (a.driver?.name || '').localeCompare(b.driver?.name || '')
)

      const formattedTeams = (teamStandings || [])
        .map(row => ({
          ...row,
          team: teamMap[row.team_id],
          points: Number(row.total_points || 0)
        }))
        .sort((a, b) => b.points - a.points)

      setDivisions(divisionData || [])
      setActiveDivision(divisionData?.[0]?.id || '')
      setDrivers(formattedDrivers)
      setTeams(formattedTeams)

      setLoading(false)
      setStandingsLoading(false)
    }

    loadHome()
  }, [])

  const divisionDrivers = drivers
    .filter(driver => driver.division_id === activeDivision)
    .filter(driver =>
      driver.status !== 'descalificado' &&
      driver.participation_type === 'titular'
    )

  const visibleDrivers = divisionDrivers.slice(0, 3)
  const nextDrivers = divisionDrivers.slice(3, 6)

  const topTeams = teams.slice(0, 3)

  // BUSCADOR GLOBAL: pilotos, equipos, campeonatos y noticias.
  useEffect(() => {
    const term = search.trim()

    if (term.length < 2) {
      setSearchDrivers([])
      setSearchNews([])
      setSearchChampionships([])
      setSearchPerformed(false)
      setSearchError('')
      setSearchLoading(false)
      return
    }

    let active = true

    const timeout = setTimeout(async () => {
      setSearchLoading(true)
      setSearchError('')

      try {
        const pattern = `%${term}%`

        const [
          { data: nameMatches, error: nameError },
          { data: psnMatches, error: psnError },
          { data: teamMatches, error: teamError },
          { data: newsMatches, error: newsError }
        ] = await Promise.all([
          supabase
            .from('drivers')
            .select('id, name, psn_id, country, photo_path')
            .eq('is_active', true)
            .ilike('name', pattern)
            .limit(20),

          supabase
            .from('drivers')
            .select('id, name, psn_id, country, photo_path')
            .eq('is_active', true)
            .ilike('psn_id', pattern)
            .limit(20),

          supabase
            .from('teams')
            .select('id, name')
            .ilike('name', pattern)
            .limit(20),

          supabase
            .from('gt7_news')
            .select('id, title, summary, article_url, category, published_at')
            .or(`title.ilike.${pattern},summary.ilike.${pattern},category.ilike.${pattern}`)
            .order('published_at', { ascending: false })
            .limit(10)
        ])

        if (nameError || psnError || teamError || newsError) {
          throw nameError || psnError || teamError || newsError
        }

        let teamDrivers = []

        if (teamMatches?.length) {
          const teamIds = teamMatches.map(team => team.id)

          const { data: entries, error: entriesError } = await supabase
            .from('season_entries')
            .select('driver_id')
            .in('team_id', teamIds)

          if (entriesError) throw entriesError

          const driverIds = [
            ...new Set((entries || []).map(entry => entry.driver_id).filter(Boolean))
          ]

          if (driverIds.length) {
            const { data, error: driversError } = await supabase
              .from('drivers')
              .select('id, name, psn_id, country, photo_path')
              .eq('is_active', true)
              .in('id', driverIds)
              .limit(20)

            if (driversError) throw driversError
            teamDrivers = data || []
          }
        }

        const uniqueDrivers = Array.from(
          new Map(
            [...(nameMatches || []), ...(psnMatches || []), ...teamDrivers]
              .map(driver => [driver.id, driver])
          ).values()
        ).slice(0, 20)

        const seasons = [
          { number: 1, name: 'Campeonato ORU', status: 'Finalizada' },
          { number: 2, name: 'Campeonato ORU', status: 'Finalizada' },
          { number: 3, name: 'Campeonato ORU', status: 'Finalizada' },
          { number: 4, name: 'Campeonato ORU', status: 'Finalizada' },
          { number: 5, name: 'Campeonato ORU', status: 'Finalizada' },
          { number: 6, name: 'Campeonato ORU', status: 'Finalizada' },
          { number: 7, name: 'Campeonato ORU', status: 'Finalizada' },
          { number: 8, name: 'Campeonato ORU', status: 'Finalizada' },
          { number: 9, name: 'ORU Super Formula 2026', status: 'Finalizada' }
        ]

        const matchingChampionships = seasons.filter(season =>
          season.name.toLowerCase().includes(term.toLowerCase()) ||
          `temporada ${season.number}`.includes(term.toLowerCase()) ||
          String(season.number) === term
        )

        if (!active) return

        setSearchDrivers(uniqueDrivers)
        setSearchNews(newsMatches || [])
        setSearchChampionships(matchingChampionships)
        setSearchPerformed(true)
      } catch (error) {
        console.error('Error en búsqueda global:', error)
        if (active) {
          setSearchError('No se pudieron cargar los resultados. Inténtalo nuevamente.')
        }
      } finally {
        if (active) setSearchLoading(false)
      }
    }, 350)

    return () => {
      active = false
      clearTimeout(timeout)
    }
  }, [search])

  const hasSearchResults =
    searchDrivers.length > 0 ||
    searchNews.length > 0 ||
    searchChampionships.length > 0


  return (
    <div className="oru-site">

    

      <main>
        {/* PORTADA */}
        <section className="hero-section" id="inicio">
          <div className="hero-overlay"></div>

          <div className="hero-content">
            <div className="eyebrow">
              <span className="live-dot"></span>
              COMUNIDAD · SIMRACING · GRAN TURISMO 7
            </div>

            <h1>
              EXPLORA<br />
              <span>ORU</span> RACING
            </h1>

            <p>
              Apasionada por el simracing.  
            </p>
            
            <p>
              <strong>Descubre campeonatos, noticias y eventos.</strong>
            </p>


            <div className="hero-actions">
              <a href="#campeonatos" className="primary-button">
                Explorar campeonatos <span></span>
              </a>

              <a href="#noticias" className="secondary-button">
                Últimas noticias
              </a>
            </div>

            
          </div>
 



         
<div className="hero-video-card">

  <div className="hero-video-header">
    <div>
      <span className="video-header-kicker">ÚLTIMA TRANSMISIÓN</span>
      
    </div>

   <span className="video-header-icon">
  <svg
    width="28"
    height="20"
    viewBox="0 0 28 20"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <rect width="28" height="20" rx="5" fill="#E32636" />
    <path d="M12 5.5L19 10L12 14.5V5.5Z" fill="white" />
  </svg>
</span>
  </div>

  <div className="hero-video">
    {latestStream?.videoId ? (
      <iframe
        src={`https://www.youtube.com/embed/${latestStream.videoId}`}
        title={latestStream.title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
      />
    ) : (
      <div className="video-placeholder">
        <span>ORU RACING TEAM</span>
        <p>Preparando transmisiones...</p>
      </div>
    )}
  </div>

  {latestStream?.title && (
    <div className="hero-video-footer">
      {latestStream.title}
    </div>
  )}

</div>

          <div className="hero-side-label">PON A PRUEBA TUS LÍMITES</div>
        </section>

        {/* ACCESOS RÁPIDOS */}
        <section className="quick-stats">
          <a href="#campeonatos">
            <span className="stat-icon"><Trophy /></span>
            <span>
              <strong>Campeonatos</strong>
              <small>Competiciones ORU</small>
            </span>
            <b></b>
          </a>

          <a href="#clasificaciones">
            <span className="stat-icon"><ChartNoAxesColumnIncreasing /></span>
            <span>
              <strong>Clasificaciones</strong>
              <small>Posiciones actuales</small>
            </span>
            <b></b>
          </a>

          <a href="#discord">
            <span className="stat-icon"><Users /></span>
            <span>
              <strong>ORU Gamers</strong>
              <small>Canal de Discord</small>
            </span>
            <b></b>
          </a>

          <a href="#noticias">
            <span className="stat-icon"><Newspaper /></span>
            <span>
              <strong>Actualidad</strong>
              <small>Noticias y novedades</small>
            </span>
            <b></b>
          </a>
        </section>

        {/* CAMPEONATOS */}
        <section className="content-section championship-section" id="campeonatos">
          <div className="section-heading">
            <div>
              
              <h2>Campeonatos <span>destacados.</span></h2>
            </div>

            <a href="/campeonatos" className="text-link">
              Ver todos los campeonatos
            </a>
          </div>



{/* TEMPORADA 10 - CAMPEONATO DESTACADO */}
<article className="championship-card championship-card-upcoming">

  <div className="championship-image championship-image-upcoming">
    <div className="image-label">TEMPORADA 10</div>

    <div className="championship-upcoming-art">
      <span className="championship-upcoming-season">10</span>

      <span className="championship-upcoming-label">
        NUEVA TEMPORADA
      </span>

      <span className="championship-upcoming-title">
        TEMPORADA 10
      </span>

      <span className="championship-upcoming-name">
        ¿GT3, GT4, CALLE, MONOMARCA?
      </span>

      <span className="championship-upcoming-accent" />
    </div>
  </div>

  <div className="championship-info championship-info-upcoming">

    <span className="status-label">
      <i></i> PRÓXIMAMENTE
    </span>

    <h3>Una nueva temporada</h3>

    <p>
      Prepárate para nuevos desafíos, nuevas parrillas
      y más competición en ORU Racing Team.
    </p>

    <div className="championship-tags">
      <span>Gran Turismo 7</span>
      <span>Temporada 10</span>
      <span>Muy pronto</span>
    </div>

    <div className="championship-upcoming-button">
      Proximamente
    </div>

  </div>

</article>



          <article className="championship-card">
            <div className="championship-image">
  <div className="image-label">TEMPORADA 9</div>

  <div
    style={{
      flex: 1,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: '100%'
    }}
  >
    <img
      src="/super-formula-logo.webp"
      alt="ORU Super Formula"
      style={{
        width: '100%',
        maxHeight: '400px',
        objectFit: 'contain',
        display: 'block'
      }}
    />
  </div>
</div>

            <div className="championship-info">
              <span className="status-label">
                <i></i> CAMPEONATO ORU
              </span>

              <h3>
  {loading
    ? 'Cargando campeonato...'
    : 'Edición 2026'}
</h3>

              <p>
                {championship?.description ||
                  'Tres divisiones. Una comunidad. La pasión por competir.'}
              </p>

              <div className="championship-tags">
                <span>Gran Turismo 7</span>
                <span>3 divisiones</span>
                <span>Honda SF23</span>
              </div>

              <a href="temporadas/9/clasificaciones" className="primary-button">
                Explorar campeonato <span></span>
              </a>
            </div>
          </article>
        </section>

        {/* VISTA PREVIA DE CLASIFICACIONES */}
        <section
          className="content-section standings-section"
          id="clasificaciones"
        >
          {standingsLoading ? (
            <div className="team-standings-message">
              Cargando clasificaciones...
            </div>
          ) : standingsError ? (
            <div className="team-standings-message error">
              {standingsError}
            </div>
          ) : (
            <>
              {/* CAMPEONATO DE PILOTOS */}
              <div className="home-standings-heading home-section-heading">
                <div className="home-heading-title">

                  <h3>CLASIFICACIÓN <span>POR LIGAS</span></h3>

                  <p>
                    Los seis pilotos mejor posicionados de cada división.
                  </p>
                </div>

                <div className="home-division-tabs">
                  {divisions.map(division => (
                    <button
                      key={division.id}
                      className={activeDivision === division.id ? 'active' : ''}
                      onClick={() => setActiveDivision(division.id)}
                    >
                      {division.name}
                    </button>
                  ))}
                </div>
              </div>

              {divisionDrivers.length === 0 ? (
                <div className="team-standings-message">
                  Todavía no hay puntos registrados en esta división.
                </div>
              ) : (
                <>
                  {/* PODIO: PRIMEROS TRES */}
                  <div className="home-podium">
                    {visibleDrivers.map((pilot, index) => (
                      <a
                        href="/temporadas/9/clasificaciones"
                        className={`home-podium-card home-podium-${index + 1}`}
                        key={`${pilot.driver_id}-${pilot.division_id}`}
                      >
                        <div className="home-podium-photo">
                          {pilot.driver?.photo_path ? (
                            <img
                              src={getAssetUrl(pilot.driver.photo_path)}
                              alt={pilot.driver.name}
                            />
                          ) : (
                            <div className="home-podium-placeholder">
                              ORU
                            </div>
                          )}

                          <span>
                            {String(index + 1).padStart(2, '0')}
                          </span>
                        </div>

                        <div className="home-podium-info">
                          <strong>
                            {pilot.driver?.name || 'Piloto'}
                          </strong>

                          <div className="home-podium-team">
                            {pilot.team?.logo_path && (
                              <img
                                src={getAssetUrl(pilot.team.logo_path)}
                                alt={pilot.team.name}
                              />
                            )}

                            <span>{pilot.team?.name || '—'}</span>
                          </div>

                          <b>
                            {pilot.points.toLocaleString('es-HN')}
                            <small> PTS.</small>
                          </b>
                        </div>
                      </a>
                    ))}
                  </div>

                  {/* PUESTOS 4, 5 Y 6: LISTA SIN FOTOGRAFÍAS */}
                  {nextDrivers.length > 0 && (
                    <div className="home-next-drivers">
                      {nextDrivers.map((pilot, index) => (
                        <a
                          href="/temporadas/9/clasificaciones"
                          className="home-next-driver"
                          key={`${pilot.driver_id}-${pilot.division_id}`}
                        >
                          <span className="home-next-position">
                            {String(index + 4).padStart(2, '0')}
                          </span>

                          <div className="home-next-info">
                            <strong>
                              {pilot.driver?.name || 'Piloto'}
                            </strong>

                            <span>{pilot.team?.name || '—'}</span>
                          </div>

                          <b>
                            {pilot.points.toLocaleString('es-HN')}
                            <small> PTS.</small>
                          </b>
                        </a>
                      ))}
                    </div>
                  )}
                </>
              )}

              {/* CAMPEONATO DE EQUIPOS */}
              <div className="home-teams-preview">
                <div className="home-standings-heading home-section-heading">
                  <div className="home-heading-title">
                    

                    <h3>
                      CLASIFICACIÓN <span>DE ESCUDERÍAS</span>
                    </h3>

                    <p>
                      Los equipos que lideran la clasificación general.
                    </p>
                  </div>
                </div>

                {topTeams.length === 0 ? (
                  <div className="team-standings-message">
                    Todavía no hay puntos registrados.
                  </div>
                ) : (
                  <div className="home-teams-list">
                    {topTeams.map((row, index) => (
                      <a
                        href="/temporadas/9/clasificaciones"
                        className="home-team-row"
                        key={row.team_id}
                      >
                        <span className="home-team-position">
                          {String(index + 1).padStart(2, '0')}
                        </span>

                        {row.team?.logo_path ? (
                          <img
                            src={getAssetUrl(row.team.logo_path)}
                            alt={row.team.name}
                          />
                        ) : (
                          <span className="team-placeholder">OR</span>
                        )}

                        <strong>
                          {row.team?.name || row.team_name}
                        </strong>

                        <b>
                          {row.points.toLocaleString('es-HN')}
                          <small> PTS.</small>
                        </b>
                      </a>
                    ))}
                  </div>
                )}
              </div>

              <div className="home-standings-footer">
                <a
                  href="/temporadas/9/clasificaciones"
                  className="primary-button"
                >
                  Ver todas las posiciones <span></span>
                </a>
              </div>
            </>
          )}
        </section>

        
{/* NOTICIAS */}
<section className="content-section news-section" id="noticias">
  <div className="section-heading">
    <div>
      <span className="section-kicker">ACTUALIDAD GRAN TURISMO</span>
      <h2>Últimas <span>noticias.</span></h2>
    </div>

    <a
      href="/noticias"
      className="text-link"
    >
      Ver todas las noticias
    </a>
  </div>

  <div className="news-grid">
    {newsLoading ? (
      <p>Cargando noticias de Gran Turismo...</p>
    ) : news.length > 0 ? (
      news.map((item, index) => (
        <article
          className={`news-card ${index === 0 ? 'news-featured' : ''}`}
          key={item.id}
        >
          <a
            href={item.article_url}
            target="_blank"
            rel="noopener noreferrer"
            className="news-image"
          >
            {item.image_url && (
              <img
                src={item.image_url}
                alt={item.title}
                loading="lazy"
              />
            )}

            <span>
  {item.source === 'comunidad_oru'
    ? 'COMUNIDAD ORU'
    : 'GRAN TURISMO 7'}
</span>
          </a>

          <div className="news-meta">
            {item.category || 'GRAN TURISMO'}
            {item.published_at && (
              <> · {new Date(item.published_at).toLocaleDateString('es-HN')}</>
            )}
          </div>

          <h3>
            <a
              href={item.article_url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {item.title}
            </a>
          </h3>

          <p>
            {item.summary || 'Consulta la noticia completa en Gran Turismo.'}
          </p>
        </article>
      ))
    ) : (
      <p>No hay noticias disponibles en este momento.</p>
    )}
  </div>
</section>


        {/* COMUNIDAD */}
        <section className="community-banner" id="discord">
          <div>
            <span className="section-kicker">FORMA PARTE DE LA COMUNIDAD</span>

            <h2>
              Únete a ORU Gamers<br />
              <span>en Discord.</span>
            </h2>

            <p>
              Conecta con otros pilotos y vive la competición desde dentro.
            </p>
          </div>

          <a
  href="https://discord.gg/cG3g6rvbW"
  target="_blank"
  rel="noopener noreferrer"
  className="discord-button large"
>
  ◉ Unirme a ORU Gamers
</a>
        </section>
        

        {/* BUSCADOR */}
        <section className="content-section search-section" id="buscador">
          <div className="section-heading">
            <div>
              <span className="section-kicker">EXPLORA ORU</span>
              <h2>Encuentra tu <span>lugar.</span></h2>
            </div>
          </div>

          <div className="search-box">
            <Search size={20} strokeWidth={1.8} />

            <input
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="Buscar pilotos, equipos, campeonatos..."
            />

            <span className="search-hint">BUSCAR</span>
          </div>

          {search.trim().length >= 2 && (
            <div className="search-results">
              {searchLoading && <p>Buscando en ORU Racing Team...</p>}

              {!searchLoading && searchError && <p>{searchError}</p>}

              {!searchLoading && !searchError && searchPerformed && !hasSearchResults && (
                <p>No encontramos resultados para «{search.trim()}».</p>
              )}

              {!searchLoading && !searchError && searchPerformed && (
                <>
                  {searchDrivers.map(driver => (
                    <a key={`driver-${driver.id}`} href={`/pilotos/${driver.id}`}>
                      <strong>{driver.name}</strong>
                      <span>
                        PILOTO · {driver.psn_id || 'PSN ID no registrado'}
                      </span>
                    </a>
                  ))}

                  {searchChampionships.map(season => (
                    <a
                      key={`season-${season.number}`}
                      href={season.number === 9
                        ? '/temporadas/9/clasificaciones'
                        : '/campeonatos'}
                    >
                      <strong>{season.name}</strong>
                      <span>TEMPORADA {season.number} · {season.status}</span>
                    </a>
                  ))}

                  {searchNews.map(item => (
                    <a
                      key={`news-${item.id}`}
                      href={item.article_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <strong>{item.title}</strong>
                      <span>
                        NOTICIA · {item.category || 'GRAN TURISMO 7'}
                      </span>
                    </a>
                  ))}
                </>
              )}
            </div>
          )}

          {search.trim().length === 1 && (
            <div className="search-results">
              <p>Escribe al menos dos caracteres para comenzar la búsqueda.</p>
            </div>
          )}
        </section>
      </main>

      {/* PIE DE PÁGINA */}
      

    </div>
  )
}

export default Home

