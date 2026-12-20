import { useEffect, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { supabase } from '../lib/supabase'
import '../App.css'
import './News.css'
import { Link } from 'react-router-dom'

const NEWS_PER_PAGE = 9

function getBulletinSummary(content = '') {
  const cleanContent = String(content).replace(/\s+/g, ' ').trim()
  if (!cleanContent) return 'Comunicado oficial de los comisarios deportivos.'
  return cleanContent.length > 180
    ? `${cleanContent.slice(0, 177).trim()}...`
    : cleanContent
}

function News() {
  const [news, setNews] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [activeCategory, setActiveCategory] = useState('Todas')
  const [currentPage, setCurrentPage] = useState(1)
  const [activeSource, setActiveSource] = useState('todas')

  useEffect(() => {
    let active = true

    async function loadNews() {
      setLoading(true)
      setError('')

      const [newsResult, bulletinsResult] = await Promise.all([
        supabase
          .from('gt7_news')
          .select('id, title, summary, article_url, image_url, category, published_at, source')
          .order('published_at', { ascending: false }),
        supabase
          .from('steward_bulletins')
          .select('id, bulletin_number, title, championship, season, round_name, content, image_url, published_at, created_at')
          .eq('status', 'published')
          .order('published_at', { ascending: false })
      ])

      if (!active) return

      if (newsResult.error) {
        console.error('Error cargando noticias:', newsResult.error)
        setError('No se pudieron cargar las noticias. Inténtalo nuevamente.')
        setNews([])
        setLoading(false)
        return
      }

      if (bulletinsResult.error) {
        // Las noticias existentes siguen disponibles aunque falle la consulta de boletines.
        console.error('Error cargando resoluciones publicadas:', bulletinsResult.error)
      }

      const regularNews = newsResult.data || []
      const publishedBulletins = (bulletinsResult.data || []).map(bulletin => ({
        id: `resolucion-${bulletin.id}`,
        title: bulletin.title || `Boletín oficial N.º ${bulletin.bulletin_number}`,
        summary: getBulletinSummary(bulletin.content),
        content: bulletin.content || '',
        article_url: null,
        image_url: bulletin.image_url || null,
        category: 'RESOLUCIONES',
        source: 'resoluciones',
        published_at: bulletin.published_at || bulletin.created_at,
        bulletin_number: bulletin.bulletin_number,
        championship: bulletin.championship,
        season: bulletin.season,
        round_name: bulletin.round_name
      }))

      setNews([...regularNews, ...publishedBulletins].sort(
        (a, b) => new Date(b.published_at || 0) - new Date(a.published_at || 0)
      ))
      setLoading(false)
    }

    loadNews()

    return () => {
      active = false
    }
  }, [])

  const categories = useMemo(() => {
    const available = news
      .map(item => item.category)
      .filter(Boolean)

    return ['Todas', ...new Set(available)]
  }, [news])

  const filteredNews = useMemo(() => {
    return news.filter(item => {
      const matchesSource =
        activeSource === 'todas' ||
        item.source === activeSource

      const matchesCategory =
        activeCategory === 'Todas' ||
        item.category === activeCategory

      const searchText = search.toLowerCase()

      const matchesSearch =
        item.title?.toLowerCase().includes(searchText) ||
        item.summary?.toLowerCase().includes(searchText)

      return matchesSource && matchesCategory && matchesSearch
    })
  }, [news, activeSource, activeCategory, search])

  const totalPages = Math.ceil(filteredNews.length / NEWS_PER_PAGE)

  const visibleNews = filteredNews.slice(
    (currentPage - 1) * NEWS_PER_PAGE,
    currentPage * NEWS_PER_PAGE
  )

  function changeCategory(category) {
    setActiveCategory(category)
    setCurrentPage(1)
  }

  function changeSearch(value) {
    setSearch(value)
    setCurrentPage(1)
  }

  function changeSource(source) {
    setActiveSource(source)
    setActiveCategory('Todas')
    setCurrentPage(1)
  }

  function formatDate(date) {
    if (!date) return 'Fecha no disponible'

    return new Date(date).toLocaleDateString('es-HN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    })
  }

  return (
    <div className="news-page">
      <main className="news-main">
        <section className="news-hero">
          <div className="news-hero-content">
            <span className="section-kicker">
              ACTUALIDAD · GRAN TURISMO 7
            </span>

            <h1>
              NOTICIAS<br />
              <span>GRAN TURISMO.</span>
            </h1>

            <p>
              Mantente al día con las últimas novedades,
              actualizaciones y anuncios oficiales de Gran Turismo 7.
            </p>

            <div className="news-hero-count">
              <strong>{news.length}</strong>
              <span>PUBLICACIONES DISPONIBLES</span>
            </div>
          </div>
        </section>

        <section className="content-section news-archive">
          <div className="section-heading">
            <div>
              <span className="section-kicker">ARCHIVO DE ACTUALIDAD</span>
              <h2>Últimas <span>noticias.</span></h2>
              <p>Explora las noticias, publicaciones de ORU y resoluciones oficiales.</p>
            </div>
          </div>

          <div className="news-source-filters">
            <button
              className={activeSource === 'todas' ? 'active' : ''}
              onClick={() => changeSource('todas')}
            >
              TODAS
            </button>

            <button
              className={activeSource === 'gran_turismo' ? 'active' : ''}
              onClick={() => changeSource('gran_turismo')}
            >
              GRAN TURISMO 7
            </button>

            <button
              className={activeSource === 'comunidad_oru' ? 'active' : ''}
              onClick={() => changeSource('comunidad_oru')}
            >
              COMUNIDAD ORU
            </button>

            <button
              className={activeSource === 'resoluciones' ? 'active' : ''}
              onClick={() => changeSource('resoluciones')}
            >
              RESOLUCIONES
            </button>
          </div>

          <div className="news-tools" id="news-search">
            <div className="news-search-box">
              <Search size={19} />
              <input
                type="text"
                value={search}
                onChange={event => changeSearch(event.target.value)}
                placeholder="Buscar noticias..."
              />
            </div>

            <div className="news-filters">
              {categories.map(category => (
                <button
                  key={category}
                  className={activeCategory === category ? 'active' : ''}
                  onClick={() => changeCategory(category)}
                >
                  {category}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="news-message">
              Cargando noticias...
            </div>
          ) : error ? (
            <div className="news-message news-error">
              {error}
            </div>
          ) : visibleNews.length > 0 ? (
            <>
              <div className="news-archive-grid">
                {visibleNews.map(item => {
                  const isResolution = item.source === 'resoluciones'
                  const isCommunity = item.source === 'comunidad_oru'
                  const internalPath = isResolution
                    ? `/noticias/${item.id}`
                    : `/noticias/${item.id}`

                  return (
                    <article
                      className="news-archive-card"
                      key={`${item.source}-${item.id}`}
                      style={isResolution ? { position: 'relative' } : undefined}
                    >
                      {isResolution && (
                        <span
                          className="news-resolution-tag"
                          style={{
                            position: 'absolute',
                            top: 14,
                            right: 14,
                            zIndex: 3,
                            pointerEvents: 'none'
                          }}
                        >
                          RESOLUCIONES
                        </span>
                      )}

                      {isResolution || isCommunity ? (
                        <Link
                          to={internalPath}
                          className={`news-archive-image ${isResolution ? 'news-resolution-image' : ''}`}
                        >
                          {item.image_url ? (
                            <img
                              src={item.image_url}
                              alt={item.title}
                              loading="lazy"
                            />
                          ) : (
                            <div className="news-no-image">
                              {isResolution ? 'RESOLUCIONES' : 'COMUNIDAD ORU'}
                            </div>
                          )}
                          <span>{isResolution ? 'RESOLUCIONES' : 'COMUNIDAD ORU'}</span>
                        </Link>
                      ) : (
                        <a
                          href={item.article_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="news-archive-image"
                        >
                          {item.image_url ? (
                            <img
                              src={item.image_url}
                              alt={item.title}
                              loading="lazy"
                            />
                          ) : (
                            <div className="news-no-image">GRAN TURISMO 7</div>
                          )}
                          <span>GRAN TURISMO 7</span>
                        </a>
                      )}

                      <div className="news-archive-content">
                        <div className="news-archive-meta">
                          {!isResolution && (
                            <span>{item.category || 'GRAN TURISMO'}</span>
                          )}
                          <span>{formatDate(item.published_at)}</span>
                        </div>

                        <h3>
                          {isResolution || isCommunity ? (
                            <Link to={internalPath}>{item.title}</Link>
                          ) : (
                            <a
                              href={item.article_url}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {item.title}
                            </a>
                          )}
                        </h3>

                        <p>{item.summary || 'Consulta la noticia completa.'}</p>

                        {isResolution || isCommunity ? (
                          <Link to={internalPath} className="news-read-more">
                            {isResolution ? 'LEER RESOLUCIÓN' : 'LEER NOTICIA'} <span>↗</span>
                          </Link>
                        ) : (
                          <a
                            href={item.article_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="news-read-more"
                          >
                            LEER NOTICIA <span>↗</span>
                          </a>
                        )}
                      </div>
                    </article>
                  )
                })}
              </div>

              <div className="news-results-info">
                Mostrando {visibleNews.length} de {filteredNews.length} publicaciones
              </div>

              {totalPages > 1 && (
                <div className="news-pagination">
                  <button
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage(page => page - 1)}
                  >
                    Anterior
                  </button>

                  <span>
                    Página {currentPage} de {totalPages}
                  </span>

                  <button
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage(page => page + 1)}
                  >
                    Siguiente
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="news-message">
              No encontramos publicaciones con esos criterios.
            </div>
          )}
        </section>
      </main>
    </div>
  )
}

export default News
