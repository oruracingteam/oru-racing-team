
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import {
  ShieldCheck,
  RefreshCw,
  AlertCircle,
  Plus,
  Save,
  Trash2,
  ImagePlus,
  X,
  Newspaper,
  Edit3
} from 'lucide-react'
import './AdminNews.css'

const EMPTY_FORM = {
  title: '',
  summary: '',
  content: '',
  category: 'Comunidad',
  image_url: ''
}

function AdminNews() {
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const [news, setNews] = useState([])
  const [form, setForm] = useState(EMPTY_FORM)
  const [editingId, setEditingId] = useState(null)
  const [selectedImage, setSelectedImage] = useState(null)
  const [imagePreview, setImagePreview] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function loadNews() {
    setLoading(true)
    setError('')

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser()

      if (authError || !authData.user) {
        setIsAdmin(false)
        setError('Debes iniciar sesión para acceder.')
        return
      }

      const { data: adminAccess, error: adminError } =
        await supabase.rpc('is_oru_admin')

      if (adminError || adminAccess !== true) {
        setIsAdmin(false)
        setError('No tienes permisos para acceder a esta sección.')
        return
      }

      setIsAdmin(true)

      const { data, error: newsError } = await supabase
        .from('gt7_news')
        .select('*')
        .eq('source', 'comunidad_oru')
        .order('published_at', { ascending: false })

      if (newsError) throw newsError

      setNews(data || [])
    } catch (err) {
      console.error('Error cargando noticias:', err)
      setError(err.message || 'No se pudieron cargar las noticias.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadNews()
  }, [])

  function updateField(field, value) {
    setForm(current => ({
      ...current,
      [field]: value
    }))
  }

  function handleImageChange(event) {
    const file = event.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setError('Selecciona un archivo de imagen válido.')
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('La imagen no puede superar los 5 MB.')
      return
    }

    setSelectedImage(file)
    setImagePreview(URL.createObjectURL(file))
    setError('')
  }

  function resetForm() {
    setForm(EMPTY_FORM)
    setEditingId(null)
    setSelectedImage(null)
    setImagePreview('')
    setError('')
    setSuccess('')
  }

  function editNews(item) {
    setEditingId(item.id)
    setForm({
      title: item.title || '',
      summary: item.summary || '',
      content: item.content || '',
      category: item.category || 'Comunidad',
      image_url: item.image_url || ''
    })

    setSelectedImage(null)
    setImagePreview(item.image_url || '')
    setError('')
    setSuccess('')

    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function uploadImage() {
    if (!selectedImage) return form.image_url

    const extension = selectedImage.name.split('.').pop() || 'webp'
    const filePath = `news/${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`

    const { error: uploadError } = await supabase.storage
      .from('oru-assets')
      .upload(filePath, selectedImage, {
        cacheControl: '3600',
        upsert: false
      })

    if (uploadError) throw uploadError

    const { data } = supabase.storage
      .from('oru-assets')
      .getPublicUrl(filePath)

    return data.publicUrl
  }

  async function handleSave(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setSuccess('')

    try {
      if (!form.title.trim() || !form.summary.trim() || !form.content.trim()) {
        throw new Error('Completa el título, resumen y contenido.')
      }

      const imageUrl = await uploadImage()

      const payload = {
        title: form.title.trim(),
        summary: form.summary.trim(),
        content: form.content.trim(),
        image_url: imageUrl || null,
        category: form.category,
        source: 'comunidad_oru',
        published_at: editingId
          ? news.find(item => item.id === editingId)?.published_at || new Date().toISOString()
          : new Date().toISOString()
      }

      if (editingId) {
        const { error: updateError } = await supabase
          .from('gt7_news')
          .update(payload)
          .eq('id', editingId)
          .eq('source', 'comunidad_oru')

        if (updateError) throw updateError

        setSuccess('Noticia actualizada correctamente.')
      } else {
        const uniqueUrl = `https://www.oruracingteam.com/noticias/comunidad-${Date.now()}`

        const { error: insertError } = await supabase
          .from('gt7_news')
          .insert({
            ...payload,
            article_url: uniqueUrl
          })

        if (insertError) throw insertError

        setSuccess('¡Noticia publicada correctamente!')
      }

      resetForm()
await loadNews()
setSuccess(
  editingId
    ? 'Noticia actualizada correctamente.'
    : '¡Noticia publicada correctamente!'
)
    } catch (err) {
      console.error('Error guardando noticia:', err)
      setError(err.message || 'No se pudo guardar la noticia.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(item) {
    const confirmed = window.confirm(
      `¿Seguro que deseas eliminar la noticia "${item.title}"?`
    )

    if (!confirmed) return

    setError('')
    setSuccess('')

    try {
      const { error: deleteError } = await supabase
        .from('gt7_news')
        .delete()
        .eq('id', item.id)
        .eq('source', 'comunidad_oru')

      if (deleteError) throw deleteError

      if (editingId === item.id) resetForm()

      setSuccess('Noticia eliminada correctamente.')
      await loadNews()
    } catch (err) {
      setError(err.message || 'No se pudo eliminar la noticia.')
    }
  }

  if (loading) {
    return (
      <section className="admin-news-page">
        <p>Cargando administración de noticias...</p>
      </section>
    )
  }

  if (!isAdmin) {
    return (
      <section className="admin-news-page">
        <div className="admin-news-access-error">
          <ShieldCheck size={38} />
          <h2>ACCESO RESTRINGIDO</h2>
          <p>{error}</p>
        </div>
      </section>
    )
  }

  return (
    <section className="admin-news-page">

      <header className="admin-news-header">
        <div>
          <span className="section-kicker">
            ORU RACING TEAM · ADMINISTRACIÓN
          </span>
          <h1>GESTIÓN DE NOTICIAS.</h1>
          <p>Crea y administra las publicaciones oficiales de nuestra comunidad.</p>
        </div>

        <button
          type="button"
          className="admin-news-refresh"
          onClick={loadNews}
          disabled={loading}
        >
          <RefreshCw size={16} />
          ACTUALIZAR
        </button>
      </header>

      {error && (
        <div className="admin-news-message error">
          <AlertCircle size={17} />
          {error}
        </div>
      )}

      {success && (
        <div className="admin-news-message success">
          {success}
        </div>
      )}

      <div className="admin-news-summary">
        <Newspaper size={23} />
        <div>
          <strong>{news.length}</strong>
          <span>NOTICIAS DE LA COMUNIDAD</span>
        </div>
      </div>

      <form className="admin-news-editor" onSubmit={handleSave}>

        <div className="admin-news-section-heading">
          <div>
            <span>EDITOR DE CONTENIDO</span>
            <h2>{editingId ? 'EDITAR NOTICIA' : 'NUEVA PUBLICACIÓN'}</h2>
          </div>

          {editingId && (
            <button
              type="button"
              className="admin-news-cancel"
              onClick={resetForm}
            >
              <X size={16} />
              CANCELAR EDICIÓN
            </button>
          )}
        </div>

        <div className="admin-news-fields">

          <label className="admin-news-full">
            TÍTULO DE LA NOTICIA
            <input
              type="text"
              value={form.title}
              onChange={event => updateField('title', event.target.value)}
              placeholder="Escribe el título de la publicación..."
              required
            />
          </label>

          <label className="admin-news-full">
            RESUMEN
            <textarea
              rows="3"
              value={form.summary}
              onChange={event => updateField('summary', event.target.value)}
              placeholder="Breve descripción que aparecerá en las tarjetas..."
              required
            />
          </label>

          <label>
            CATEGORÍA
            <select
              value={form.category}
              onChange={event => updateField('category', event.target.value)}
            >
              <option value="Comunidad">Comunidad</option>
              <option value="Campeonatos">Campeonatos</option>
              <option value="Anuncios">Anuncios</option>
              <option value="Eventos">Eventos</option>
              <option value="ORU Racing Team">ORU Racing Team</option>
            </select>
          </label>

          <div className="admin-news-image-field">
            <label>IMAGEN DE PORTADA</label>

            <label className="admin-news-upload">
              <ImagePlus size={20} />
              <span>{selectedImage ? 'CAMBIAR IMAGEN' : 'SELECCIONAR IMAGEN'}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                hidden
              />
            </label>

            {imagePreview && (
              <div className="admin-news-image-preview">
                <img src={imagePreview} alt="Vista previa de portada" />
              </div>
            )}
          </div>

          <label className="admin-news-full">
            CONTENIDO COMPLETO
            <textarea
              rows="16"
              value={form.content}
              onChange={event => updateField('content', event.target.value)}
              placeholder={'Escribe aquí el contenido completo de la noticia...\n\nPuedes separar los párrafos dejando una línea en blanco.'}
              required
            />
            <small>
              Puedes organizar el texto con párrafos y saltos de línea. Se conservarán al mostrar la noticia.
            </small>
          </label>

        </div>

        <div className="admin-news-form-actions">
          <button
            type="button"
            className="admin-news-cancel"
            onClick={resetForm}
          >
            LIMPIAR
          </button>

          <button
            type="submit"
            className="admin-news-save"
            disabled={saving}
          >
            <Save size={17} />
            {saving
              ? 'GUARDANDO...'
              : editingId
                ? 'GUARDAR CAMBIOS'
                : 'PUBLICAR NOTICIA'}
          </button>
        </div>

      </form>

      <section className="admin-news-list">

        <div className="admin-news-section-heading">
          <div>
            <span>ARCHIVO DE PUBLICACIONES</span>
            <h2>NOTICIAS DE ORU</h2>
          </div>
          <span>{news.length} REGISTROS</span>
        </div>

        {news.length === 0 ? (
          <div className="admin-news-empty">
            Todavía no hay noticias de la comunidad.
          </div>
        ) : (
          <div className="admin-news-table-wrapper">
            <table className="admin-news-table">
              <thead>
                <tr>
                  <th>PUBLICACIÓN</th>
                  <th>CATEGORÍA</th>
                  <th>FECHA</th>
                  <th>ACCIONES</th>
                </tr>
              </thead>

              <tbody>
                {news.map(item => (
                  <tr key={item.id}>
                    <td className="admin-news-table-title">
                      <strong>{item.title}</strong>
                    </td>

                    <td>{item.category || 'Comunidad'}</td>

                    <td>
                      {item.published_at
                        ? new Date(item.published_at).toLocaleDateString('es-HN')
                        : '—'}
                    </td>

                    <td className="admin-news-actions">
                      <button
                        type="button"
                        onClick={() => editNews(item)}
                        title="Editar noticia"
                      >
                        <Edit3 size={16} />
                        EDITAR
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        title="Eliminar noticia"
                      >
                        <Trash2 size={16} />
                        ELIMINAR
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

      </section>
    </section>
  )
}

export default AdminNews
