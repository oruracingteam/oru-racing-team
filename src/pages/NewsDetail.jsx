import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import '../App.css'
import './NewsDetail.css'

function NewsDetail() {
  const { id } = useParams()

  const [news, setNews] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function loadArticle() {
      setLoading(true)
      setError('')
      setNews(null)

      const isResolution = String(id).startsWith('resolucion-')

      try {
        let data
        let queryError

        if (isResolution) {
          const bulletinId = String(id).slice('resolucion-'.length)

          const result = await supabase
            .from('steward_bulletins')
            .select('id, bulletin_number, title, championship, season, round_name, content, published_at, created_at, status')
            .eq('id', bulletinId)
            .eq('status', 'published')
            .single()

          data = result.data
          queryError = result.error

          if (data) {
            data = {
              ...data,
              category: 'RESOLUCIONES',
              source: 'resoluciones',
              published_at: data.published_at || data.created_at,
              summary: [
                data.championship,
                data.season,
                data.round_name
              ].filter(Boolean).join(' · ')
            }
          }
        } else {
          const result = await supabase
            .from('gt7_news')
            .select('*')
            .eq('id', id)
            .eq('source', 'comunidad_oru')
            .single()

          data = result.data
          queryError = result.error
        }

        if (!active) return

        if (queryError) throw queryError
        setNews(data)
      } catch (err) {
        console.error('Error cargando publicación:', err)
        if (active) setError('No se pudo cargar esta publicación.')
      } finally {
        if (active) setLoading(false)
      }
    }

    loadArticle()

    return () => {
      active = false
    }
  }, [id])

  function formatDate(date) {
    if (!date) return ''

    return new Date(date).toLocaleDateString('es-HN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    })
  }

  if (loading) {
    return <div className="news-detail-message">Cargando publicación...</div>
  }

  if (error || !news) {
    return (
      <div className="news-detail-message">
        {error || 'Publicación no encontrada.'}
        <Link to="/noticias">Volver a noticias</Link>
      </div>
    )
  }

  const isResolution = news.source === 'resoluciones'

  return (
    <main className="news-detail-page">
      <Link to="/noticias" className="news-detail-back">
        ← VOLVER A NOTICIAS
      </Link>

      <article className={`news-detail-article ${isResolution ? 'news-detail-resolution' : ''}`}>
        {news.image_url && (
          <div className="news-detail-cover">
            <img src={news.image_url} alt={news.title} />
          </div>
        )}

        <div className="news-detail-content">
          <div className="news-detail-meta">
            <span className={isResolution ? 'news-resolution-tag' : ''}>
              {isResolution ? 'RESOLUCIONES' : news.category || 'COMUNIDAD ORU'}
            </span>
            <span>{formatDate(news.published_at)}</span>
          </div>

          <h1>{news.title}</h1>

          {isResolution && (
            <div className="news-detail-bulletin-reference">
              <strong>
                BOLETÍN OFICIAL N.º {String(news.bulletin_number || news.id).padStart(3, '0')}
              </strong>
              <span>
                {[news.championship, news.season, news.round_name]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </div>
          )}

          {news.summary && (
            <p className="news-detail-summary">{news.summary}</p>
          )}

          <div
            className="news-detail-body"
            style={{ whiteSpace: 'pre-wrap' }}
          >
            {news.content}
          </div>
        </div>
      </article>
    </main>
  )
}

export default NewsDetail
