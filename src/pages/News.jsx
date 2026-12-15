
import { useEffect, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { supabase } from '../lib/supabase'
import '../App.css'
import './News.css'

const NEWS_PER_PAGE = 9

function News() {
  const [news, setNews] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [activeCategory, setActiveCategory] = useState('Todas')
  const [currentPage, setCurrentPage] = useState(1)

  useEffect(() => {
    let active = true

    async function loadNews() {
      setLoading(true)
      setError('')

      const { data, error } = await supabase
        .from('gt7_news')
        .select('id, title, summary, article_url, image_url, category, published_at')
        .order('published_at', { ascending: false })

      if (!active) return

      if (error) {
        console.error('Error cargando noticias:', error)
        setError('No se pudieron cargar las noticias. Inténtalo nuevamente.')
      } else {
        setNews(data || [])
      }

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
      const matchesCategory =
        activeCategory === 'Todas' ||
        item.category === activeCategory

      const searchText = search.toLowerCase()

      const matchesSearch =
        item.title?.toLowerCase().includes(searchText) ||
        item.summary?.toLowerCase().includes(searchText)

      return matchesCategory && matchesSearch
    })
  }, [news, activeCategory, search])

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
              <span>NOTICIAS DISPONIBLES</span>
            </div>
          </div>
        </section>

        <section className="content-section news-archive">

          <div className="section-heading">
            <div>
              <span className="section-kicker">ARCHIVO DE ACTUALIDAD</span>
              <h2>Últimas <span>noticias.</span></h2>
              <p>Explora todas las noticias oficiales disponibles.</p>
            </div>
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
              Cargando noticias de Gran Turismo...
            </div>
          ) : error ? (
            <div className="news-message news-error">
              {error}
            </div>
          ) : visibleNews.length > 0 ? (
            <>
              <div className="news-archive-grid">
                {visibleNews.map(item => (
                  <article className="news-archive-card" key={item.id}>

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
                        <div className="news-no-image">
                          GRAN TURISMO 7
                        </div>
                      )}

                      <span>GRAN TURISMO 7</span>
                    </a>

                    <div className="news-archive-content">

                      <div className="news-archive-meta">
                        <span>{item.category || 'GRAN TURISMO'}</span>
                        <span>{formatDate(item.published_at)}</span>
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

                      <a
                        href={item.article_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="news-read-more"
                      >
                        LEER NOTICIA <span>↗</span>
                      </a>

                    </div>
                  </article>
                ))}
              </div>

              <div className="news-results-info">
                Mostrando {visibleNews.length} de {filteredNews.length} noticias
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
              No encontramos noticias con esos criterios.
            </div>
          )}

        </section>
      </main>

      

    </div>
  )
}

export default News
