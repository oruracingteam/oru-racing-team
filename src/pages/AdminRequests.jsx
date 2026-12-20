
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
  Trash2,
  FileText,
  Plus,
  Save,
  Send,
  Pencil,
  Eye,
  X,
  ImagePlus
} from 'lucide-react'
import './AdminRequests.css'

function AdminRequests() {
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const [requests, setRequests] = useState([])
  const [s10Entries, setS10Entries] = useState([])
  const [s10Error, setS10Error] = useState('')
  const [s10ProcessingId, setS10ProcessingId] = useState(null)
  const [s10Drafts, setS10Drafts] = useState({})
  const [s10EditingIds, setS10EditingIds] = useState({})
  const [error, setError] = useState('')
  const [processingId, setProcessingId] = useState(null)
  const [selectedPhoto, setSelectedPhoto] = useState(null)
  const [complaints, setComplaints] = useState([])
  const [complaintsError, setComplaintsError] = useState('')
  const [complaintProcessingId, setComplaintProcessingId] = useState(null)
  const [expandedComplaintId, setExpandedComplaintId] = useState(null)
  const [resolutionDrafts, setResolutionDrafts] = useState({})
  const [complaintStatusDrafts, setComplaintStatusDrafts] = useState({})
  const [penaltyDrafts, setPenaltyDrafts] = useState({})
  const [activeAdminSection, setActiveAdminSection] = useState('requests')
  const [commissionerTab, setCommissionerTab] = useState('complaints')
  const [bulletins, setBulletins] = useState([])
  const [bulletinsError, setBulletinsError] = useState('')
  const [bulletinBusy, setBulletinBusy] = useState(false)
  const [editingBulletinId, setEditingBulletinId] = useState(null)
  const [bulletinImageFile, setBulletinImageFile] = useState(null)
  const [bulletinImagePreview, setBulletinImagePreview] = useState('')
  const [bulletinExistingImageUrl, setBulletinExistingImageUrl] = useState('')
  const [bulletinSeasons, setBulletinSeasons] = useState([])
  const [bulletinRounds, setBulletinRounds] = useState([])
  const [bulletinRoundsLoading, setBulletinRoundsLoading] = useState(false)
  const [bulletinDraft, setBulletinDraft] = useState({
    title: '',
    championship: 'ORU Racing Team',
    season: 'ORU SUPER FORMULA 2026',
    round_name: '',
    content: ''
  })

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

      const { data: seasonRows, error: seasonLoadError } = await supabase
        .from('seasons')
        .select('id, name, season_number')
        .order('season_number', { ascending: false })

      if (seasonLoadError) {
        console.error('Error cargando temporadas para boletines:', seasonLoadError)
        setBulletinsError(seasonLoadError.message || 'No se pudieron cargar las temporadas.')
      } else {
        setBulletinSeasons(seasonRows || [])
      }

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

      // Inscripciones de S10: se consultan por separado de las solicitudes habituales.
      try {
        const S10_SEASON_ID = '7ce7dd1e-f7b6-4f91-ad26-d0886bc07592'
        const { data: s10Rows, error: s10LoadError } = await supabase
          .from('season_entries')
          .select(`
            id, season_id, division_id, driver_id, entry_role,
            car_manufacturer, car_model, created_at,
            drivers ( id, name, discord_user_id, psn_id, gt7_id ),
            divisions ( id, name, code )
          `)
          .eq('season_id', S10_SEASON_ID)
          .order('created_at', { ascending: true })

        if (s10LoadError) throw s10LoadError
        const loadedS10Entries = s10Rows || []
        setS10Entries(loadedS10Entries)
        setS10Drafts(Object.fromEntries(loadedS10Entries.map(entry => [entry.id, {
          entry_role: entry.entry_role || '',
          division_id: entry.division_id || ''
        }])))
        setS10EditingIds({})
        setS10Error('')
      } catch (s10LoadErr) {
        console.error('Error cargando inscripciones S10:', s10LoadErr)
        setS10Error(s10LoadErr.message || 'No se pudieron cargar las inscripciones de S10.')
      }

      // Los reclamos deportivos se cargan por separado para no bloquear
      // la administración de solicitudes si falta alguna política RLS.
      try {
        const { data: complaintRows, error: complaintLoadError } = await supabase
          .from('race_complaints')
          .select('*')
          .order('created_at', { ascending: false })

        if (complaintLoadError) throw complaintLoadError

        const enrichedComplaints = await Promise.all((complaintRows || []).map(async complaint => {
          let evidenceUrl = null
          if (complaint.evidence_image_path) {
            const { data: signedData, error: signedError } = await supabase
              .storage
              .from('oru-complaint-evidence')
              .createSignedUrl(complaint.evidence_image_path, 60 * 30)

            if (!signedError) evidenceUrl = signedData?.signedUrl || null
          }
          return { ...complaint, evidenceUrl }
        }))

        setComplaints(enrichedComplaints)
        setResolutionDrafts(Object.fromEntries(
          enrichedComplaints.map(item => [item.id, item.resolution || ''])
        ))
        setComplaintStatusDrafts(Object.fromEntries(
          enrichedComplaints.map(item => [item.id, item.status || 'pending'])
        ))
        setPenaltyDrafts(Object.fromEntries(
          enrichedComplaints.map(item => [item.id, {
            penalty_time_seconds: item.penalty_time_seconds ?? 0,
            penalty_points: item.penalty_points ?? 0,
            warning_applied: item.warning_applied ?? false
          }])
        ))
        setComplaintsError('')
      } catch (complaintErr) {
        console.error('Error cargando reclamos deportivos:', complaintErr)
        setComplaintsError(complaintErr.message || 'No se pudieron cargar los reclamos deportivos.')
      }

      try {
        const { data: bulletinRows, error: bulletinLoadError } = await supabase
          .from('steward_bulletins')
          .select('*')
          .order('created_at', { ascending: false })

        if (bulletinLoadError) throw bulletinLoadError
        setBulletins(bulletinRows || [])
        setBulletinsError('')
      } catch (bulletinErr) {
        console.error('Error cargando boletines:', bulletinErr)
        setBulletinsError(bulletinErr.message || 'No se pudieron cargar los boletines.')
      }
    } catch (err) {
      console.error('Error cargando administración:', err)
      setError('No se pudieron cargar las solicitudes.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (bulletinSeasons.length && !bulletinSeasons.some(item => item.name === bulletinDraft.season)) {
      setBulletinDraft(current => ({
        ...current,
        season: bulletinSeasons[0].name,
        round_name: ''
      }))
    }
  }, [bulletinSeasons])

  useEffect(() => {
    let active = true

    async function loadBulletinRounds() {
      const selectedSeason = bulletinSeasons.find(
        item => item.name === bulletinDraft.season
      )

      setBulletinRounds([])

      if (!selectedSeason) return

      setBulletinRoundsLoading(true)

      try {
        const { data: raceRows, error: raceLoadError } = await supabase
          .from('races')
          .select('id, round_number, circuits(name)')
          .eq('season_id', selectedSeason.id)
          .order('round_number', { ascending: true })

        if (raceLoadError) throw raceLoadError

        if (active) {
          // Una misma fecha puede existir una vez por cada liga.
          // Para los boletines mostramos una sola opción por fecha y circuito.
          const uniqueRounds = new Map()

          ;(raceRows || []).forEach(race => {
            const circuitName = race.circuits?.name || 'Circuito por definir'
            const roundName = `Fecha ${race.round_number} · ${circuitName}`
            const uniqueKey = `${race.round_number}::${circuitName}`

            if (!uniqueRounds.has(uniqueKey)) {
              uniqueRounds.set(uniqueKey, {
                value: roundName,
                label: roundName
              })
            }
          })

          setBulletinRounds(Array.from(uniqueRounds.values()))
        }
      } catch (err) {
        console.error('Error cargando fechas para boletines:', err)
        if (active) {
          setBulletinsError(err.message || 'No se pudieron cargar las fechas de la temporada.')
        }
      } finally {
        if (active) setBulletinRoundsLoading(false)
      }
    }

    loadBulletinRounds()

    return () => {
      active = false
    }
  }, [bulletinDraft.season, bulletinSeasons])

  function resetBulletinDraft() {
    setEditingBulletinId(null)
    setBulletinImageFile(null)
    setBulletinImagePreview('')
    setBulletinExistingImageUrl('')
    setBulletinDraft({
      title: '',
      championship: 'ORU Racing Team',
      season: bulletinSeasons[0]?.name || '',
      round_name: '',
      content: ''
    })
  }

  function handleEditBulletin(bulletin) {
    setEditingBulletinId(bulletin.id)
    setBulletinImageFile(null)
    setBulletinExistingImageUrl(bulletin.image_url || '')
    setBulletinImagePreview(bulletin.image_url || '')
    setBulletinDraft({
      title: bulletin.title || '',
      championship: bulletin.championship || '',
      season: bulletin.season || '',
      round_name: bulletin.round_name || '',
      content: bulletin.content || ''
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function handleGenerateBulletinContent() {
    if (!bulletinDraft.season || !bulletinDraft.round_name) {
      setBulletinsError('Selecciona primero la temporada y la fecha para generar las decisiones.')
      return
    }

    const normalizeMatchText = value => String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
      .replace(/\s+/g, ' ')

    const selectedSeasonKey = normalizeMatchText(bulletinDraft.season)
    const selectedRoundKey = normalizeMatchText(bulletinDraft.round_name)
    const selectedRoundNumber = bulletinDraft.round_name.match(/fecha\s*(\d+)/i)?.[1]

    const finalizedComplaints = complaints
      .filter(complaint => {
        const complaintSeasonKey = normalizeMatchText(complaint.season)
        const complaintRoundKey = normalizeMatchText(complaint.round_name)
        const complaintRoundNumber = String(complaint.round_name || '').match(/fecha\s*(\d+)/i)?.[1]

        const sameSeason = complaintSeasonKey === selectedSeasonKey
        const sameRound = complaintRoundKey === selectedRoundKey ||
          Boolean(selectedRoundNumber && complaintRoundNumber === selectedRoundNumber)

        return sameSeason &&
          sameRound &&
          ['resolved', 'dismissed'].includes(String(complaint.status || '').toLowerCase())
      })
      .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))

    if (!finalizedComplaints.length) {
      setBulletinsError('No hay reclamos resueltos o desestimados para esta fecha. Puedes redactar el comunicado manualmente.')
      return
    }

    const decisionsText = finalizedComplaints.map((complaint, index) => {
      const penaltyTime = Math.max(0, Number(complaint.penalty_time_seconds) || 0)
      const penaltyPoints = Math.max(0, Number(complaint.penalty_points) || 0)
      const warningApplied = Boolean(complaint.warning_applied)
      const statusLabel = complaint.status === 'resolved' ? 'Reclamo resuelto' : 'Reclamo desestimado'

      return [
        `Caso ${String(index + 1).padStart(3, '0')} — ${complaint.league || 'Liga no especificada'}`,
        `- Piloto involucrado: ${complaint.accused_pilot || 'No especificado'}.`,
        `- Decisión: ${complaint.resolution?.trim() || statusLabel}.`,
        `- Estado: ${statusLabel}.`,
        `- Penalización: ${penaltyTime > 0 ? `${penaltyTime} segundos` : 'Ninguna'}.`,
        `- Penalización de puntos: ${penaltyPoints > 0 ? `${penaltyPoints} puntos` : 'Ninguna'}.`,
        `- Amonestación: ${warningApplied ? 'Sí' : 'No'}.`
      ].join('\n')
    }).join('\n\n')

    const generatedContent = [
      'DECISIONES DEPORTIVAS',
      '',
      decisionsText,
      '',
      'COMUNICADO',
      '',
      'Los comisarios deportivos informan que las decisiones han sido tomadas tras revisar las evidencias presentadas y aplicar el reglamento del campeonato.'
    ].join('\n')

    setBulletinDraft(current => ({
      ...current,
      title: current.title.trim() || `Decisiones deportivas · ${current.round_name}`,
      content: generatedContent
    }))
    setBulletinsError('')
  }

  async function handleSaveBulletin(nextStatus) {
    if (!bulletinDraft.title.trim() || !bulletinDraft.championship.trim() ||
        !bulletinDraft.season.trim() || !bulletinDraft.content.trim()) {
      setBulletinsError('Completa el título, campeonato, temporada y contenido del boletín.')
      return
    }

    setBulletinBusy(true)
    setBulletinsError('')

    try {
      const { data: authData, error: authError } = await supabase.auth.getUser()
      if (authError) throw authError

      const existingBulletin = bulletins.find(item => item.id === editingBulletinId)
      const nextNumber = existingBulletin?.bulletin_number ||
        (Math.max(0, ...bulletins.map(item => Number(item.bulletin_number) || 0)) + 1)

      let imageUrl = bulletinExistingImageUrl || null

      if (bulletinImageFile) {
        const fileExtension = bulletinImageFile.name.split('.').pop()?.toLowerCase() || 'jpg'
        const safeExtension = /^[a-z0-9]+$/.test(fileExtension) ? fileExtension : 'jpg'
        const imagePath = `bulletins/${editingBulletinId || 'new'}-${Date.now()}.${safeExtension}`
        const { error: uploadError } = await supabase.storage
          .from('oru-assets')
          .upload(imagePath, bulletinImageFile, {
            cacheControl: '3600',
            upsert: false,
            contentType: bulletinImageFile.type || 'image/jpeg'
          })
        if (uploadError) throw uploadError

        imageUrl = supabase.storage.from('oru-assets').getPublicUrl(imagePath).data.publicUrl
      }

      const payload = {
        bulletin_number: nextNumber,
        title: bulletinDraft.title.trim(),
        championship: bulletinDraft.championship.trim(),
        season: bulletinDraft.season.trim(),
        round_name: bulletinDraft.round_name.trim() || null,
        content: bulletinDraft.content.trim(),
        image_url: imageUrl,
        status: nextStatus,
        updated_at: new Date().toISOString(),
        published_at: nextStatus === 'published'
          ? (existingBulletin?.published_at || new Date().toISOString())
          : null,
        ...(!editingBulletinId ? { created_by: authData.user?.id || null } : {})
      }

      const query = editingBulletinId
        ? supabase.from('steward_bulletins').update(payload).eq('id', editingBulletinId)
        : supabase.from('steward_bulletins').insert(payload)

      const { error: saveError } = await query
      if (saveError) throw saveError

      const { data: refreshed, error: refreshError } = await supabase
        .from('steward_bulletins')
        .select('*')
        .order('created_at', { ascending: false })

      if (refreshError) throw refreshError
      setBulletins(refreshed || [])
      resetBulletinDraft()
    } catch (err) {
      console.error('Error guardando boletín:', err)
      setBulletinsError(err.message || 'No se pudo guardar el boletín.')
    } finally {
      setBulletinBusy(false)
    }
  }

  async function handleDeleteBulletin(bulletin) {
    const confirmed = window.confirm(
      `¿Eliminar el boletín "${bulletin.title}"? Esta acción no se puede deshacer.`
    )
    if (!confirmed) return

    setBulletinBusy(true)
    setBulletinsError('')
    try {
      const { error: deleteError } = await supabase
        .from('steward_bulletins')
        .delete()
        .eq('id', bulletin.id)
      if (deleteError) throw deleteError
      setBulletins(current => current.filter(item => item.id !== bulletin.id))
      if (editingBulletinId === bulletin.id) resetBulletinDraft()
    } catch (err) {
      console.error('Error eliminando boletín:', err)
      setBulletinsError(err.message || 'No se pudo eliminar el boletín.')
    } finally {
      setBulletinBusy(false)
    }
  }

  async function handleSaveS10Assignment(entry) {
    const draft = s10Drafts[entry.id] || {}
    const nextRole = draft.entry_role || null
    const nextDivisionId = draft.division_id || null

    if (nextRole === 'titular' && !nextDivisionId) {
      setS10Error('Para asignar un titular debes seleccionar una liga.')
      return
    }
    if ((nextRole === 'reserva' || nextRole === null) && nextDivisionId) {
      setS10Error('Las reservas y las inscripciones pendientes no deben tener liga asignada.')
      return
    }
    if (nextRole && !['titular', 'reserva'].includes(nextRole)) {
      setS10Error('El rol seleccionado no es válido para S10.')
      return
    }

    setS10ProcessingId(entry.id)
    setS10Error('')
    try {
      const S10_SEASON_ID = '7ce7dd1e-f7b6-4f91-ad26-d0886bc07592'
      const { data: updatedEntry, error: updateError } = await supabase
        .from('season_entries')
        .update({ entry_role: nextRole, division_id: nextDivisionId })
        .eq('id', entry.id)
        .eq('season_id', S10_SEASON_ID)
        .select('id, entry_role, division_id')
        .maybeSingle()

      if (updateError) throw updateError
      if (!updatedEntry) {
        throw new Error('No se actualizó ninguna inscripción. Comprueba los permisos de administración en Supabase.')
      }

      setS10Entries(current => current.map(item =>
        item.id === entry.id
          ? { ...item, entry_role: updatedEntry.entry_role, division_id: updatedEntry.division_id }
          : item
      ))
      setS10Drafts(current => ({
        ...current,
        [entry.id]: {
          entry_role: updatedEntry.entry_role || '',
          division_id: updatedEntry.division_id || ''
        }
      }))
      setS10EditingIds(current => ({ ...current, [entry.id]: false }))
    } catch (err) {
      console.error('Error asignando inscripción S10:', err)
      setS10Error(err.message || 'No se pudo guardar la asignación.')
    } finally {
      setS10ProcessingId(null)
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

  async function handleDeleteComplaint(complaint) {
    const confirmed = window.confirm(
      `¿Estás seguro de que deseas eliminar definitivamente el reclamo de ${complaint.accused_pilot || 'este piloto'}? Esta acción no se puede deshacer.`
    )

    if (!confirmed) return

    setComplaintProcessingId(complaint.id)
    setComplaintsError('')

    try {
      const { error: deleteError } = await supabase
        .from('race_complaints')
        .delete()
        .eq('id', complaint.id)

      if (deleteError) throw deleteError

      setExpandedComplaintId(null)
      await loadRequests()
    } catch (err) {
      console.error('Error eliminando reclamo deportivo:', err)
      setComplaintsError(err.message || 'No se pudo eliminar el reclamo.')
    } finally {
      setComplaintProcessingId(null)
    }
  }

  async function handleSaveComplaint(complaint) {
    const nextStatus = complaintStatusDrafts[complaint.id] || complaint.status
    const resolution = (resolutionDrafts[complaint.id] || '').trim()
    const penaltyDraft = penaltyDrafts[complaint.id] || {}
    const penaltyTime = Math.max(0, Number.parseInt(penaltyDraft.penalty_time_seconds, 10) || 0)
    const penaltyPoints = Math.max(0, Number.parseInt(penaltyDraft.penalty_points, 10) || 0)

    if (nextStatus === 'resolved' && !resolution) {
      setComplaintsError('Escribe la resolución antes de marcar el reclamo como resuelto.')
      return
    }

    setComplaintProcessingId(complaint.id)
    setComplaintsError('')

    try {
      const { data: authData } = await supabase.auth.getUser()
      const updatePayload = {
        status: nextStatus,
        resolution,
        penalty_time_seconds: penaltyTime,
        penalty_points: penaltyPoints,
        warning_applied: Boolean(penaltyDraft.warning_applied),
        resolved_by: authData.user?.id || null,
        resolved_at: ['resolved', 'dismissed'].includes(nextStatus)
          ? new Date().toISOString()
          : null,
        updated_at: new Date().toISOString()
      }

      const { error: updateError } = await supabase
        .from('race_complaints')
        .update(updatePayload)
        .eq('id', complaint.id)

      if (updateError) throw updateError

      await loadRequests()
      setExpandedComplaintId(null)
    } catch (err) {
      console.error('Error guardando resolución:', err)
      setComplaintsError(err.message || 'No se pudo guardar la resolución.')
    } finally {
      setComplaintProcessingId(null)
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

        <div className="admin-header-actions">
          <button
            type="button"
            className={`admin-access-button ${activeAdminSection === 's10' ? 'active' : ''}`}
            onClick={() => setActiveAdminSection(current => current === 's10' ? 'requests' : 's10')}
          >
            <CalendarDays size={17} />
            {activeAdminSection === 's10' ? 'VOLVER A SOLICITUDES' : 'INSCRIPCIONES S10'}
            {activeAdminSection !== 's10' && s10Entries.length > 0 && (
              <span className="admin-access-count">{s10Entries.length}</span>
            )}
          </button>
          <button
            type="button"
            className={`admin-access-button ${activeAdminSection === 'commissioners' ? 'active' : ''}`}
            onClick={() => setActiveAdminSection(current => current === 'commissioners' ? 'requests' : 'commissioners')}
          >
            <ShieldCheck size={17} />
            {activeAdminSection === 'commissioners' ? 'VOLVER A SOLICITUDES' : 'ACCESO A COMISARIOS'}
            {activeAdminSection !== 'commissioners' && complaints.length > 0 && (
              <span className="admin-access-count">{complaints.length}</span>
            )}
          </button>
          <button
            className="admin-refresh-button"
            onClick={loadRequests}
            disabled={loading}
          >
            <RefreshCw size={17} />
            ACTUALIZAR
          </button>
        </div>
      </div>

      {error && (
        <div className="admin-error-message">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {activeAdminSection === 'requests' && (
      <>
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

      </>
      )}

      {activeAdminSection === 's10' && (
        <section className="admin-s10-section">
          <div className="admin-section-heading">
            <div>
              <h2>INSCRIPCIONES · TEMPORADA 10</h2>
              <p className="admin-s10-subtitle">Organización de titulares y reservas. Las inscripciones se muestran por orden de registro.</p>
            </div>
            <span>{s10Entries.length} INSCRIPCIONES</span>
          </div>

          <div className="admin-s10-summary">
            <div><strong>{s10Entries.filter(item => !item.entry_role).length}</strong><span>PENDIENTES</span></div>
            <div><strong>{s10Entries.filter(item => item.entry_role === 'titular').length}</strong><span>TITULARES</span></div>
            <div><strong>{s10Entries.filter(item => item.entry_role === 'reserva').length}</strong><span>RESERVAS</span></div>
          </div>

          {s10Error && <div className="admin-error-message"><AlertCircle size={18} />{s10Error}</div>}

          {s10Entries.length === 0 ? (
            <div className="admin-empty-state">Todavía no hay inscripciones registradas para la Temporada 10.</div>
          ) : (
            <div className="admin-s10-table-wrapper">
              <table className="admin-s10-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>PILOTO</th>
                    <th>PSN / GT7</th>
                    <th>VEHÍCULO</th>
                    <th>ROL</th>
                    <th>LIGA</th>
                    <th>INSCRIPCIÓN</th>
                    <th>ACCIÓN</th>
                  </tr>
                </thead>
                <tbody>
                  {s10Entries.map((entry, index) => {
                    const draft = s10Drafts[entry.id] || { entry_role: entry.entry_role || '', division_id: entry.division_id || '' }
                    const busy = s10ProcessingId === entry.id
                    const isEditing = Boolean(s10EditingIds[entry.id])
                    const driverName = entry.drivers?.name || 'Piloto sin nombre'
                    return (
                      <tr key={entry.id}>
                        <td className="admin-s10-number">{String(index + 1).padStart(2, '0')}</td>
                        <td className="admin-s10-pilot"><strong>{driverName}</strong></td>
                        <td className="admin-s10-ids">
                          <span>{entry.drivers?.psn_id || 'PSN —'}</span>
                          <small>{entry.drivers?.gt7_id ? `GT7: ${entry.drivers.gt7_id}` : 'GT7 —'}</small>
                        </td>
                        <td className="admin-s10-car">
                          {[entry.car_manufacturer, entry.car_model].filter(Boolean).join(' · ') || 'No especificado'}
                        </td>
                        <td>
                          <select
                            aria-label={`Rol de ${driverName}`}
                            value={draft.entry_role}
                            disabled={busy || !isEditing}
                            onChange={event => setS10Drafts(current => ({ ...current, [entry.id]: { ...draft, entry_role: event.target.value, division_id: event.target.value === 'titular' ? draft.division_id : '' } }))}
                          >
                            <option value="">Sin asignar</option>
                            <option value="titular">Titular</option>
                            <option value="reserva">Reserva</option>
                          </select>
                        </td>
                        <td>
                          <select
                            aria-label={`Liga de ${driverName}`}
                            value={draft.division_id}
                            disabled={busy || !isEditing || draft.entry_role !== 'titular'}
                            onChange={event => setS10Drafts(current => ({ ...current, [entry.id]: { ...draft, division_id: event.target.value } }))}
                          >
                            <option value="">{draft.entry_role === 'titular' ? 'Seleccionar liga' : 'Sin liga'}</option>
                            <option value="3f263875-29af-46f4-86e8-07478bc1e4b8">Liga 1</option>
                            <option value="7f5d4203-d064-4075-a39f-12f357b52e06">Liga 2</option>
                            <option value="61bea259-4f54-4783-aa76-766dcc762f3f">Liga 3</option>
                          </select>
                        </td>
                        <td className="admin-s10-date">{new Date(entry.created_at).toLocaleString('es-HN')}</td>
                        <td>
                          <button
                            type="button"
                            className="admin-s10-save-button"
                            style={{ background: isEditing ? '#16864d' : '#62636b' }}
                            disabled={busy}
                            onClick={() => {
                              if (isEditing) {
                                handleSaveS10Assignment(entry)
                              } else {
                                setS10Error('')
                                setS10EditingIds(current => ({ ...current, [entry.id]: true }))
                              }
                            }}
                          >
                            {busy
                              ? <><Save size={14} /> GUARDANDO</>
                              : isEditing
                                ? <><Save size={14} /> GUARDAR</>
                                : <><Pencil size={14} /> EDITAR</>}
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {activeAdminSection === 'commissioners' && (
      <section className="admin-complaints-section">
        <div className="admin-section-heading">
          <h2>RECLAMOS DEPORTIVOS · COMISARIOS</h2>
          <span>{complaints.length} RECLAMOS</span>
        </div>

        <div className="admin-commissioner-tabs">
          <button
            type="button"
            className={commissionerTab === 'complaints' ? 'active' : ''}
            onClick={() => setCommissionerTab('complaints')}
          >
            <ShieldCheck size={16} /> RECLAMOS
          </button>
          <button
            type="button"
            className={commissionerTab === 'bulletins' ? 'active' : ''}
            onClick={() => setCommissionerTab('bulletins')}
          >
            <FileText size={16} /> BOLETINES OFICIALES
          </button>
        </div>

        {commissionerTab === 'complaints' && (
        <>
        {complaintsError && (
          <div className="admin-error-message">
            <AlertCircle size={18} />
            {complaintsError}
          </div>
        )}

        {complaints.length === 0 ? (
          <div className="admin-empty-state">
            No hay reclamos deportivos registrados o no se pueden consultar con los permisos actuales.
          </div>
        ) : (
          <div className="admin-complaints-list">
            {complaints.map(complaint => {
              const expanded = expandedComplaintId === complaint.id
              const status = complaintStatusDrafts[complaint.id] || complaint.status || 'pending'
              const busy = complaintProcessingId === complaint.id
              return (
                <article className={`admin-complaint-card ${expanded ? 'expanded' : ''}`} key={complaint.id}>
                  <button
                    type="button"
                    className="admin-complaint-summary"
                    onClick={() => setExpandedComplaintId(expanded ? null : complaint.id)}
                  >
                    <div className="admin-complaint-main">
                      <strong>{complaint.accused_pilot || 'Piloto no especificado'}</strong>
                      <span>{complaint.championship} · {complaint.season} · {complaint.league}</span>
                      <small>{complaint.round_name} · {new Date(complaint.created_at).toLocaleDateString('es-HN')}</small>
                    </div>
                    <span className={`admin-complaint-status ${status}`}>
                      {status === 'pending' ? 'PENDIENTE' : status === 'in_review' ? 'EN REVISIÓN' : status === 'resolved' ? 'RESUELTO' : status === 'dismissed' ? 'DESESTIMADO' : status.toUpperCase()}
                    </span>
                    <span className="admin-complaint-expand">{expanded ? '−' : '+'}</span>
                  </button>

                  {expanded && (
                    <div className="admin-complaint-details">
                      <div className="admin-complaint-meta">
                        <div><span>MINUTO / MOMENTO</span><strong>{complaint.action_minute || 'No indicado'}</strong></div>
                        <div><span>FECHA DE RECEPCIÓN</span><strong>{new Date(complaint.created_at).toLocaleString('es-HN')}</strong></div>
                      </div>
                      <div className="admin-complaint-description">
                        <span>DESCRIPCIÓN DEL RECLAMO</span>
                        <p>{complaint.description || 'Sin descripción.'}</p>
                      </div>
                      {complaint.discord_video_url && (
                        <a className="admin-complaint-evidence-link" href={complaint.discord_video_url} target="_blank" rel="noreferrer">
                          VER VÍDEO DE EVIDENCIA
                        </a>
                      )}
                      {complaint.evidenceUrl && (
                        <a className="admin-complaint-evidence-link" href={complaint.evidenceUrl} target="_blank" rel="noreferrer">
                          VER IMAGEN DE EVIDENCIA
                        </a>
                      )}

                      <label className="admin-resolution-label">
                        RESOLUCIÓN / OBSERVACIONES DE LOS COMISARIOS
                        <textarea
                          value={resolutionDrafts[complaint.id] ?? ''}
                          onChange={event => setResolutionDrafts(current => ({ ...current, [complaint.id]: event.target.value }))}
                          placeholder="Describe la revisión, las pruebas consideradas y la decisión de los comisarios..."
                          rows={5}
                        />
                      </label>

                      <div className="admin-penalty-panel">
                        <h3>SANCIÓN DEPORTIVA</h3>
                        <div className="admin-penalty-fields">
                          <label>
                            PENALIZACIÓN POR TIEMPO (SEGUNDOS)
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={penaltyDrafts[complaint.id]?.penalty_time_seconds ?? 0}
                              onChange={event => setPenaltyDrafts(current => ({
                                ...current,
                                [complaint.id]: {
                                  ...(current[complaint.id] || {}),
                                  penalty_time_seconds: event.target.value
                                }
                              }))}
                            />
                          </label>
                          <label>
                            PENALIZACIÓN POR PUNTOS
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={penaltyDrafts[complaint.id]?.penalty_points ?? 0}
                              onChange={event => setPenaltyDrafts(current => ({
                                ...current,
                                [complaint.id]: {
                                  ...(current[complaint.id] || {}),
                                  penalty_points: event.target.value
                                }
                              }))}
                            />
                          </label>
                          <label>
                            AMONESTACIÓN
                            <select
                              value={penaltyDrafts[complaint.id]?.warning_applied ? 'yes' : 'no'}
                              onChange={event => setPenaltyDrafts(current => ({
                                ...current,
                                [complaint.id]: {
                                  ...(current[complaint.id] || {}),
                                  warning_applied: event.target.value === 'yes'
                                }
                              }))}
                            >
                              <option value="no">NO</option>
                              <option value="yes">SÍ</option>
                            </select>
                          </label>
                        </div>
                      </div>

                      <div className="admin-resolution-actions">
                        <label>
                          ESTADO DEL RECLAMO
                          <select
                            value={status}
                            onChange={event => setComplaintStatusDrafts(current => ({ ...current, [complaint.id]: event.target.value }))}
                          >
                            <option value="pending">Pendiente</option>
                            <option value="in_review">En revisión</option>
                            <option value="resolved">Resuelto</option>
                            <option value="dismissed">Desestimado</option>
                          </select>
                        </label>
                        <div className="admin-complaint-admin-actions" style={{ display: "flex", justifyContent: "flex-end", gap: 12, flexWrap: "wrap", marginTop: 18 }}>
                          <button
                            type="button"
                            className="admin-complaint-delete"
                            style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "12px 18px", border: "1px solid #c83242", borderRadius: 7, background: "#a91f30", color: "#fff", fontWeight: 800, cursor: busy ? "not-allowed" : "pointer" }}
                            disabled={busy}
                            onClick={() => handleDeleteComplaint(complaint)}
                          >
                            <Trash2 size={16} />
                            {busy ? 'PROCESANDO...' : 'ELIMINAR RECLAMO'}
                          </button>
                          <button
                            type="button"
                            className="admin-resolution-save"
                            disabled={busy}
                            onClick={() => handleSaveComplaint(complaint)}
                          >
                            <CheckCircle2 size={16} />
                            {busy ? 'GUARDANDO...' : 'GUARDAR RESOLUCIÓN'}
                          </button>
                        </div>
                      </div>
                      {complaint.resolved_at && (
                        <small className="admin-resolution-date">
                          Última resolución: {new Date(complaint.resolved_at).toLocaleString('es-HN')}
                        </small>
                      )}
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        )}
        </>
        )}

        {commissionerTab === 'bulletins' && (
          <div className="admin-bulletins-manager">
            <div className="admin-bulletin-form">
              <div className="admin-bulletin-form-heading">
                <div>
                  <span className="section-kicker">COMUNICADOS OFICIALES</span>
                  <h3>{editingBulletinId ? 'EDITAR BOLETÍN' : 'REDACTAR NUEVO BOLETÍN'}</h3>
                  <p>Los borradores solo son visibles para administración. Publica cuando el comunicado esté listo.</p>
                </div>
                <FileText size={28} />
              </div>

              {bulletinsError && (
                <div className="admin-error-message">
                  <AlertCircle size={18} />
                  {bulletinsError}
                </div>
              )}

              <div className="admin-bulletin-fields">
                <label>
                  TÍTULO DEL BOLETÍN
                  <input
                    type="text"
                    value={bulletinDraft.title}
                    onChange={event => setBulletinDraft(current => ({ ...current, title: event.target.value }))}
                    placeholder="Ej. Decisiones deportivas · Fecha 1"
                  />
                </label>
                <label>
                  CAMPEONATO
                  <input
                    type="text"
                    value={bulletinDraft.championship}
                    onChange={event => setBulletinDraft(current => ({ ...current, championship: event.target.value }))}
                    placeholder="Nombre del campeonato"
                  />
                </label>
                <label>
                  TEMPORADA
                  <select
                    value={bulletinDraft.season}
                    onChange={event => setBulletinDraft(current => ({
                      ...current,
                      season: event.target.value,
                      round_name: ''
                    }))}
                    disabled={bulletinSeasons.length === 0}
                  >
                    <option value="">
                      {bulletinSeasons.length ? 'SELECCIONA UNA TEMPORADA' : 'NO HAY TEMPORADAS DISPONIBLES'}
                    </option>
                    {bulletinSeasons.map(season => (
                      <option key={season.id} value={season.name}>
                        {`SEASON ${season.season_number} · ${season.name}`}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  FECHA / RONDA
                  <select
                    value={bulletinDraft.round_name}
                    onChange={event => setBulletinDraft(current => ({ ...current, round_name: event.target.value }))}
                    disabled={!bulletinDraft.season || bulletinRoundsLoading}
                  >
                    <option value="">
                      {bulletinRoundsLoading
                        ? 'CARGANDO FECHAS...'
                        : bulletinDraft.season
                          ? 'SELECCIONA UNA FECHA'
                          : 'SELECCIONA PRIMERO UNA TEMPORADA'}
                    </option>
                    {bulletinRounds.map(round => (
                      <option key={round.value} value={round.value}>
                        {round.label}
                      </option>
                    ))}
                    <option value="Comunicado general">COMUNICADO GENERAL</option>
                  </select>
                </label>
                <div className="admin-bulletin-generate">
                  <button
                    type="button"
                    className="admin-bulletin-secondary"
                    onClick={handleGenerateBulletinContent}
                    disabled={!bulletinDraft.season || !bulletinDraft.round_name || bulletinRoundsLoading || bulletinBusy}
                  >
                    <FileText size={16} /> GENERAR CONTENIDO CON RESOLUCIONES
                  </button>
                  <small>Se incluirán únicamente los reclamos resueltos o desestimados de la temporada y fecha seleccionadas. Podrás revisar y editar el texto antes de guardarlo o publicarlo.</small>
                </div>
                <div className="admin-bulletin-image-field">
                  <label htmlFor="bulletin-thumbnail">MINIATURA DEL BOLETÍN</label>
                  <label className="admin-bulletin-image-upload" htmlFor="bulletin-thumbnail">
                    <ImagePlus size={18} />
                    <span>{bulletinImageFile ? bulletinImageFile.name : bulletinImagePreview ? 'CAMBIAR MINIATURA' : 'SUBIR MINIATURA'}</span>
                  </label>
                  <input
                    id="bulletin-thumbnail"
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/avif"
                    onChange={event => {
                      const file = event.target.files?.[0]
                      if (!file) return
                      if (file.size > 5 * 1024 * 1024) {
                        setBulletinsError('La miniatura no debe superar los 5 MB.')
                        event.target.value = ''
                        return
                      }
                      setBulletinImageFile(file)
                      setBulletinImagePreview(URL.createObjectURL(file))
                      setBulletinsError('')
                    }}
                  />
                  {bulletinImagePreview && (
                    <div className="admin-bulletin-image-preview-wrap">
                      <img src={bulletinImagePreview} alt="Vista previa de la miniatura del boletín" />
                      <button
                        type="button"
                        onClick={() => {
                          setBulletinImageFile(null)
                          setBulletinImagePreview('')
                          setBulletinExistingImageUrl('')
                          const input = document.getElementById('bulletin-thumbnail')
                          if (input) input.value = ''
                        }}
                        disabled={bulletinBusy}
                      >
                        <X size={14} /> QUITAR MINIATURA
                      </button>
                    </div>
                  )}
                  <small>Formato JPG, PNG o WebP. Tamaño máximo: 5 MB. Se mostrará como portada en Noticias e Inicio.</small>
                </div>

                <label className="admin-bulletin-content-field">
                  CONTENIDO DEL COMUNICADO
                  <textarea
                    rows={9}
                    value={bulletinDraft.content}
                    onChange={event => setBulletinDraft(current => ({ ...current, content: event.target.value }))}
                    placeholder="Escribe aquí el comunicado oficial de los comisarios..."
                  />
                </label>

                {bulletinDraft.content.trim() && (
                  <section className="admin-bulletin-preview">
                    <div className="admin-bulletin-preview-heading">
                      <span>VISTA PREVIA</span>
                      <small>Así se organizará el contenido del boletín</small>
                    </div>
                    <div className="admin-bulletin-preview-paper">
                      <div className="admin-bulletin-preview-brand">
                        <span>ORU RACING TEAM</span>
                        <strong>COMUNICADO OFICIAL DE COMISARIOS</strong>
                      </div>
                      {bulletinDraft.content.split(/\r?\n/).map((line, index) => {
                        const trimmedLine = line.trim()
                        const normalizedLine = trimmedLine.toLocaleUpperCase('es')
                        if (!trimmedLine) {
                          return <div className="admin-bulletin-preview-space" key={`space-${index}`} />
                        }
                        if (normalizedLine === 'DECISIONES DEPORTIVAS' || normalizedLine === 'COMUNICADO') {
                          return (
                            <h4 className="admin-bulletin-preview-section-title" key={`heading-${index}`}>
                              {trimmedLine}
                            </h4>
                          )
                        }
                        if (/^CASO\s+\d+/i.test(trimmedLine)) {
                          return (
                            <h5 className="admin-bulletin-preview-case-title" key={`case-${index}`}>
                              {trimmedLine}
                            </h5>
                          )
                        }
                        if (/^[-•]\s*/.test(trimmedLine)) {
                          const itemText = trimmedLine.replace(/^[-•]\s*/, '')
                          const separatorIndex = itemText.indexOf(':')
                          return (
                            <p className="admin-bulletin-preview-item" key={`item-${index}`}>
                              {separatorIndex > -1 ? (
                                <>
                                  <strong>{itemText.slice(0, separatorIndex + 1)}</strong>
                                  {itemText.slice(separatorIndex + 1)}
                                </>
                              ) : itemText}
                            </p>
                          )
                        }
                        return <p className="admin-bulletin-preview-paragraph" key={`line-${index}`}>{trimmedLine}</p>
                      })}
                    </div>
                  </section>
                )}
              </div>

              <div className="admin-bulletin-form-actions">
                {editingBulletinId && (
                  <button type="button" className="admin-bulletin-secondary" onClick={resetBulletinDraft} disabled={bulletinBusy}>
                    CANCELAR EDICIÓN
                  </button>
                )}
                <button type="button" className="admin-bulletin-secondary" onClick={() => handleSaveBulletin('draft')} disabled={bulletinBusy}>
                  <Save size={16} /> {bulletinBusy ? 'GUARDANDO...' : 'GUARDAR BORRADOR'}
                </button>
                <button type="button" className="admin-bulletin-publish" onClick={() => handleSaveBulletin('published')} disabled={bulletinBusy}>
                  <Send size={16} /> {bulletinBusy ? 'PROCESANDO...' : 'PUBLICAR BOLETÍN'}
                </button>
              </div>
            </div>

            <div className="admin-bulletins-history">
              <div className="admin-section-heading">
                <h2>HISTORIAL DE BOLETINES</h2>
                <span>{bulletins.length} REGISTROS</span>
              </div>
              {bulletinsError && (
                <div className="admin-error-message"><AlertCircle size={18} />{bulletinsError}</div>
              )}
              {bulletins.length === 0 ? (
                <div className="admin-empty-state">Todavía no hay boletines creados.</div>
              ) : (
                <div className="admin-bulletins-list">
                  {bulletins.map(bulletin => (
                    <article className="admin-bulletin-card" key={bulletin.id}>
                      <div className="admin-bulletin-card-main">
                        <span className={`admin-bulletin-status ${bulletin.status}`}>
                          {bulletin.status === 'published' ? 'PUBLICADO' : 'BORRADOR'}
                        </span>
                        <h3>BOLETÍN N.º {String(bulletin.bulletin_number || bulletin.id).padStart(3, '0')} · {bulletin.title}</h3>
                        <p>{bulletin.championship} · {bulletin.season}{bulletin.round_name ? ` · ${bulletin.round_name}` : ''}</p>
                        <small>{bulletin.published_at ? `Publicado: ${new Date(bulletin.published_at).toLocaleString('es-HN')}` : `Creado: ${new Date(bulletin.created_at).toLocaleString('es-HN')}`}</small>
                      </div>
                      <div className="admin-bulletin-card-actions">
                        <button type="button" onClick={() => handleEditBulletin(bulletin)} disabled={bulletinBusy}>
                          <Pencil size={15} /> EDITAR
                        </button>
                        <button type="button" className="delete" onClick={() => handleDeleteBulletin(bulletin)} disabled={bulletinBusy}>
                          <Trash2 size={15} /> ELIMINAR
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>
      )}

      {activeAdminSection === 'requests' && selectedPhoto && (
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

      {activeAdminSection === 'requests' && (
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
      )}
    </div>
  )
}

export default AdminRequests
