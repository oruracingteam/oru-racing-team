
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
    async function loadArticle() {
      setLoading(true)
      setError('')

      const { data, error } = await supabase
        .from('gt7_news')
        .select('*')
        .eq('id', id)
        .eq('source', 'comunidad_oru')
        .single()

      if (error) {
        console.error('Error cargando noticia:', error)
        setError('No se pudo cargar esta noticia.')
      } else {
        setNews(data)
      }

      setLoading(false)
    }

    loadArticle()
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
    return <div className="news-detail-message">Cargando noticia...</div>
  }

  if (error || !news) {
    return (
      <div className="news-detail-message">
        {error || 'Noticia no encontrada.'}
        <Link to="/noticias">Volver a noticias</Link>
      </div>
    )
  }

  return (
    <main className="news-detail-page">
      <Link to="/noticias" className="news-detail-back">
        ← VOLVER A NOTICIAS
      </Link>

      <article className="news-detail-article">
        {news.image_url && (
          <div className="news-detail-cover">
            <img src={news.image_url} alt={news.title} />
          </div>
        )}

        <div className="news-detail-content">
          <div className="news-detail-meta">
            <span>{news.category || 'COMUNIDAD ORU'}</span>
            <span>{formatDate(news.published_at)}</span>
          </div>

          <h1>{news.title}</h1>

          {news.summary && (
            <p className="news-detail-summary">{news.summary}</p>
          )}

          <div className="news-detail-body">
            {news.content}
          </div>
        </div>
      </article>
    </main>
  )
}

export default NewsDetail
