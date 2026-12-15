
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
  Gamepad2
} from 'lucide-react'
import './AdminRequests.css'

function AdminRequests() {
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const [requests, setRequests] = useState([])
  const [error, setError] = useState('')
  const [processingId, setProcessingId] = useState(null)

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
          .select('id, name, country, psn_id')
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

      const enrichedRequests = rows.map(request => ({
        ...request,
        driver: drivers.find(item => item.id === request.driver_id),
        profile: profiles.find(item => item.id === request.user_id)
      }))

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
          <strong>{requests.length}</strong>
          <span>SOLICITUDES TOTALES</span>
        </div>
      </div>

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
          <div className="admin-request-grid">
            {requests.map(request => {
              const isNewDriver = !request.driver_id
              const isPending = request.status === 'pending'
              const isProcessing = processingId === request.id

              const driverName =
                request.driver?.name ||
                request.requested_name ||
                'Piloto sin nombre'

              const country =
                request.driver?.country ||
                request.requested_country

              const psnId =
                request.driver?.psn_id ||
                request.requested_psn_id

              return (
                <article
                  className="admin-request-card"
                  key={request.id}
                >
                  <div className="admin-request-card-header">
                    <div className="admin-request-title">
                      <span className="admin-request-type">
                        {isNewDriver
                          ? 'NUEVO REGISTRO DE PILOTO'
                          : 'RECLAMACIÓN DE PILOTO'}
                      </span>

                      <h3>{driverName}</h3>
                    </div>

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
                  </div>

                  <div className="admin-request-details">
                    <div className="admin-request-detail">
                      <UserRound size={16} />
                      <div>
                        <span>SOLICITANTE</span>
                        <strong>
                          {request.profile?.display_name ||
                            'Usuario de Discord'}
                        </strong>
                      </div>
                    </div>

                    <div className="admin-request-detail">
                      <Globe size={16} />
                      <div>
                        <span>PAÍS</span>
                        <strong>{country || 'No registrado'}</strong>
                      </div>
                    </div>

                    <div className="admin-request-detail">
                      <Gamepad2 size={16} />
                      <div>
                        <span>PSN ID</span>
                        <strong>{psnId || 'No registrado'}</strong>
                      </div>
                    </div>

                    {request.requested_gran_turismo_id && (
                      <div className="admin-request-detail">
                        <Gamepad2 size={16} />
                        <div>
                          <span>GRAN TURISMO ID</span>
                          <strong>
                            {request.requested_gran_turismo_id}
                          </strong>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="admin-request-card-footer">
                    <div className="admin-request-date">
                      <CalendarDays size={14} />
                      <span>
                        {new Date(request.created_at).toLocaleString('es-HN')}
                      </span>
                    </div>

                    {isPending && (
                      <div className="admin-request-actions">
                        {request.driver_id && (
                          <button
                            className="admin-approve-button"
                            disabled={isProcessing}
                            onClick={() => handleApprove(request.id)}
                          >
                            <CheckCircle2 size={16} />
                            {isProcessing ? 'PROCESANDO...' : 'APROBAR'}
                          </button>
                        )}

                        <button
                          className="admin-reject-button"
                          disabled={isProcessing}
                          onClick={() => handleReject(request.id)}
                        >
                          <XCircle size={16} />
                          RECHAZAR
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}

export default AdminRequests
