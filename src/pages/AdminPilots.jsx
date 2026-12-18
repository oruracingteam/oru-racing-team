
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import {
  ShieldCheck,
  Search,
  RefreshCw,
  Edit3,
  X,
  Save,
  AlertCircle,
  UserRound,
  UserPlus
} from 'lucide-react'
import './AdminPilots.css'


async function compressPilotPhoto(file) {
  if (!file || !file.type.startsWith('image/')) {
    throw new Error('Selecciona un archivo de imagen válido.')
  }

  const image = await new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => { URL.revokeObjectURL(url); resolve(img) }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('No se pudo leer la imagen.')) }
    img.src = url
  })

  const canvas = document.createElement('canvas')
  const scale = Math.min(1, 800 / Math.max(image.width, image.height))
  canvas.width = Math.max(1, Math.round(image.width * scale))
  canvas.height = Math.max(1, Math.round(image.height * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new Error('No se pudo procesar la imagen.')
  context.drawImage(image, 0, 0, canvas.width, canvas.height)

  const toBlob = quality => new Promise(resolve =>
    canvas.toBlob(resolve, 'image/webp', quality)
  )

  let blob = null
  for (const quality of [0.78, 0.68, 0.58, 0.48, 0.38]) {
    blob = await toBlob(quality)
    if (blob && blob.size <= 200 * 1024) break
  }

  if (!blob) throw new Error('No se pudo comprimir la imagen.')
  if (blob.size > 200 * 1024) {
    throw new Error('La imagen sigue siendo demasiado pesada. Selecciona una imagen más pequeña.')
  }
  return blob
}

function AdminPilots() {
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const [pilots, setPilots] = useState([])
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [selectedPilot, setSelectedPilot] = useState(null)
  const [saving, setSaving] = useState(false)
  const [creatingPilot, setCreatingPilot] = useState(false)
  const [newPilotForm, setNewPilotForm] = useState({
    name: '',
    country: '',
    psn_id: '',
    gt7_id: ''
  })
  const [newPilotPhoto, setNewPilotPhoto] = useState(null)
  const [newPilotPhotoPreview, setNewPilotPhotoPreview] = useState('')
  const [changeLogs, setChangeLogs] = useState([])
const [loadingLogs, setLoadingLogs] = useState(false)
const [logsError, setLogsError] = useState('')

  const [form, setForm] = useState({
    name: '',
    country: '',
    psn_id: '',
    gt7_id: ''
  })

  function getPhotoUrl(path) {
    if (!path) return null

    return path.startsWith('http')
      ? path
      : supabase.storage
          .from('oru-assets')
          .getPublicUrl(path).data.publicUrl
  }

  async function loadPilots() {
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

      const { data, error: pilotsError } = await supabase
        .from('drivers')
        .select('id, name, country, photo_path, is_active, psn_id, gt7_id')
        .order('name', { ascending: true })

      if (pilotsError) throw pilotsError

      setPilots(data || [])
    } catch (err) {
      console.error('Error cargando pilotos:', err)
      setError('No se pudieron cargar los pilotos.')
    } finally {
      setLoading(false)
    }
  }

  async function loadDriverChangeLogs(driverId) {
  setLoadingLogs(true)
  setLogsError('')
  setChangeLogs([])

  try {
    // 1. Obtener el historial del piloto
    const { data: logs, error: logsError } = await supabase
      .from('driver_profile_change_logs')
      .select(`
        id,
        admin_user_id,
        field_name,
        old_value,
        new_value,
        created_at
      `)
      .eq('driver_id', driverId)
      .order('created_at', { ascending: false })

    if (logsError) throw logsError

    // 2. Obtener los UUID de los administradores
    const adminIds = [
      ...new Set(
        (logs || [])
          .map(log => log.admin_user_id)
          .filter(Boolean)
      )
    ]

    // 3. Buscar sus nombres en profiles
    let profiles = []

    if (adminIds.length > 0) {
      const { data: profileData, error: profileError } =
  await supabase.rpc('get_driver_log_admin_names', {
    p_admin_ids: adminIds
  })

if (profileError) throw profileError

profiles = profileData || []
    }

    // 4. Unir cada registro con el nombre del administrador
    const enrichedLogs = (logs || []).map(log => {
      const profile = profiles.find(
        item => item.id === log.admin_user_id
      )

      return {
        ...log,
        admin_name: profile?.discord_name || 'No identificado'
      }
    })

    setChangeLogs(enrichedLogs)

  } catch (err) {
    console.error('Error cargando historial:', err)
    setLogsError('No se pudo cargar el historial de cambios.')
  } finally {
    setLoadingLogs(false)
  }
}
  useEffect(() => {
    loadPilots()
  }, [])

  const filteredPilots = useMemo(() => {
    const term = search.trim().toLowerCase()

    if (!term) return pilots

    return pilots.filter(pilot =>
      [
        pilot.name,
        pilot.country,
        pilot.psn_id,
        pilot.gt7_id
      ].some(value =>
        (value || '').toLowerCase().includes(term)
      )
    )
  }, [pilots, search])

  function openEditor(pilot) {
  setSelectedPilot(pilot)
  setSuccess('')
  setError('')

  setForm({
    name: pilot.name || '',
    country: pilot.country || '',
    psn_id: pilot.psn_id || '',
    gt7_id: pilot.gt7_id || ''
  })

  loadDriverChangeLogs(pilot.id)
}

  function closeEditor() {
    if (saving) return
    setSelectedPilot(null)
  }

  async function handleSave() {
    if (!selectedPilot) return

    if (!form.name.trim()) {
      setError('El nombre del piloto es obligatorio.')
      return
    }

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser()

      if (authError || !authData.user) {
        throw new Error('Tu sesión no está disponible.')
      }

      const { data: adminAccess, error: adminError } =
        await supabase.rpc('is_oru_admin')

      if (adminError || adminAccess !== true) {
        throw new Error('No tienes permisos de administrador.')
      }

      const { data, error: updateError } = await supabase.rpc(
  'admin_update_driver_profile',
  {
    p_driver_id: selectedPilot.id,
    p_name: form.name.trim(),
    p_country: form.country.trim() || null,
    p_psn_id: form.psn_id.trim() || null,
    p_gt7_id: form.gt7_id.trim() || null
  }
)

if (updateError) throw updateError

      setPilots(current =>
        current.map(pilot =>
          pilot.id === data.id ? data : pilot
        )
      )

      setSelectedPilot(null)
      setSuccess('Los datos del piloto se actualizaron correctamente.')
    } catch (err) {
      console.error('Error actualizando piloto:', err)
      setError(err.message || 'No se pudieron guardar los cambios.')
    } finally {
      setSaving(false)
    }
  }


  function openCreatePilot() {
    setError('')
    setSuccess('')
    setNewPilotForm({ name: '', country: '', psn_id: '', gt7_id: '' })
    setNewPilotPhoto(null)
    setNewPilotPhotoPreview(current => {
      if (current) URL.revokeObjectURL(current)
      return ''
    })
    setCreatingPilot(true)
  }

  function closeCreatePilot() {
    if (saving) return
    setCreatingPilot(false)
    setNewPilotPhoto(null)
    setNewPilotPhotoPreview(current => {
      if (current) URL.revokeObjectURL(current)
      return ''
    })
  }

  async function handleCreatePilot(event) {
    event.preventDefault()
    if (saving) return

    if (!newPilotForm.name.trim()) {
      setError('El nombre del piloto es obligatorio.')
      return
    }

    setSaving(true)
    setError('')
    setSuccess('')
    let uploadedPhotoPath = null

    try {
      const { data: authData, error: authError } = await supabase.auth.getUser()
      if (authError || !authData.user) throw new Error('Tu sesión no está disponible.')

      const { data: adminAccess, error: adminError } = await supabase.rpc('is_oru_admin')
      if (adminError || adminAccess !== true) throw new Error('No tienes permisos de administrador.')

      if (newPilotPhoto) {
        const compressedPhoto = await compressPilotPhoto(newPilotPhoto)
        const uniqueName = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.webp`
        uploadedPhotoPath = `pilots/${uniqueName}`

        const { error: uploadError } = await supabase.storage
          .from('oru-assets')
          .upload(uploadedPhotoPath, compressedPhoto, {
            contentType: 'image/webp',
            cacheControl: '31536000',
            upsert: false
          })
        if (uploadError) throw uploadError
      }

      const { data, error: insertError } = await supabase
        .from('drivers')
        .insert({
          name: newPilotForm.name.trim(),
          country: newPilotForm.country.trim() || null,
          psn_id: newPilotForm.psn_id.trim() || null,
          gt7_id: newPilotForm.gt7_id.trim() || null,
          photo_path: uploadedPhotoPath,
          is_active: true
        })
        .select('id, name, country, photo_path, is_active, psn_id, gt7_id')
        .single()

      if (insertError) throw insertError

      setPilots(current => [...current, data].sort((a, b) => a.name.localeCompare(b.name, 'es')))
      setSearch('')
      setCreatingPilot(false)
      setNewPilotForm({ name: '', country: '', psn_id: '', gt7_id: '' })
      setNewPilotPhoto(null)
      setNewPilotPhotoPreview(current => {
        if (current) URL.revokeObjectURL(current)
        return ''
      })
      setSuccess(`El piloto ${data.name} se creó correctamente.`)
    } catch (err) {
      console.error('Error creando piloto:', err)
      if (uploadedPhotoPath) {
        await supabase.storage.from('oru-assets').remove([uploadedPhotoPath])
      }
      setError(err.message || 'No se pudo crear el piloto.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <section className="admin-pilots-page">
        <p>Cargando pilotos...</p>
      </section>
    )
  }

  if (!isAdmin) {
    return (
      <section className="admin-pilots-page">
        <div className="admin-pilots-access-error">
          <ShieldCheck size={38} />
          <h2>ACCESO RESTRINGIDO</h2>
          <p>{error}</p>
        </div>
      </section>
    )
  }

  async function handleToggleActive() {
  if (!selectedPilot) return

  const willDeactivate = selectedPilot.is_active !== false

  const confirmed = window.confirm(
    willDeactivate
      ? `¿Deseas desactivar a ${selectedPilot.name}? Su historial deportivo se conservará.`
      : `¿Deseas reactivar a ${selectedPilot.name}?`
  )

  if (!confirmed) return

  setSaving(true)
  setError('')
  setSuccess('')

  try {
    const { data: authData, error: authError } =
      await supabase.auth.getUser()

    if (authError || !authData.user) {
      throw new Error('Tu sesión no está disponible.')
    }

    const { data: adminAccess, error: adminError } =
      await supabase.rpc('is_oru_admin')

    if (adminError || adminAccess !== true) {
      throw new Error('No tienes permisos de administrador.')
    }

    const { data, error: updateError } = await supabase.rpc(
  'admin_set_driver_active',
  {
    p_driver_id: selectedPilot.id,
    p_is_active: !willDeactivate
  }
)

if (updateError) throw updateError

    setPilots(current =>
      current.map(pilot =>
        pilot.id === data.id ? data : pilot
      )
    )

    setSelectedPilot(data)

    setSuccess(
      willDeactivate
        ? 'El piloto ha sido desactivado correctamente.'
        : 'El piloto ha sido reactivado correctamente.'
    )
  } catch (err) {
    console.error('Error cambiando estado del piloto:', err)
    setError(err.message || 'No se pudo cambiar el estado.')
  } finally {
    setSaving(false)
  }
}
  return (
    <section className="admin-pilots-page">
      <div className="admin-pilots-header">
        <div>
          <span className="section-kicker">
            ORU RACING TEAM · ADMINISTRACIÓN
          </span>
          <h1>GESTIÓN DE PILOTOS.</h1>
          <p>Administra la información de los pilotos registrados.</p>
        </div>

        <div className="admin-pilots-header-actions">
          <button
            className="admin-pilots-edit"
            type="button"
            onClick={openCreatePilot}
            disabled={saving}
          >
            <UserPlus size={15} />
            CREAR PILOTO
          </button>
          <button
            className="admin-pilots-refresh"
            onClick={loadPilots}
            disabled={loading || saving}
          >
            <RefreshCw size={16} />
            ACTUALIZAR
          </button>
        </div>
      </div>

      {error && (
        <div className="admin-pilots-message error">
          <AlertCircle size={17} />
          {error}
        </div>
      )}

      {success && (
        <div className="admin-pilots-message success">
          {success}
        </div>
      )}

      <div className="admin-pilots-summary">
        <div>
          <UserRound size={22} />
          <strong>{pilots.length}</strong>
          <span>PILOTOS REGISTRADOS</span>
        </div>

        <div>
          <Search size={22} />
          <strong>{filteredPilots.length}</strong>
          <span>RESULTADOS ENCONTRADOS</span>
        </div>
      </div>

      <div className="admin-pilots-search">
        <Search size={19} />
        <input
          type="text"
          placeholder="Buscar por nombre, PSN ID, GT7 ID o país..."
          value={search}
          onChange={event => setSearch(event.target.value)}
        />
        {search && (
          <button onClick={() => setSearch('')}>
            <X size={17} />
          </button>
        )}
      </div>

      <div className="admin-pilots-table-wrapper">
        <table className="admin-pilots-table">
          <thead>
            <tr>
              <th>PILOTO</th>
              <th>PAÍS</th>
              <th>PSN ID</th>
              <th>GT7 ID</th>
              <th>ESTADO</th>
              <th>ACCIÓN</th>
            </tr>
          </thead>

          <tbody>
            {filteredPilots.map(pilot => (
              <tr key={pilot.id}>
                <td className="admin-pilots-driver">
                  <div className="admin-pilots-identity">
                    {pilot.photo_path ? (
                      <img
                        src={getPhotoUrl(pilot.photo_path)}
                        alt={pilot.name}
                      />
                    ) : (
                      <div className="admin-pilots-placeholder">
                        ORU
                      </div>
                    )}

                    <strong>{pilot.name}</strong>
                  </div>
                </td>

                <td>{pilot.country || '—'}</td>
                <td>{pilot.psn_id || '—'}</td>
                <td>{pilot.gt7_id || '—'}</td>

                <td>
                  <span className={`admin-pilots-status ${pilot.is_active ? 'active' : 'inactive'}`}>
                    {pilot.is_active ? 'ACTIVO' : 'INACTIVO'}
                  </span>
                </td>

                <td>
                  <button
                    className="admin-pilots-edit"
                    onClick={() => openEditor(pilot)}
                  >
                    <Edit3 size={14} />
                    EDITAR
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {filteredPilots.length === 0 && (
          <div className="admin-pilots-empty">
            No se encontraron pilotos.
          </div>
        )}
      </div>

      {creatingPilot && (
        <div className="admin-pilots-modal-overlay" onClick={closeCreatePilot}>
          <div
            className="admin-pilots-modal"
            role="dialog"
            aria-modal="true"
            onClick={event => event.stopPropagation()}
          >
            <div className="admin-pilots-modal-header">
              <div>
                <span>ORU RACING TEAM · ADMINISTRACIÓN</span>
                <h2>CREAR PILOTO</h2>
              </div>
              <button type="button" onClick={closeCreatePilot} disabled={saving}>
                <X size={21} />
              </button>
            </div>

            <form onSubmit={handleCreatePilot}>
              <div className="admin-pilots-modal-content">
                <label>
                  NOMBRE DEPORTIVO *
                  <input
                    value={newPilotForm.name}
                    onChange={event => setNewPilotForm(current => ({ ...current, name: event.target.value }))}
                    placeholder="Nombre completo"
                    required
                    maxLength={120}
                  />
                </label>

                <label>
                  PAÍS
                  <input
                    value={newPilotForm.country}
                    onChange={event => setNewPilotForm(current => ({ ...current, country: event.target.value }))}
                    placeholder="Ej. Honduras"
                  />
                </label>

                <label>
                  PLAYSTATION NETWORK ID
                  <input
                    value={newPilotForm.psn_id}
                    onChange={event => setNewPilotForm(current => ({ ...current, psn_id: event.target.value }))}
                    placeholder="PSN ID"
                  />
                </label>

                <label>
                  GRAN TURISMO 7 ID
                  <input
                    value={newPilotForm.gt7_id}
                    onChange={event => setNewPilotForm(current => ({ ...current, gt7_id: event.target.value }))}
                    placeholder="GT7 ID"
                    maxLength={100}
                  />
                </label>

                <label>
                  FOTOGRAFÍA DEL PILOTO (OPCIONAL)
                  <input
                    type="file"
                    accept="image/*"
                    onChange={event => {
                      const file = event.target.files?.[0] || null
                      setNewPilotPhoto(file)
                      setNewPilotPhotoPreview(current => {
                        if (current) URL.revokeObjectURL(current)
                        return file ? URL.createObjectURL(file) : ''
                      })
                    }}
                  />
                  <small>Se convertirá a WebP, se ajustará a 800 × 800 px y se limitará a 200 KB.</small>
                </label>

                {newPilotPhotoPreview && (
                  <div className="admin-pilots-edit-identity">
                    <img src={newPilotPhotoPreview} alt="Vista previa de la fotografía" />
                    <div>
                      <strong>Vista previa</strong>
                      <button
                        type="button"
                        className="admin-pilots-cancel"
                        onClick={() => {
                          setNewPilotPhoto(null)
                          setNewPilotPhotoPreview(current => {
                            if (current) URL.revokeObjectURL(current)
                            return ''
                          })
                        }}
                        disabled={saving}
                      >
                        QUITAR FOTO
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="admin-pilots-modal-actions">
                <button type="button" className="admin-pilots-cancel" onClick={closeCreatePilot} disabled={saving}>
                  CANCELAR
                </button>
                <button type="submit" className="admin-pilots-save" disabled={saving}>
                  <Save size={16} />
                  {saving ? 'CREANDO...' : 'CREAR PILOTO'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedPilot && (
        <div
          className="admin-pilots-modal-overlay"
          onClick={closeEditor}
        >
          <div
            className="admin-pilots-modal"
            role="dialog"
            aria-modal="true"
            onClick={event => event.stopPropagation()}
          >
            <div className="admin-pilots-modal-header">
              <div>
                <span>ORU RACING TEAM</span>
                <h2>EDITAR PILOTO</h2>
              </div>

              <button onClick={closeEditor} disabled={saving}>
                <X size={21} />
              </button>
            </div>

            <div className="admin-pilots-modal-content">
              <div className="admin-pilots-edit-identity">
                {selectedPilot.photo_path ? (
                  <img
                    src={getPhotoUrl(selectedPilot.photo_path)}
                    alt={selectedPilot.name}
                  />
                ) : (
                  <div className="admin-pilots-placeholder">
                    ORU
                  </div>
                )}

                <div>
                  <strong>{selectedPilot.name}</strong>
                  <span>
                    {selectedPilot.is_active ? 'Piloto activo' : 'Piloto inactivo'}
                  </span>
                </div>
              </div>

              <label>
                NOMBRE DEPORTIVO
                <input
                  value={form.name}
                  onChange={event =>
                    setForm({ ...form, name: event.target.value })
                  }
                />
              </label>

              <label>
                PAÍS
                <input
                  value={form.country}
                  onChange={event =>
                    setForm({ ...form, country: event.target.value })
                  }
                  placeholder="Ej. Honduras"
                />
              </label>

              <label>
                PLAYSTATION NETWORK ID
                <input
                  value={form.psn_id}
                  onChange={event =>
                    setForm({ ...form, psn_id: event.target.value })
                  }
                />
              </label>

              <label>
                GRAN TURISMO 7 ID
                <input
                  value={form.gt7_id}
                  onChange={event =>
                    setForm({ ...form, gt7_id: event.target.value })
                  }
                />
              </label>
            </div>

<div className="admin-pilots-history">
  <div className="admin-pilots-history-header">
    <div>
      <span>REGISTRO ADMINISTRATIVO</span>
      <h3>HISTORIAL DE CAMBIOS</h3>
    </div>

    <span className="admin-pilots-history-count">
      {changeLogs.length} REGISTROS
    </span>
  </div>

  {loadingLogs ? (
    <p className="admin-pilots-history-message">
      Cargando historial...
    </p>
  ) : logsError ? (
    <p className="admin-pilots-history-message error">
      {logsError}
    </p>
  ) : changeLogs.length === 0 ? (
    <p className="admin-pilots-history-message">
      Este piloto todavía no tiene modificaciones registradas.
    </p>
  ) : (
    <div className="admin-pilots-history-list">
      {changeLogs.map(log => (
        <div className="admin-pilots-history-item" key={log.id}>
          <div className="admin-pilots-history-item-top">
            <strong>
              {log.field_name === 'is_active'
                ? 'ESTADO DEL PILOTO'
                : log.field_name.toUpperCase()}
            </strong>

            <span>
              {new Date(log.created_at).toLocaleString('es-HN')}
            </span>
          </div>

          <div className="admin-pilots-history-values">
            <div>
              <span>VALOR ANTERIOR</span>
              <strong>{log.old_value || 'Sin valor'}</strong>
            </div>

            <div>
              <span>VALOR NUEVO</span>
              <strong>{log.new_value || 'Sin valor'}</strong>
            </div>
          </div>

          <div className="admin-pilots-history-admin">
  ADMINISTRADOR: {log.admin_name}
</div>
        </div>
      ))}
    </div>
  )}
</div>

<div className="admin-pilots-toggle-container">
  <button
    type="button"
    className={`admin-pilots-toggle ${
      selectedPilot.is_active !== false ? 'deactivate' : 'reactivate'
    }`}
    onClick={handleToggleActive}
    disabled={saving}
  >
    {selectedPilot.is_active !== false
      ? 'DESACTIVAR PILOTO'
      : 'REACTIVAR PILOTO'}
  </button>
</div>

            <div className="admin-pilots-modal-actions">
              <button
                className="admin-pilots-cancel"
                onClick={closeEditor}
                disabled={saving}
              >
                CANCELAR
              </button>

              <button
                className="admin-pilots-save"
                onClick={handleSave}
                disabled={saving}
              >
                <Save size={16} />
                {saving ? 'GUARDANDO...' : 'GUARDAR CAMBIOS'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

export default AdminPilots
