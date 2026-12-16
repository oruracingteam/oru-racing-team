
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Search as SearchIcon,
  Trophy,
  UserRound,
  Newspaper,
  ArrowUpRight,
  X
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import './Search.css'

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

function getPhotoUrl(path) {
  if (!path) return null

  return path.startsWith('http')
    ? path
    : supabase.storage.from('oru-assets').getPublicUrl(path).data.publicUrl
}

function getCountryFlag(country) {
  if (!country) return '🏁'

  const flags = {
    Honduras: '🇭🇳',
    México: '🇲🇽',
    Mexico: '🇲🇽',
    Guatemala: '🇬🇹',
    'El Salvador': '🇸🇻',
    Nicaragua: '🇳🇮',
    'Costa Rica': '🇨🇷',
    Panamá: '🇵🇦',
    Panama: '🇵🇦',
    Colombia: '🇨🇴',
    Venezuela: '🇻🇪',
    Argentina: '🇦🇷',
    Brasil: '🇧🇷',
    Chile: '🇨🇱',
    Perú: '🇵🇪',
    España: '🇪🇸'
  }

  return flags[country] || '🏁'
}

function Search({ isOpen, onClose }) {
  const [search, setSearch] = useState('')
  const [drivers, setDrivers] = useState([])
  const [news, setNews] = useState([])
  const [championships, setChampionships] = useState([])
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const [error, setError] = useState('')

  const inputRef = useRef(null)

  // Cerrar con Escape y enfocar el buscador al abrir.
  useEffect(() => {
    if (!isOpen) return

    const timeout = setTimeout(() => {
      inputRef.current?.focus()
    }, 100)

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    document.addEventListener('keydown', handleKeyDown)

    return () => {
      clearTimeout(timeout)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, onClose])

  // Evitar desplazamiento de la página mientras el buscador está abierto.
  useEffect(() => {
    if (!isOpen) return

    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = ''
    }
  }, [isOpen])

  // Búsqueda global en Supabase.
  useEffect(() => {
    if (!isOpen) return

    const term = search.trim()

    if (term.length < 2) {
      setDrivers([])
      setNews([])
      setChampionships([])
      setSearched(false)
      setError('')
      setLoading(false)
      return
    }

    let active = true

    const timeout = setTimeout(async () => {
      setLoading(true)
      setError('')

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
            .ilike('name', pattern)
            .limit(20),

          supabase
            .from('drivers')
            .select('id, name, psn_id, country, photo_path')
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

        const matchedTeams = teamMatches || []
        let teamDrivers = []

        if (matchedTeams.length > 0) {
          const teamIds = matchedTeams.map(team => team.id)

          const { data: entries, error: entriesError } = await supabase
            .from('season_entries')
            .select('driver_id')
            .in('team_id', teamIds)

          if (entriesError) throw entriesError

          const driverIds = [
            ...new Set(
              (entries || [])
                .map(entry => entry.driver_id)
                .filter(Boolean)
            )
          ]

          if (driverIds.length > 0) {
            const { data, error: driversError } = await supabase
              .from('drivers')
              .select('id, name, psn_id, country, photo_path')
              .in('id', driverIds)
              .limit(20)

            if (driversError) throw driversError

            teamDrivers = data || []
          }
        }

        const allDrivers = [
          ...(nameMatches || []),
          ...(psnMatches || []),
          ...teamDrivers
        ]

        const uniqueDrivers = Array.from(
          new Map(
            allDrivers.map(driver => [driver.id, driver])
          ).values()
        ).slice(0, 20)

        const matchingChampionships = seasons.filter(season =>
          season.name.toLowerCase().includes(term.toLowerCase()) ||
          `temporada ${season.number}`.includes(term.toLowerCase()) ||
          String(season.number) === term
        )

        if (!active) return

        setDrivers(uniqueDrivers)
        setNews(newsMatches || [])
        setChampionships(matchingChampionships)
        setSearched(true)

      } catch (err) {
        console.error('Error en búsqueda global:', err)

        if (active) {
          setError(
            'No se pudieron cargar los resultados. Inténtalo nuevamente.'
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }, 350)

    return () => {
      active = false
      clearTimeout(timeout)
    }
  }, [search, isOpen])

  function handleClose() {
    setSearch('')
    setDrivers([])
    setNews([])
    setChampionships([])
    setSearched(false)
    setError('')
    setLoading(false)
    onClose()
  }

  const hasResults =
    drivers.length > 0 ||
    news.length > 0 ||
    championships.length > 0

  if (!isOpen) return null

  return (
    <div
      className="global-search-overlay"
      onMouseDown={event => {
        if (event.target === event.currentTarget) {
          handleClose()
        }
      }}
    >
      <div
        className="global-search-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Buscador de ORU Racing Team"
      >
        <div className="global-search-modal-header">
          <div className="global-search-heading">
            <span className="section-kicker">
              ORU RACING TEAM · BUSCADOR
            </span>

            <h2>
              BUSCAR EN <span>ORU.</span>
            </h2>

            <p>
              Encuentra pilotos, campeonatos y noticias de nuestra comunidad.
            </p>
          </div>

          <button
            type="button"
            className="global-search-close"
            onClick={handleClose}
            aria-label="Cerrar buscador"
          >
            <X size={22} />
          </button>
        </div>

        <div className="global-search-input">
          <SearchIcon size={22} />

          <input
            ref={inputRef}
            type="search"
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Buscar pilotos, campeonatos o noticias..."
            aria-label="Buscar en ORU Racing Team"
          />

          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Limpiar búsqueda"
            >
              ×
            </button>
          )}
        </div>

        <p className="global-search-hint">
          Escribe al menos dos caracteres para comenzar la búsqueda.
        </p>

        <div className="global-search-content">

          {loading && (
            <div className="global-search-message">
              Buscando en ORU Racing Team...
            </div>
          )}

          {error && (
            <div className="global-search-message global-search-error">
              {error}
            </div>
          )}

          {!loading && !error && searched && !hasResults && (
            <div className="global-search-message">
              No encontramos resultados para «{search}».
            </div>
          )}

          {!loading && !error && searched && hasResults && (
            <div className="global-search-results">

              {drivers.length > 0 && (
                <section className="global-search-section">
                  <div className="global-search-section-heading">
                    <UserRound size={20} />
                    <h3>PILOTOS</h3>
                    <span>{drivers.length}</span>
                  </div>

                  <div className="global-search-list">
                    {drivers.map(driver => (
                      <Link
                        to={`/pilotos/${driver.id}`}
                        className="global-search-driver"
                        key={driver.id}
                        onClick={handleClose}
                      >
                        <div className="global-search-driver-photo">
                          {driver.photo_path ? (
                            <img
                              src={getPhotoUrl(driver.photo_path)}
                              alt={driver.name}
                            />
                          ) : (
                            <UserRound size={24} />
                          )}
                        </div>

                        <div className="global-search-driver-info">
                          <strong>{driver.name}</strong>

                          <span>
                            {getCountryFlag(driver.country)}
                            {' '}
                            {driver.psn_id || 'PSN ID no registrado'}
                            {' · '}
                            {driver.country || 'País no registrado'}
                          </span>
                        </div>

                        <ArrowUpRight size={19} />
                      </Link>
                    ))}
                  </div>
                </section>
              )}

              {championships.length > 0 && (
                <section className="global-search-section">
                  <div className="global-search-section-heading">
                    <Trophy size={20} />
                    <h3>CAMPEONATOS</h3>
                    <span>{championships.length}</span>
                  </div>

                  <div className="global-search-list">
                    {championships.map(season => (
                      <Link
                        to={
                          season.number === 9
                            ? '/temporadas/9'
                            : '/campeonatos'
                        }
                        className="global-search-simple-result"
                        key={season.number}
                        onClick={handleClose}
                      >
                        <div>
                          <strong>{season.name}</strong>
                          <span>
                            TEMPORADA {season.number} · {season.status}
                          </span>
                        </div>

                        <ArrowUpRight size={19} />
                      </Link>
                    ))}
                  </div>
                </section>
              )}

              {news.length > 0 && (
                <section className="global-search-section">
                  <div className="global-search-section-heading">
                    <Newspaper size={20} />
                    <h3>NOTICIAS</h3>
                    <span>{news.length}</span>
                  </div>

                  <div className="global-search-list">
                    {news.map(item => (
                      <a
                        href={item.article_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="global-search-simple-result"
                        key={item.id}
                        onClick={handleClose}
                      >
                        <div>
                          <strong>{item.title}</strong>
                          <span>
                            {item.category || 'GRAN TURISMO 7'}
                            {item.summary ? ` · ${item.summary}` : ''}
                          </span>
                        </div>

                        <ArrowUpRight size={19} />
                      </a>
                    ))}
                  </div>
                </section>
              )}

            </div>
          )}

        </div>
      </div>
    </div>
  )
}

export default Search
