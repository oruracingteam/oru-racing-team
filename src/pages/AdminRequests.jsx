
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import {
  ShieldCheck,
  Clock,
  UserRound,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  XCircle,
  CalendarDays,
  Globe,
  Gamepad2,
  Eye,
  X
} from 'lucide-react'
import './AdminRequests.css'

function AdminRequests() {
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const [requests, setRequests] = useState([])
  const [error, setError] = useState('')
  const [processingId, setProcessingId] = useState(null)
  const [selectedPhoto, setSelectedPhoto] = useState(null)

  async function loadRequests() {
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

      const { data: requestData, error: requestError } =
        await supabase
          .from('driver_claim_requests')
          .select('*')
          .order('created_at', { ascending: false })

      if (requestError) throw requestError

      const rows = requestData || []

      const driverIds = [
        ...new Set(rows.map(item => item.driver_id).filter(Boolean))
      ]

      const userIds = [
        ...new Set(rows.map(item => item.user_id).filter(Boolean))
      ]

      let drivers = []
      let profiles = []

      if (driverIds.length) {
        const { data, error } = await supabase
          .from('drivers')
          .select('id, name, country, psn_id, gt7_id')
          .in('id', driverIds)

        if (error) throw error
        drivers = data || []
      }

      if (userIds.length) {
        const { data, error } = await supabase
          .from('profiles')
          .select('id, display_name')
          .in('id', userIds)

        if (error) throw error
        profiles = data || []
      }

      const enrichedRequests = rows.map(request => {
        const photoPath = request.requested_photo_path
        const photoUrl = photoPath
          ? supabase.storage.from('oru-assets').getPublicUrl(photoPath).data.publicUrl
          : null

        return {
          ...request,
          photoUrl,
          driver: drivers.find(item => item.id === request.driver_id),
          profile: profiles.find(item => item.id === request.user_id)
        }
      })

      setRequests(enrichedRequests)
    } catch (err) {
      console.error('Error cargando administración:', err)
      setError('No se pudieron cargar las solicitudes.')
    } finally {
      setLoading(false)
    }
  }

  async function handleApprove(requestId) {
    const confirmed = window.confirm(
      '¿Confirmas la aprobación y vinculación de este piloto?'
    )

    if (!confirmed) return

    setProcessingId(requestId)
    setError('')

    try {
      const { error: approvalError } = await supabase.rpc(
        'approve_driver_claim_request',
        { p_request_id: requestId }
      )

      if (approvalError) throw approvalError

      await loadRequests()
    } catch (err) {
      console.error('Error aprobando solicitud:', err)
      setError(err.message || 'No se pudo aprobar la solicitud.')
    } finally {
      setProcessingId(null)
    }
  }

  async function handleReject(requestId) {
    const confirmed = window.confirm(
      '¿Estás seguro de que deseas rechazar esta solicitud?'
    )

    if (!confirmed) return

    setProcessingId(requestId)
    setError('')

    try {
      const { error: rejectError } = await supabase.rpc(
        'reject_driver_claim_request',
        { p_request_id: requestId }
      )

      if (rejectError) throw rejectError

      await loadRequests()
    } catch (err) {
      console.error('Error rechazando solicitud:', err)
      setError(err.message || 'No se pudo rechazar la solicitud.')
    } finally {
      setProcessingId(null)
    }
  }

  useEffect(() => {
    loadRequests()
  }, [])

  if (loading) {
    return (
      <div className="admin-requests-page">
        <p>Cargando administración...</p>
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className="admin-requests-page">
        <div className="admin-access-error">
          <ShieldCheck size={38} />
          <h2>ACCESO RESTRINGIDO</h2>
          <p>{error}</p>
        </div>
      </div>
    )
  }

 const pendingRequests = requests.filter(
  item => item.status === 'pending'
)

const claimRequests = requests.filter(item => {
  const type = item.request_type || (!item.driver_id ? 'new' : 'claim')
  return type === 'claim'
})

const editRequests = requests.filter(
  item => item.request_type === 'edit'
)

const newDriverRequests = requests.filter(item => {
  const type = item.request_type || (!item.driver_id ? 'new' : 'claim')
  return type === 'new'
})

  return (
    <div className="admin-requests-page">
      <div className="admin-requests-header">
        <div>
          <span className="section-kicker">
            ORU RACING TEAM · ADMINISTRACIÓN
          </span>
          <h1>GESTIÓN DE SOLICITUDES.</h1>
          <p>Administra las solicitudes de vinculación de pilotos.</p>
        </div>

        <button
          className="admin-refresh-button"
          onClick={loadRequests}
          disabled={loading}
        >
          <RefreshCw size={17} />
          ACTUALIZAR
        </button>
      </div>

      {error && (
        <div className="admin-error-message">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      <div className="admin-request-summary">
  <div>
    <Clock size={22} />
    <strong>{pendingRequests.length}</strong>
    <span>SOLICITUDES PENDIENTES</span>
  </div>

  <div>
    <UserRound size={22} />
    <strong>{claimRequests.length}</strong>
    <span>RECLAMACIONES DE PILOTO</span>
  </div>

  <div>
    <Gamepad2 size={22} />
    <strong>{editRequests.length}</strong>
    <span>EDICIONES DE PERFIL</span>
  </div>
</div>

<div className="admin-new-registers">
  <UserRound size={22} />
  <div>
    <strong>{newDriverRequests.length}</strong>
    <span>NUEVOS REGISTROS</span>
  </div>
</div>

      {selectedPhoto && (
        <div
          className="admin-photo-modal"
          role="presentation"
          onClick={() => setSelectedPhoto(null)}
        >
          <div
            className="admin-photo-modal-content"
            role="dialog"
            aria-modal="true"
            aria-label={`Fotografía de ${selectedPhoto.name}`}
            onClick={event => event.stopPropagation()}
          >
            <div className="admin-photo-modal-header">
              <div>
                <span>ORU RACING TEAM · PERFIL DE PILOTO</span>
                <h2>{selectedPhoto.name}</h2>
              </div>
              <button
                type="button"
                className="admin-photo-modal-close"
                onClick={() => setSelectedPhoto(null)}
                aria-label="Cerrar fotografía"
              >
                <X size={20} />
              </button>
            </div>
            <img
              src={selectedPhoto.url}
              alt={`Fotografía de ${selectedPhoto.name}`}
              className="admin-photo-modal-image"
            />
          </div>
        </div>
      )}

      <section className="admin-requests-list">
        <div className="admin-section-heading">
          <h2>SOLICITUDES RECIBIDAS</h2>
          <span>{requests.length} REGISTROS</span>
        </div>

        {requests.length === 0 ? (
          <div className="admin-empty-state">
            No hay solicitudes registradas.
          </div>
        ) : (
          <div className="admin-table-wrapper">
            <table className="admin-requests-table">
              <thead>
                <tr>
                  <th>PILOTO</th>
                  <th>SOLICITANTE</th>
                  <th>PSN ID</th>
                  <th>GT7 ID</th>
                  <th>PAÍS</th>
                  <th>FOTOGRAFÍA</th>
                  <th>TIPO</th>
                  <th>FECHA</th>
                  <th>ESTADO</th>
                  <th>ACCIONES</th>
                </tr>
              </thead>

              <tbody>
                {requests.map(request => {
                  const requestType = request.request_type ||
                (!request.driver_id ? 'new' : 'claim')

                  const isNewDriver = requestType === 'new'
                  const isEditRequest = requestType === 'edit'
                  const isPending = request.status === 'pending'
                  const isProcessing = processingId === request.id

                  const driverName =
                    request.driver?.name ||
                    request.requested_name ||
                    'Piloto sin nombre'

                  const country = isEditRequest
                    ? `${request.driver?.country || 'No registrado'} → ${request.requested_country || 'Vacío'}`
                       : request.driver?.country || request.requested_country || 'No registrado'

                  const psnId = isEditRequest
                    ? `${request.driver?.psn_id || 'No registrado'} → ${request.requested_psn_id || 'Vacío'}`
                       : request.driver?.psn_id || request.requested_psn_id || '—'

                  const gt7Id = isEditRequest
                     ? `${request.driver?.gt7_id || 'No registrado'} → ${request.requested_gt7_id || 'Vacío'}`
                        : request.driver?.gt7_id || request.requested_gt7_id || '—'

                  return (
                    <tr key={request.id}>
                      <td className="admin-table-driver">
                        <strong>{driverName}</strong>
                        <small className="mobile-psn">
                          {psnId || 'PSN no registrado'}
                        </small>
                      </td>

                      <td>{request.profile?.display_name || 'Usuario de Discord'}</td>

                      <td className="admin-table-psn">
                        {psnId || '—'}
                      </td>

                      <td className="admin-table-gt7">
                        {gt7Id || '—'}
                      </td>

                      <td>{country || 'No registrado'}</td>

                      <td className="admin-table-photo">
                        {request.photoUrl ? (
                          <button
                            type="button"
                            className="admin-view-photo-button"
                            onClick={() => setSelectedPhoto({
                              url: request.photoUrl,
                              name: driverName
                            })}
                          >
                            <Eye size={14} />
                            VER
                          </button>
                        ) : (
                          <span className="admin-no-photo">SIN FOTO</span>
                        )}
                      </td>

                      <td>
  <span className="admin-table-type">
    {isEditRequest
      ? 'Edición de perfil'
      : isEditRequest
  ? 'Edición de perfil'
  : isNewDriver
    ? 'Nuevo registro'
    : 'Reclamación'}
  </span>
</td>

                      <td className="admin-table-date">
                        {new Date(request.created_at).toLocaleDateString('es-HN')}
                      </td>

                      <td>
                        <span
                          className={`admin-request-status ${request.status}`}
                        >
                          {request.status === 'pending'
                            ? 'PENDIENTE'
                            : request.status === 'approved'
                              ? 'APROBADA'
                              : request.status === 'rejected'
                                ? 'RECHAZADA'
                                : request.status?.toUpperCase()}
                        </span>
                      </td>

                      <td className="admin-table-actions">
                        {isPending ? (
                          <>
                            {(request.driver_id || isEditRequest || isNewDriver) && (
                              <button
                                className="admin-approve-button"
                                disabled={isProcessing}
                                onClick={() => handleApprove(request.id)}
                                title="Aprobar solicitud"
                              >
                                <CheckCircle2 size={15} />
                                <span>{isProcessing ? '...' : 'APROBAR'}</span>
                              </button>
                            )}

                            <button
                              className="admin-reject-button"
                              disabled={isProcessing}
                              onClick={() => handleReject(request.id)}
                              title="Rechazar solicitud"
                            >
                              <XCircle size={15} />
                              <span>RECHAZAR</span>
                            </button>
                          </>
                        ) : (
                          <span className="admin-processed-label">
                            PROCESADA
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

export default AdminRequests
