
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  UserRound,
  Trophy,
  Flag,
  CalendarDays,
  Medal,
  History,
  Settings,
  LogOut,
  Users,
  ChevronRight,
  Pencil,
  X
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import './MiCuenta.css'

// Comprime imágenes en el navegador a WebP, con un máximo de 800 px por lado.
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

function MiCuenta() {
  const navigate = useNavigate()

  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [driver, setDriver] = useState(null)
  const [history, setHistory] = useState([])
const [raceResults, setRaceResults] = useState([])
const [availableDrivers, setAvailableDrivers] = useState([])
const [claimRequests, setClaimRequests] = useState([])
const [requestMode, setRequestMode] = useState(null)
const [selectedDriverId, setSelectedDriverId] = useState('')
const [requestedName, setRequestedName] = useState('')
const [requestedCountry, setRequestedCountry] = useState('')
const [requestedPsnId, setRequestedPsnId] = useState('')
const [requestedGt7Id, setRequestedGt7Id] = useState('')
const [requestedPhoto, setRequestedPhoto] = useState(null)
const [requestedPhotoPreview, setRequestedPhotoPreview] = useState('')
const [submittingRequest, setSubmittingRequest] = useState(false)
const [requestMessage, setRequestMessage] = useState('')
const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)
  const [activeMobileSection, setActiveMobileSection] = useState('perfil')
  const [isEditingDriver, setIsEditingDriver] = useState(false)
  const [driverForm, setDriverForm] = useState({ name: '', country: '', psn_id: '', gt7_id: '' })
  const [savingDriver, setSavingDriver] = useState(false)
  const [driverEditMessage, setDriverEditMessage] = useState('')
  const [complaints, setComplaints] = useState([])
  const [deletingComplaintId, setDeletingComplaintId] = useState(null)
  const [openComplaintDropdown, setOpenComplaintDropdown] = useState('')
const [complaintFormOpen, setComplaintFormOpen] = useState(false)
const [submittingComplaint, setSubmittingComplaint] = useState(false)
const [complaintMessage, setComplaintMessage] = useState('')
const [complaintEvidence, setComplaintEvidence] = useState(null)
const [complaintSeasons, setComplaintSeasons] = useState([])
const [complaintLeagues, setComplaintLeagues] = useState([])
const [complaintRounds, setComplaintRounds] = useState([])
const [complaintPilots, setComplaintPilots] = useState([])

const [selectedSeasonId, setSelectedSeasonId] = useState('')
const [selectedDivisionId, setSelectedDivisionId] = useState('')
const [selectedRaceId, setSelectedRaceId] = useState('')

const [loadingComplaintOptions, setLoadingComplaintOptions] = useState(false)

const [complaintForm, setComplaintForm] = useState({
  championship: 'ORU Racing Team',
  season: '',
  round_name: '',
  league: '',
  accused_pilot: '',
  action_minute: '',
  description: '',
  discord_video_url: ''
})
useEffect(() => {
  async function loadComplaintSeasons() {
    const { data, error } = await supabase
      .from('seasons')
      .select('id, name, season_number')
      .order('season_number', { ascending: false })

    if (error) {
      console.error('Error cargando temporadas para reclamos:', error)
      return
    }

    setComplaintSeasons(data || [])
  }

  loadComplaintSeasons()
}, [])

useEffect(() => {
  let active = true

  async function loadComplaintLeagues() {
    setComplaintLeagues([])
    setComplaintRounds([])
    setComplaintPilots([])
    setSelectedDivisionId('')
    setSelectedRaceId('')

    if (!selectedSeasonId) return

    setLoadingComplaintOptions(true)

    try {
      const { data: races, error: racesError } = await supabase
        .from('races')
        .select('id, season_id, division_id')
        .eq('season_id', selectedSeasonId)

      if (racesError) throw racesError

      const divisionIds = [
        ...new Set(
          (races || [])
            .map(race => race.division_id)
            .filter(Boolean)
        )
      ]

      if (!divisionIds.length) {
        console.warn('Esta temporada no tiene divisiones asociadas.')
        return
      }

      const { data: divisions, error: divisionsError } = await supabase
        .from('divisions')
        .select('id, name')
        .in('id', divisionIds)
        .order('name')

      if (divisionsError) throw divisionsError

      if (active) {
        setComplaintLeagues(divisions || [])
      }

    } catch (error) {
      console.error('ERROR CARGANDO LIGAS:', error)
    } finally {
      if (active) {
        setLoadingComplaintOptions(false)
      }
    }
  }

  loadComplaintLeagues()

  return () => {
    active = false
  }
}, [selectedSeasonId])

useEffect(() => {
  let active = true

  async function loadComplaintRounds() {
    setComplaintRounds([])
    setSelectedRaceId('')
    setComplaintPilots([])

    if (!selectedSeasonId || !selectedDivisionId) return

    setLoadingComplaintOptions(true)

    try {
      const { data: races, error: racesError } = await supabase
        .from('races')
        .select('id, round_number, circuits(name)')
        .eq('season_id', selectedSeasonId)
        .eq('division_id', selectedDivisionId)
        .order('round_number', { ascending: true })

      if (racesError) throw racesError

      if (active) {
        setComplaintRounds(races || [])
      }
    } catch (error) {
      console.error('Error cargando fechas del reclamo:', error)
      if (active) setComplaintRounds([])
    } finally {
      if (active) setLoadingComplaintOptions(false)
    }
  }

  loadComplaintRounds()

  return () => {
    active = false
  }
}, [selectedSeasonId, selectedDivisionId])

useEffect(() => {
  async function loadComplaintPilots() {
    setComplaintPilots([])

    if (!selectedRaceId) return

    setLoadingComplaintOptions(true)

    try {
      const { data: results, error: resultsError } = await supabase
        .from('race_results')
        .select('driver_id')
        .eq('race_id', selectedRaceId)

      if (resultsError) throw resultsError

      const driverIds = [
        ...new Set((results || []).map(result => result.driver_id).filter(Boolean))
      ]

      if (!driverIds.length) {
        setComplaintPilots([])
        return
      }

      const { data: pilots, error: pilotsError } = await supabase
        .from('drivers')
        .select('id, name, photo_path')
        .in('id', driverIds)
        .order('name')

      if (pilotsError) throw pilotsError

      setComplaintPilots(pilots || [])
    } catch (error) {
      console.error('Error cargando pilotos participantes:', error)
    } finally {
      setLoadingComplaintOptions(false)
    }
  }

  loadComplaintPilots()
}, [selectedRaceId])
  useEffect(() => {
    let active = true

    async function loadAccount() {
      setLoading(true)
      setError('')

      const { data: authData, error: authError } =
        await supabase.auth.getUser()

      if (authError || !authData.user) {
        if (active) {
          setUser(null)
          setLoading(false)
        }
        return
      }

      const currentUser = authData.user

      const [
        { data: profileData, error: profileError },
        { data: driverData, error: driverError }
      ] = await Promise.all([
        supabase
          .from('profiles')
          .select('display_name, role')
          .eq('id', currentUser.id)
          .maybeSingle(),

        supabase
          .from('drivers')
          .select('id, name, country, photo_path, psn_id, gt7_id, is_active')
          .eq('discord_user_id', currentUser.id)
          .maybeSingle()
      ])

      if (!active) return

      setUser(currentUser)
      setProfile(profileData)
      setDriver(driverData)

      const { data: complaintData, error: complaintError } = await supabase
  .from('race_complaints')
  .select(`
    id,
    championship,
    season,
    round_name,
    league,
    accused_pilot,
    action_minute,
    description,
    evidence_image_path,
    discord_video_url,
    status,
    resolution,
    penalty_time_seconds,
    penalty_points,
    warning_applied,
    resolved_at,
    created_at,
    updated_at
  `)
  .eq('submitted_by', currentUser.id)
  .order('created_at', { ascending: false })

if (!active) return

if (complaintError) {
  console.error('Error cargando reclamos:', complaintError)
} else {
  setComplaints(complaintData || [])
}
      // Cargar solicitudes realizadas por este usuario
const { data: requests, error: requestsError } = await supabase
  .from('driver_claim_requests')
  .select('id, driver_id, request_type, requested_name, requested_country, requested_psn_id, requested_gt7_id, requested_photo_path, status, created_at, admin_notes')
  .eq('user_id', currentUser.id)
  .order('created_at', { ascending: false })

if (!active) return

if (requestsError) {
  console.error('Error cargando solicitudes:', requestsError)
} else {
  setClaimRequests(requests || [])
}

// Si todavía no tiene piloto, buscar pilotos disponibles
if (!driverData) {
  const { data: available, error: availableError } = await supabase
    .from('drivers')
    .select('id, name, country, psn_id')
    .eq('is_active', true)
    .is('discord_user_id', null)
    .order('name', { ascending: true })

  if (!active) return

  if (availableError) {
    console.error('Error buscando pilotos disponibles:', availableError)
  } else {
    const pendingDriverIds = new Set(
      (requests || [])
        .filter(request => request.status === 'pending' && request.driver_id)
        .map(request => request.driver_id)
    )

    setAvailableDrivers(
      (available || []).filter(item => !pendingDriverIds.has(item.id))
    )
  }
}

      if (profileError) {
        console.error('Error cargando perfil:', profileError)
      }

      if (driverError) {
        console.error('Error buscando piloto:', driverError)
        setError('No se pudo consultar la vinculación del piloto.')
      }

      if (driverData) {
        // Los resultados se consultan por driver_id para incluir titulares,
        // relevos, reservas y reemplazos manuales.
        const { data: rawResults, error: resultsError } = await supabase
          .from('race_results')
          .select('*')
          .eq('driver_id', driverData.id)

        if (!active) return

        if (resultsError) {
          console.error('Error cargando resultados del piloto:', resultsError)
          setError('No se pudieron cargar tus resultados deportivos.')
          setRaceResults([])
          setHistory([])
        } else if (rawResults?.length) {
          const raceIds = [...new Set(rawResults.map(item => item.race_id).filter(Boolean))]
          const { data: races, error: racesError } = await supabase
            .from('races')
            .select('*, circuits ( name )')
            .in('id', raceIds)

          if (!active) return
          if (racesError) {
            console.error('Error relacionando carreras y temporadas:', racesError)
            setError('Se encontraron resultados, pero no se pudieron relacionar con sus temporadas.')
            setRaceResults(rawResults)
            setHistory([])
          } else {
            const raceMap = new Map((races || []).map(item => [item.id, item]))
            const seasonIds = [...new Set((races || []).map(item => item.season_id).filter(Boolean))]
            const divisionIds = [...new Set((races || []).map(item => item.division_id).filter(Boolean))]
            const teamIds = [...new Set(rawResults.map(item => item.team_id).filter(Boolean))]

            const [seasonsResponse, divisionsResponse, teamsResponse, standingsResponse, allSeasonRacesResponse] = await Promise.all([
              seasonIds.length
                ? supabase.from('seasons').select('id, name, season_number').in('id', seasonIds)
                : Promise.resolve({ data: [], error: null }),
              divisionIds.length
                ? supabase.from('divisions').select('id, name').in('id', divisionIds)
                : Promise.resolve({ data: [], error: null }),
              teamIds.length
                ? supabase.from('teams').select('id, name').in('id', teamIds)
                : Promise.resolve({ data: [], error: null }),
              supabase.from('season_final_driver_standings')
                .select('season_id, division_id, driver_id, team_id, position, points')
                .in('season_id', seasonIds),
              seasonIds.length
                ? supabase.from('races')
                    .select('id, season_id, division_id')
                    .in('season_id', seasonIds)
                : Promise.resolve({ data: [], error: null })
            ])

            if (!active) return
            const seasons = seasonsResponse.data || []
            const divisions = divisionsResponse.data || []
            const teams = teamsResponse.data || []
            const standings = standingsResponse.data || []
            const allSeasonRaces = allSeasonRacesResponse.data || []
            const allSeasonRaceIds = allSeasonRaces.map(item => item.id).filter(Boolean)
            const { data: allSeasonRaceResultsData, error: allSeasonRaceResultsError } = allSeasonRaceIds.length
              ? await supabase.from('race_results')
                  .select('race_id, driver_id, driver_points, points_awarded, status')
                  .in('race_id', allSeasonRaceIds)
              : { data: [], error: null }
            if (allSeasonRaceResultsError) {
              console.error('No se pudo calcular la posición provisional:', allSeasonRaceResultsError)
            }
            const allSeasonRaceResults = allSeasonRaceResultsData || []
            const allSeasonRaceMap = new Map(allSeasonRaces.map(item => [item.id, item]))

            const enrichedResults = rawResults.map(result => {
              const race = raceMap.get(result.race_id) || {}
              const season = seasons.find(item => item.id === race.season_id) || null
              const division = divisions.find(item => item.id === race.division_id) || null
              const team = teams.find(item => item.id === result.team_id) || null
              return { ...result, race, season, division, team }
            }).sort((a, b) => {
              const aDate = new Date(a.race?.race_date || a.race?.scheduled_at || a.created_at || 0).getTime()
              const bDate = new Date(b.race?.race_date || b.race?.scheduled_at || b.created_at || 0).getTime()
              return bDate - aDate
            })

            setRaceResults(enrichedResults)

            // Agrupar actividad por temporada, división y equipo.
            const groups = new Map()
            for (const result of enrichedResults) {
              if (!result.race?.season_id) continue
              const key = `${result.race.season_id}-${result.race.division_id || 'sin-division'}-${result.team_id || 'sin-equipo'}`
              if (!groups.has(key)) {
                const standing = standings.find(item =>
                  item.season_id === result.race.season_id &&
                  item.division_id === result.race.division_id &&
                  item.driver_id === driverData.id
                )
                // Si no existe una clasificación final publicada, calcular
                // la posición provisional sumando los puntos de todos los pilotos
                // de esa temporada y división.
                const pointsByDriver = new Map()
                for (const row of allSeasonRaceResults) {
                  const rowRace = allSeasonRaceMap.get(row.race_id)
                  if (!rowRace || rowRace.season_id !== result.race.season_id ||
                      rowRace.division_id !== result.race.division_id || !row.driver_id) continue
                  const currentPoints = pointsByDriver.get(row.driver_id) || 0
                  pointsByDriver.set(
                    row.driver_id,
                    currentPoints + Number(row.driver_points ?? row.points_awarded ?? 0)
                  )
                }
                const provisionalRanking = [...pointsByDriver.entries()]
                  .sort((a, b) => b[1] - a[1])
                const provisionalPosition = provisionalRanking.findIndex(([id]) => id === driverData.id) + 1
                groups.set(key, {
                  season_id: result.race.season_id,
                  division_id: result.race.division_id || null,
                  team_id: result.team_id || null,
                  season: result.season,
                  division: result.division,
                  team: result.team,
                  position: standing?.position ?? (provisionalPosition > 0 ? provisionalPosition : null),
                  points: 0,
                  races_count: 0
                })
              }
              const group = groups.get(key)
              group.points += Number(result.driver_points ?? result.points_awarded ?? 0)
              if (result.status !== 'dns') group.races_count += 1
            }

            setHistory([...groups.values()].sort((a, b) =>
              Number(b.season?.season_number || 0) - Number(a.season?.season_number || 0)
            ))
          }
        } else {
          setRaceResults([])
          setHistory([])
        }
      }

      if (active) setLoading(false)
    }

    loadAccount()

    return () => {
      active = false
    }
  }, [])

  async function handleRequestSubmit(event) {
    event.preventDefault()
    if (submittingRequest || !user) return

    setRequestMessage('')

    if (claimRequests.some(request => request.status === 'pending')) {
      setRequestMessage('Ya tienes una solicitud pendiente de revisión.')
      return
    }
    if (requestMode === 'claim' && !selectedDriverId) {
      setRequestMessage('Selecciona un piloto.')
      return
    }
    if (requestMode === 'new' && !requestedName.trim()) {
      setRequestMessage('Escribe el nombre del piloto.')
      return
    }

    setSubmittingRequest(true)
    let uploadedPhotoPath = null

    try {
      if (requestMode === 'new' && requestedPhoto) {
        const compressedPhoto = await compressPilotPhoto(requestedPhoto)
        uploadedPhotoPath = `pilots/pending-${user.id}-${Date.now()}.webp`
        const { error: uploadError } = await supabase.storage
          .from('oru-assets')
          .upload(uploadedPhotoPath, compressedPhoto, {
            contentType: 'image/webp',
            cacheControl: '31536000',
            upsert: false
          })
        if (uploadError) throw uploadError
      }

      const requestData = {
        user_id: user.id,
        driver_id: requestMode === 'claim' ? selectedDriverId : null,
        request_type: requestMode,
        requested_name: requestMode === 'new' ? requestedName.trim() : null,
        requested_country: requestMode === 'new' ? requestedCountry.trim() || null : null,
        requested_psn_id: requestMode === 'new' ? requestedPsnId.trim() || null : null,
        requested_gt7_id: requestMode === 'new' ? requestedGt7Id.trim() || null : null,
        requested_photo_path: requestMode === 'new' ? uploadedPhotoPath : null,
        status: 'pending'
      }

      const { error: insertError } = await supabase
  .from('driver_claim_requests')
  .insert(requestData)

console.log('MODO DE SOLICITUD:', requestMode)
console.log('DATOS DE SOLICITUD:', requestData)
console.log('DETALLE SUPABASE:', insertError)

if (insertError) throw insertError

const { data: updatedRequests, error: reloadError } = await supabase
  .from('driver_claim_requests')
  .select('id, driver_id, request_type, requested_name, requested_country, requested_psn_id, requested_gt7_id, requested_photo_path, status, created_at, admin_notes')
  .eq('user_id', user.id)
  .order('created_at', { ascending: false })

if (reloadError) {
  console.error('Solicitud enviada, pero no se pudo actualizar la lista:', reloadError)
} else {
  setClaimRequests(updatedRequests || [])
}
      setSelectedDriverId('')
      setRequestedName('')
      setRequestedCountry('')
      setRequestedPsnId('')
      setRequestedGt7Id('')
      setRequestedPhoto(null)
      setRequestedPhotoPreview(current => { if (current) URL.revokeObjectURL(current); return '' })
      setRequestMode(null)
      setRequestMessage('¡Solicitud enviada correctamente! Está pendiente de revisión.')
    } catch (err) {
      console.error('Error enviando solicitud:', err)
      if (uploadedPhotoPath) {
        await supabase.storage.from('oru-assets').remove([uploadedPhotoPath])
      }
      setRequestMessage(err.message || 'No se pudo enviar la solicitud. Comprueba los datos e inténtalo de nuevo.')
    } finally {
      setSubmittingRequest(false)
    }
  }
  async function handleLogout() {
    if (loggingOut) return

    setLoggingOut(true)

    const { error } = await supabase.auth.signOut()

    if (error) {
      console.error('Error cerrando sesión:', error)
      alert('No se pudo cerrar la sesión.')
      setLoggingOut(false)
      return
    }

    navigate('/')
  }

  async function handleComplaintSubmit(event) {
  event.preventDefault()

  if (submittingComplaint || !user) return

  setComplaintMessage('')

  if (!driver) {
    setComplaintMessage(
      'Primero debes vincular tu perfil deportivo para presentar un reclamo.'
    )
    return
  }

  if (
    !complaintForm.season.trim() ||
    !complaintForm.round_name.trim() ||
    !complaintForm.league.trim() ||
    !complaintForm.accused_pilot.trim() ||
    !complaintForm.description.trim()
  ) {
    setComplaintMessage('Completa todos los campos obligatorios.')
    return
  }

  if (
    complaintForm.discord_video_url.trim() &&
    !/^https:\/\/.+/i.test(complaintForm.discord_video_url.trim())
  ) {
    setComplaintMessage('Introduce un enlace HTTPS válido para el vídeo.')
    return
  }

  if (complaintEvidence && !complaintEvidence.type.startsWith('image/')) {
    setComplaintMessage('La evidencia debe ser una imagen.')
    return
  }

  if (complaintEvidence && complaintEvidence.size > 5 * 1024 * 1024) {
    setComplaintMessage('La imagen no puede superar los 5 MB.')
    return
  }

  setSubmittingComplaint(true)

  let uploadedPath = null

  try {
    if (complaintEvidence) {
      const safeName = complaintEvidence.name
        .replace(/[^a-zA-Z0-9._-]/g, '-')
        .slice(-100)

      uploadedPath = `${user.id}/${Date.now()}-${safeName}`

      const { error: uploadError } = await supabase.storage
        .from('oru-complaint-evidence')
        .upload(uploadedPath, complaintEvidence, {
          contentType: complaintEvidence.type,
          upsert: false
        })

      if (uploadError) throw uploadError
    }

    const complaintData = {
      submitted_by: user.id,
      championship: complaintForm.championship.trim(),
      season: complaintForm.season.trim(),
      round_name: complaintForm.round_name.trim(),
      league: complaintForm.league.trim(),
      accused_pilot: complaintForm.accused_pilot.trim(),
      action_minute: complaintForm.action_minute.trim() || null,
      description: complaintForm.description.trim(),
      evidence_image_path: uploadedPath,
      discord_video_url: complaintForm.discord_video_url.trim() || null,
      status: 'pending'
    }

    const { error: insertError } = await supabase
      .from('race_complaints')
      .insert(complaintData)

    if (insertError) throw insertError

    const { data: updatedComplaints, error: reloadError } = await supabase
      .from('race_complaints')
      .select(`
        id,
        championship,
        season,
        round_name,
        league,
        accused_pilot,
        action_minute,
        description,
        evidence_image_path,
        discord_video_url,
        status,
        created_at,
        updated_at
      `)
      .eq('submitted_by', user.id)
      .order('created_at', { ascending: false })

    if (reloadError) {
      console.error('No se pudo actualizar el historial:', reloadError)
    } else {
      setComplaints(updatedComplaints || [])
    }

    setComplaintForm({
      championship: 'ORU Racing Team',
      season: '',
      round_name: '',
      league: '',
      accused_pilot: '',
      action_minute: '',
      description: '',
      discord_video_url: ''
    })

    setComplaintEvidence(null)
    setComplaintFormOpen(false)
    setComplaintMessage('Tu reclamo fue enviado correctamente y está pendiente de revisión.')

  } catch (err) {
    console.error('Error presentando reclamo:', err)

    if (uploadedPath) {
      await supabase.storage
        .from('oru-complaint-evidence')
        .remove([uploadedPath])
    }

    setComplaintMessage(
      err.message || 'No se pudo enviar el reclamo. Inténtalo nuevamente.'
    )
  } finally {
    setSubmittingComplaint(false)
  }
}

  async function handleDeleteComplaint(complaint) {
    if (!user || deletingComplaintId) return

    // Solo se permite eliminar reclamos que todavía estén pendientes.
    if (complaint.status !== 'pending') {
      setComplaintMessage('Este reclamo ya está en revisión o tiene una resolución y no se puede eliminar.')
      return
    }

    const confirmed = window.confirm(
      `¿Seguro que deseas eliminar el reclamo de ${complaint.round_name}? Esta acción no se puede deshacer.`
    )
    if (!confirmed) return

    setDeletingComplaintId(complaint.id)
    setComplaintMessage('')

    try {
      const { error: deleteError } = await supabase
        .from('race_complaints')
        .delete()
        .eq('id', complaint.id)
        .eq('submitted_by', user.id)

      if (deleteError) throw deleteError

      // La evidencia se elimina después de borrar el registro.
      if (complaint.evidence_image_path) {
        const { error: storageError } = await supabase.storage
          .from('oru-complaint-evidence')
          .remove([complaint.evidence_image_path])

        if (storageError) {
          console.error('El reclamo se eliminó, pero no se pudo borrar su evidencia:', storageError)
        }
      }

      setComplaints(current => current.filter(item => item.id !== complaint.id))
      setComplaintMessage('El reclamo se eliminó correctamente.')
    } catch (err) {
      console.error('Error eliminando reclamo:', err)
      setComplaintMessage(err.message || 'No se pudo eliminar el reclamo. Comprueba los permisos de Supabase.')
    } finally {
      setDeletingComplaintId(null)
    }
  }

  function openDriverEditor() {
    if (!driver) return
    setDriverForm({
      name: driver.name || '',
      country: driver.country || '',
      psn_id: driver.psn_id || '',
      gt7_id: driver.gt7_id || ''
    })
    setDriverEditMessage('')
    setIsEditingDriver(true)
  }

  async function handleDriverProfileSave(event) {
    event.preventDefault()
    if (!driver || !user || savingDriver) return

    if (!driverForm.name.trim()) {
      setDriverEditMessage('El nombre deportivo es obligatorio.')
      return
    }

    if (claimRequests.some(request => request.status === 'pending')) {
      setDriverEditMessage('Ya tienes una solicitud pendiente de revisión. Espera a que sea atendida antes de enviar otra.')
      return
    }

    setSavingDriver(true)
    setDriverEditMessage('')

    try {
      const requestData = {
        user_id: user.id,
        driver_id: driver.id,
        request_type: 'edit',
        requested_name: driverForm.name.trim(),
        requested_country: driverForm.country.trim() || null,
        requested_psn_id: driverForm.psn_id.trim() || null,
        requested_gt7_id: driverForm.gt7_id.trim() || null,
        status: 'pending'
      }

      const { error: insertError } = await supabase
        .from('driver_claim_requests')
        .insert(requestData)

      if (insertError) throw insertError

      const { data: updatedRequests, error: reloadError } = await supabase
        .from('driver_claim_requests')
        .select('id, driver_id, request_type, requested_name, requested_country, requested_psn_id, requested_gt7_id, requested_photo_path, status, created_at, admin_notes')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

      if (reloadError) {
        console.error('Solicitud enviada, pero no se pudo actualizar la lista:', reloadError)
      } else {
        setClaimRequests(updatedRequests || [])
      }
      setIsEditingDriver(false)
      setRequestMessage('¡Solicitud de edición enviada correctamente! Los cambios se aplicarán cuando un administrador la apruebe.')
      setDriverEditMessage('')
    } catch (err) {
      console.error('Error enviando solicitud de edición del perfil:', err)
      setDriverEditMessage(err.message || 'No se pudo enviar la solicitud de cambios.')
    } finally {
      setSavingDriver(false)
    }
  }

  const discordName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.user_metadata?.preferred_username ||
    'Usuario Discord'

  const discordAvatar = user?.user_metadata?.avatar_url

  const seasonCount = new Set(
  history.map(item => item.season_id)
).size

// Estadísticas generales de todas las temporadas
const totalRaces = raceResults.length

const totalVictories = raceResults.filter(
  item => item.status === 'classified' && Number(item.finishing_position) === 1
).length

const totalPodiums = raceResults.filter(
  item => item.status === 'classified' && Number(item.finishing_position) >= 1 && Number(item.finishing_position) <= 3
).length

const totalPoles = raceResults.filter(item => item.is_pole_position === true).length

// Identificar la temporada más reciente
const latestSeasonNumber = history.reduce(
  (latest, item) => Math.max(
    latest,
    Number(item.season?.season_number || 0)
  ),
  0
)

const latestSeasonHistory = history.filter(
  item => Number(item.season?.season_number) === latestSeasonNumber
)

const latestHistory = latestSeasonHistory[0]

// Puntos correspondientes únicamente a la última temporada
const latestSeasonPoints = latestSeasonHistory.reduce(
  (total, item) => total + Number(item.points || 0),
  0
)

// Mejor posición registrada en esa temporada
const latestSeasonPositions = latestSeasonHistory
  .map(item => Number(item.position))
  .filter(position => Number.isFinite(position) && position > 0)

const latestSeasonPosition = latestSeasonPositions.length
  ? Math.min(...latestSeasonPositions)
  : null

// Solicitud de registro pendiente: se recupera desde Supabase y persiste al recargar.
const pendingNewDriverRequest = claimRequests.find(
  request =>
    request.status === 'pending' &&
    (
      request.request_type === 'new' ||
      (!request.driver_id && request.requested_name)
    )
)

  if (loading) {
    return (
      <div className="mi-cuenta-page">
        <div className="account-loading">
          CARGANDO TU CUENTA...
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="mi-cuenta-page">
        <div className="account-message">
          <h1>MI CUENTA</h1>
          <p>Debes iniciar sesión con Discord para acceder a tu perfil.</p>
          <button onClick={() => navigate('/')}>
            VOLVER AL INICIO
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="mi-cuenta-page">
      <div className="account-container">

        {/* ENCABEZADO */}

        <div className="account-heading">
          
          <div className="account-heading-status">
            <span className="account-online-dot"></span>
            SESIÓN ACTIVA
          </div>
        </div>

        {error && (
          <div className="account-error">{error}</div>
        )}

        {/* DISTRIBUCIÓN PRINCIPAL */}

        <div className={`account-dashboard mobile-section-${activeMobileSection}`}>

          {/* CABECERA DE PILOTO: IDENTIDAD DISCORD + PERFIL DEPORTIVO */}

          <section className="account-panel account-profile-hero" data-mobile-section="perfil">
            <div className="account-profile-hero-kicker">
              <span></span>
              <span className="account-profile-hero-status">
                <span className="account-online-dot"></span>
                CUENTA CONECTADA
              </span>
            </div>

            <div className="account-profile-hero-main">
              <div className="account-hero-driver-photo-wrap">
                {driver?.photo_path ? (
                  <img
                    src={
                      driver.photo_path.startsWith('http')
                        ? driver.photo_path
                        : supabase.storage
                            .from('oru-assets')
                            .getPublicUrl(driver.photo_path).data.publicUrl
                    }
                    alt={driver.name}
                    className="account-hero-driver-photo"
                  />
                ) : (
                  <div className="account-hero-driver-placeholder">
                    <UserRound size={42} />
                  </div>
                )}
              </div>

              <div className="account-hero-driver-info">
                <span className="account-label">PERFIL DE PILOTO</span>
                <h2>{driver?.name || 'PILOTO SIN VINCULAR'}</h2>
                {driver ? (
                  <>
                    <div className="account-hero-details">
                      <span><Flag size={14} /> {driver.country || 'País no registrado'}</span>
                      <span><Users size={14} /> PSN: {driver.psn_id || 'No registrado'}</span>
                       <span><Users size={14} /> GT7 ID: {driver.gt7_id || 'No registrado'}</span>
                    </div>
                    <span className="account-linked-status">PILOTO VINCULADO</span>
                    <button
                      type="button"
                      className="account-edit-driver-button"
                      onClick={openDriverEditor}
                    >
                      <Pencil size={15} />
                      EDITAR MI PERFIL
                    </button>
                  </>
                ) : (
                  <>
                    <p className="account-hero-unlinked-copy">
                      Reclama tu piloto actual o solicita crear un nuevo perfil deportivo. Ambas opciones requieren aprobación administrativa.
                    </p>
                    <span className="account-pending-status">SIN VINCULACIÓN</span>
                  </>
                )}
              </div>

              <div className="account-hero-discord">
                <div className="account-hero-discord-avatar">
                  {discordAvatar ? (
                    <img src={discordAvatar} alt="Avatar de Discord" />
                  ) : (
                    <span>{discordName.charAt(0).toUpperCase()}</span>
                  )}
                </div>
                <div className="account-hero-discord-info">
                  <span className="account-label">CUENTA DE DISCORD</span>
                  <strong>{discordName}</strong>
                  <small>{user.email || 'Correo no disponible'}</small>
                  <span className="account-role">{profile?.role || 'member'}</span>
                </div>
              </div>
            </div>
          </section>

          <section
  className="account-panel account-complaints-panel"
  data-mobile-section="reclamos"
>
  <div className="account-panel-heading">
    <div>
      <span>08 / COMISARIOS DEPORTIVOS</span>
      <h2>RECLAMOS DEPORTIVOS.</h2>
    </div>
    <Flag size={20} />
  </div>

  <p className="account-complaints-intro">
    Presenta una reclamación sobre una acción ocurrida durante una competición.
    Incluye la información de la carrera y las pruebas disponibles para que
    los comisarios puedan revisarla.
  </p>

  {!driver && (
    <div className="account-complaints-notice">
      Debes tener un piloto vinculado a tu cuenta de Discord para presentar
      reclamos deportivos.
    </div>
  )}

  {driver && (
    <div className="account-complaints-reporter">
      <span>RECLAMANTE IDENTIFICADO</span>
      <strong>{driver.name}</strong>
      <small>Este piloto se asociará automáticamente al reclamo.</small>
    </div>
  )}

  {driver && (
    <button
      type="button"
      className="account-action-button account-action-primary"
      onClick={() => {
        setComplaintFormOpen(current => !current)
        setComplaintMessage('')
      }}
    >
      {complaintFormOpen ? 'CANCELAR RECLAMO' : '+ PRESENTAR NUEVO RECLAMO'}
    </button>
  )}

  {complaintMessage && (
    <p className="account-complaint-message" role="status">
      {complaintMessage}
    </p>
  )}

  {complaintFormOpen && driver && (
    <form
      className="account-complaint-form"
      onSubmit={handleComplaintSubmit}
    >
      <label>
        CAMPEONATO *
        <input
          value={complaintForm.championship}
          onChange={event =>
            setComplaintForm(current => ({
              ...current,
              championship: event.target.value
            }))
          }
          required
        />
      </label>

      <div className="account-complaint-grid">
        
{/* TEMPORADA */}
<label className="account-custom-field">
  TEMPORADA *
  <div className="account-custom-select">
    <button
      type="button"
      className={`account-custom-trigger ${openComplaintDropdown === 'season' ? 'is-open' : ''}`}
      onClick={() => setOpenComplaintDropdown(openComplaintDropdown === 'season' ? '' : 'season')}
    >
      <span>{complaintSeasons.find(s => String(s.id) === String(selectedSeasonId))?.name || 'Seleccionar temporada...'}</span>
      <span className="account-custom-chevron">⌄</span>
    </button>

    {openComplaintDropdown === 'season' && (
      <div className="account-custom-menu">
        {complaintSeasons.map(season => (
          <button
            type="button"
            key={season.id}
            className={`account-custom-option ${String(selectedSeasonId) === String(season.id) ? 'selected' : ''}`}
            onClick={() => {
              const id = String(season.id)
              setSelectedSeasonId(id)
              setSelectedDivisionId('')
              setSelectedRaceId('')
              setComplaintLeagues([])
              setComplaintRounds([])
              setComplaintPilots([])

              setComplaintForm(current => ({
                ...current,
                season: season.name || `Temporada ${season.season_number}`,
                league: '',
                round_name: '',
                accused_pilot: ''
              }))

              setOpenComplaintDropdown('')
            }}
          >
            <span className="account-option-icon">🏆</span>
            <span>{season.name || `Temporada ${season.season_number}`}</span>
          </button>
        ))}
      </div>
    )}
  </div>
</label>

{/* LIGA */}
<label className="account-custom-field">
  LIGA *
  <div className="account-custom-select">
    <button
      type="button"
      disabled={!selectedSeasonId || loadingComplaintOptions}
      className={`account-custom-trigger ${openComplaintDropdown === 'league' ? 'is-open' : ''}`}
      onClick={() => setOpenComplaintDropdown(openComplaintDropdown === 'league' ? '' : 'league')}
    >
      <span>{complaintLeagues.find(l => String(l.id) === String(selectedDivisionId))?.name || 'Seleccionar liga...'}</span>
      <span className="account-custom-chevron">⌄</span>
    </button>

    {openComplaintDropdown === 'league' && (
      <div className="account-custom-menu">
        {complaintLeagues.map(league => (
          <button
            type="button"
            key={league.id}
            className={`account-custom-option ${String(selectedDivisionId) === String(league.id) ? 'selected' : ''}`}
            onClick={() => {
              setSelectedDivisionId(String(league.id))
              setSelectedRaceId('')
              setComplaintForm(current => ({
                ...current,
                league: league.name,
                round_name: '',
                accused_pilot: ''
              }))
              setOpenComplaintDropdown('')
            }}
          >
            <span className="account-option-icon">🏁</span>
            <span>{league.name}</span>
          </button>
        ))}
      </div>
    )}
  </div>
</label>

{/* FECHA / RONDA */}
<label className="account-custom-field">
  FECHA / RONDA *
  <div className="account-custom-select">
    <button
      type="button"
      disabled={!selectedDivisionId || loadingComplaintOptions}
      className={`account-custom-trigger ${openComplaintDropdown === 'round' ? 'is-open' : ''}`}
      onClick={() => setOpenComplaintDropdown(openComplaintDropdown === 'round' ? '' : 'round')}
    >
      <span>
        {complaintRounds.find(r => String(r.id) === String(selectedRaceId))
          ? `Fecha ${complaintRounds.find(r => String(r.id) === String(selectedRaceId)).round_number} - ${complaintRounds.find(r => String(r.id) === String(selectedRaceId)).circuits?.name || 'Circuito'}`
          : 'Seleccionar fecha...'}
      </span>
      <span className="account-custom-chevron">⌄</span>
    </button>

    {openComplaintDropdown === 'round' && (
      <div className="account-custom-menu">
        {complaintRounds.map(race => (
          <button
            type="button"
            key={race.id}
            className={`account-custom-option ${String(selectedRaceId) === String(race.id) ? 'selected' : ''}`}
            onClick={() => {
              const roundLabel = `Fecha ${race.round_number ?? ''}${race.circuits?.name ? ` - ${race.circuits.name}` : ''}`
              setSelectedRaceId(String(race.id))
              setComplaintForm(current => ({
                ...current,
                round_name: roundLabel,
                accused_pilot: ''
              }))
              setOpenComplaintDropdown('')
            }}
          >
            <span className="account-option-icon">📍</span>
            <span>
              <strong>Fecha {race.round_number}</strong>
              <small>{race.circuits?.name || 'Circuito'}</small>
            </span>
          </button>
        ))}
      </div>
    )}
  </div>
</label>

{/* PILOTO ACUSADO */}
<label className="account-custom-field">
  PILOTO ACUSADO *
  <div className="account-custom-select">
    <button
      type="button"
      disabled={!selectedRaceId || loadingComplaintOptions}
      className={`account-custom-trigger account-pilot-trigger ${openComplaintDropdown === 'pilot' ? 'is-open' : ''}`}
      onClick={() => setOpenComplaintDropdown(openComplaintDropdown === 'pilot' ? '' : 'pilot')}
    >
      {(() => {
        const selectedPilot = complaintPilots.find(
          p => p.name === complaintForm.accused_pilot
        )

        return selectedPilot ? (
          <>
            {selectedPilot.photo_path ? (
              <img
                className="account-pilot-avatar"
                src={selectedPilot.photo_path.startsWith('http')
                  ? selectedPilot.photo_path
                  : supabase.storage.from('oru-assets').getPublicUrl(selectedPilot.photo_path).data.publicUrl}
                alt={selectedPilot.name}
              />
            ) : (
              <span className="account-pilot-avatar account-pilot-placeholder">👤</span>
            )}
            <span>{selectedPilot.name}</span>
          </>
        ) : (
          <span>Seleccionar piloto...</span>
        )
      })()}
      <span className="account-custom-chevron">⌄</span>
    </button>

    {openComplaintDropdown === 'pilot' && (
      <div className="account-custom-menu account-pilot-menu">
        {complaintPilots
          .filter(pilot => pilot.id !== driver?.id)
          .map(pilot => (
            <button
              type="button"
              key={pilot.id}
              className={`account-custom-option account-pilot-option ${complaintForm.accused_pilot === pilot.name ? 'selected' : ''}`}
              onClick={() => {
                setComplaintForm(current => ({
                  ...current,
                  accused_pilot: pilot.name
                }))
                setOpenComplaintDropdown('')
              }}
            >
              {pilot.photo_path ? (
                <img
                  className="account-pilot-avatar"
                  src={pilot.photo_path.startsWith('http')
                    ? pilot.photo_path
                    : supabase.storage.from('oru-assets').getPublicUrl(pilot.photo_path).data.publicUrl}
                  alt={pilot.name}
                />
              ) : (
                <span className="account-pilot-avatar account-pilot-placeholder">👤</span>
              )}
              <span>{pilot.name}</span>
              {complaintForm.accused_pilot === pilot.name && (
                <span className="account-pilot-check">✓</span>
              )}
            </button>
          ))}
      </div>
    )}
  </div>
</label>


        <label>
          MINUTO DE LA ACCIÓN
          <input
            placeholder="Ej. 12:35"
            value={complaintForm.action_minute}
            onChange={event =>
              setComplaintForm(current => ({
                ...current,
                action_minute: event.target.value
              }))
            }
          />
        </label>
      </div>

      <label>
        DESCRIPCIÓN DE LO OCURRIDO *
        <textarea
          rows={5}
          placeholder="Describe la acción y explica el motivo del reclamo..."
          value={complaintForm.description}
          onChange={event =>
            setComplaintForm(current => ({
              ...current,
              description: event.target.value
            }))
          }
          required
        />
      </label>

      <label>
        FOTOGRAFÍA DE EVIDENCIA
        <input
          type="file"
          accept="image/*"
          onChange={event =>
            setComplaintEvidence(event.target.files?.[0] || null)
          }
        />
        <small>Imagen opcional. Máximo 5 MB.</small>
      </label>

      {complaintEvidence && (
        <p className="account-complaint-file">
          Evidencia seleccionada: {complaintEvidence.name}
        </p>
      )}

      <label>
        ENLACE AL VÍDEO DE DISCORD
        <input
          type="url"
          placeholder="https://discord.com/..."
          value={complaintForm.discord_video_url}
          onChange={event =>
            setComplaintForm(current => ({
              ...current,
              discord_video_url: event.target.value
            }))
          }
        />
      </label>

      <div className="account-complaint-actions">
        <button
          type="button"
          className="account-action-button account-action-secondary"
          onClick={() => setComplaintFormOpen(false)}
          disabled={submittingComplaint}
        >
          CANCELAR
        </button>

        <button
          type="submit"
          className="account-action-button account-action-primary"
          disabled={submittingComplaint}
        >
          {submittingComplaint ? 'ENVIANDO...' : 'ENVIAR RECLAMO'}
        </button>
      </div>
    </form>
  )}

  <div className="account-complaints-history">
    <div className="account-complaints-history-heading">
      <h3>MI HISTORIAL DE RECLAMOS</h3>
      <span>{complaints.length} REGISTROS</span>
    </div>

    {complaints.length ? (
      complaints.map(complaint => {
        const statusLabels = {
          pending: 'PENDIENTE',
          in_review: 'EN REVISIÓN',
          resolved: 'RESUELTO',
          dismissed: 'DESESTIMADO'
        }

        return (
          <details className="account-complaint-card account-complaint-collapsible" key={complaint.id}>
            <summary
              className="account-complaint-card-top account-complaint-summary"
              style={{ cursor: 'pointer', listStyle: 'none', alignItems: 'center' }}
            >
              <div>
                <span className="account-label">{complaint.championship}</span>
                <h3>{complaint.round_name}</h3>
                <p>{complaint.season} · {complaint.league}</p>
                <small style={{ display: 'inline-block', marginTop: 8, color: '#a5a5ae' }}>
                  Ver detalles del reclamo
                </small>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
                <span className={`account-complaint-status ${complaint.status || 'pending'}`}>
                  {statusLabels[complaint.status] || complaint.status?.toUpperCase() || 'PENDIENTE'}
                </span>
                <span aria-hidden="true" style={{ color: '#e04451', fontSize: 20 }}>⌄</span>
              </div>
            </summary>

            <div className="account-complaint-expanded" style={{ paddingTop: 18 }}>
              <div className="account-complaint-details">
                <p><strong>Piloto reclamado:</strong> {complaint.accused_pilot}</p>
                {complaint.action_minute && (
                  <p><strong>Minuto:</strong> {complaint.action_minute}</p>
                )}
                <p>{complaint.description}</p>
              </div>

              <div className="account-complaint-links">
                {complaint.evidence_image_path && (
                  <button
                    type="button"
                    onClick={async () => {
                      const { data, error } = await supabase.storage
                        .from('oru-complaint-evidence')
                        .createSignedUrl(complaint.evidence_image_path, 60)
                      if (error) {
                        alert('No se pudo abrir la evidencia.')
                        return
                      }
                      window.open(data.signedUrl, '_blank', 'noopener,noreferrer')
                    }}
                  >
                    VER FOTOGRAFÍA DE EVIDENCIA
                  </button>
                )}
                {complaint.discord_video_url && (
                  <a href={complaint.discord_video_url} target="_blank" rel="noopener noreferrer">
                    VER VÍDEO DE DISCORD
                  </a>
                )}
              </div>

              {(complaint.resolution || ['resolved', 'dismissed'].includes(complaint.status)) && (
                <div
                  className="account-complaint-resolution"
                  style={{
                    marginTop: 18,
                    padding: '18px 20px',
                    border: '1px solid rgba(224, 68, 81, 0.35)',
                    borderLeft: '3px solid #e04451',
                    borderRadius: 10,
                    background: 'rgba(224, 68, 81, 0.07)'
                  }}
                >
                  <span style={{ display: 'block', marginBottom: 10, color: '#e04451', fontSize: 12, fontWeight: 800, letterSpacing: '0.06em' }}>
                    RESOLUCIÓN DE LOS COMISARIOS
                  </span>
                  <p style={{ margin: 0, color: '#f3f3f5', lineHeight: 1.65, whiteSpace: 'pre-wrap' }}>
                    {complaint.resolution || 'El reclamo fue cerrado sin una observación adicional.'}
                  </p>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginTop: 16 }}>
                    <div>
                      <small style={{ display: 'block', color: '#a5a5ae', marginBottom: 4 }}>PENALIZACIÓN POR TIEMPO</small>
                      <strong style={{ color: '#fff' }}>{Number(complaint.penalty_time_seconds || 0)} segundos</strong>
                    </div>
                    <div>
                      <small style={{ display: 'block', color: '#a5a5ae', marginBottom: 4 }}>PENALIZACIÓN POR PUNTOS</small>
                      <strong style={{ color: '#fff' }}>{Number(complaint.penalty_points || 0)} puntos</strong>
                    </div>
                    <div>
                      <small style={{ display: 'block', color: '#a5a5ae', marginBottom: 4 }}>AMONESTACIÓN</small>
                      <strong style={{ color: '#fff' }}>{complaint.warning_applied ? 'SÍ' : 'NO'}</strong>
                    </div>
                  </div>

                  {complaint.resolved_at && (
                    <small style={{ display: 'block', marginTop: 14, color: '#a5a5ae' }}>
                      Resuelto el {new Date(complaint.resolved_at).toLocaleString('es-HN')}
                    </small>
                  )}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14, flexWrap: 'wrap', marginTop: 18 }}>
                <small className="account-complaint-date">
                  Presentado el {complaint.created_at
                    ? new Date(complaint.created_at).toLocaleDateString('es-HN')
                    : '—'}
                </small>
                {complaint.status === 'pending' && (
                  <button
                    type="button"
                    className="account-action-button"
                    disabled={deletingComplaintId === complaint.id}
                    onClick={() => handleDeleteComplaint(complaint)}
                    style={{ background: '#a92330', color: '#fff', border: '1px solid #d43a48', padding: '10px 16px', cursor: deletingComplaintId === complaint.id ? 'wait' : 'pointer' }}
                  >
                    {deletingComplaintId === complaint.id ? 'ELIMINANDO...' : 'ELIMINAR RECLAMO'}
                  </button>
                )}
              </div>
            </div>
          </details>
        )
      })
    ) : (
      <div className="account-empty-inline">
        Todavía no has presentado ningún reclamo deportivo.
      </div>
    )}
  </div>
</section>

          {/* NAVEGACIÓN EXCLUSIVA PARA MÓVILES: DEBAJO DEL PERFIL */}
        {/* NAVEGACIÓN EXCLUSIVA PARA MÓVILES */}
        <nav className="account-mobile-nav" aria-label="Apartados de Mi Cuenta">
          <button type="button" className={activeMobileSection === 'perfil' ? 'active' : ''} aria-pressed={activeMobileSection === 'perfil'} onClick={() => setActiveMobileSection('perfil')}>
            <UserRound size={17} /><span>PERFIL</span>
          </button>
          <button type="button" className={activeMobileSection === 'actividad' ? 'active' : ''} aria-pressed={activeMobileSection === 'actividad'} onClick={() => setActiveMobileSection('actividad')}>
            <History size={17} /><span>ACTIVIDAD</span>
          </button>
          <button type="button" className={activeMobileSection === 'estadisticas' ? 'active' : ''} aria-pressed={activeMobileSection === 'estadisticas'} onClick={() => setActiveMobileSection('estadisticas')}>
            <Medal size={17} /><span>ESTADÍSTICAS</span>
          </button>
          <button type="button" className={activeMobileSection === 'accesos' ? 'active' : ''} aria-pressed={activeMobileSection === 'accesos'} onClick={() => setActiveMobileSection('accesos')}>
            <ChevronRight size={17} /><span>ACCESOS</span>
          </button>
          <button
  type="button"
  className={activeMobileSection === 'reclamos' ? 'active' : ''}
  aria-pressed={activeMobileSection === 'reclamos'}
  onClick={() => setActiveMobileSection('reclamos')}
>
  <Flag size={17} />
  <span>RECLAMOS</span>
</button>
        </nav>

          {/* COLUMNA IZQUIERDA: SOLICITUDES Y GESTIÓN */}

          <aside className="account-left-column">

            {/* SOLICITUDES DE VINCULACIÓN */}
            {requestMode && !driver && (
  <section className="account-panel account-request-panel" data-mobile-section="perfil">
    <div className="account-panel-heading">
      <span>
        {requestMode === 'claim'
          ? 'RECLAMAR PILOTO'
          : 'REGISTRAR PILOTO'}
      </span>
    </div>

    <form onSubmit={handleRequestSubmit}>
      {requestMode === 'claim' ? (
        <>
          <label htmlFor="claim-driver">
            Selecciona tu piloto
          </label>

          <select
            id="claim-driver"
            value={selectedDriverId}
            onChange={event => setSelectedDriverId(event.target.value)}
            required
          >
            <option value="">Seleccionar piloto...</option>

            {availableDrivers.map(item => (
              <option key={item.id} value={item.id}>
                {item.name} {item.country ? `· ${item.country}` : ''}
              </option>
            ))}
          </select>

          {availableDrivers.length === 0 && (
            <p>No hay pilotos disponibles para reclamar.</p>
          )}
        </>
      ) : (
        <>
          <label htmlFor="requested-name">Nombre del piloto</label>
          <input
            id="requested-name"
            value={requestedName}
            onChange={event => setRequestedName(event.target.value)}
            placeholder="Nombre completo"
            required
          />

          <label htmlFor="requested-country">País</label>
          <input
            id="requested-country"
            value={requestedCountry}
            onChange={event => setRequestedCountry(event.target.value)}
            placeholder="País"
          />

          <label htmlFor="requested-psn">ID de PlayStation</label>
          <input
            id="requested-psn"
            value={requestedPsnId}
            onChange={event => setRequestedPsnId(event.target.value)}
            placeholder="Tu PSN ID"
          />

          <label htmlFor="requested-gt7">GT7 ID</label>
          <input
            id="requested-gt7"
            value={requestedGt7Id}
            onChange={event => setRequestedGt7Id(event.target.value)}
            placeholder="Tu GT7 ID"
            maxLength={100}
          />

          <label htmlFor="requested-photo">Fotografía del piloto (opcional)</label>
          <input
            id="requested-photo"
            type="file"
            accept="image/*"
            onChange={event => {
              const file = event.target.files?.[0] || null
              setRequestedPhoto(file)
              setRequestedPhotoPreview(current => { if (current) URL.revokeObjectURL(current); return file ? URL.createObjectURL(file) : '' })
              setRequestMessage('')
            }}
          />
          <small>Se convertirá a WebP, se ajustará a 800 × 800 px y se limitará a 200 KB.</small>
          {requestedPhotoPreview && (
            <div className="account-request-photo-preview">
              <img src={requestedPhotoPreview} alt="Vista previa de la fotografía del piloto" style={{ width: 120, height: 120, objectFit: 'cover', borderRadius: 8 }} />
              <button
                type="button"
                className="account-action-button account-action-secondary"
                onClick={() => { setRequestedPhoto(null); setRequestedPhotoPreview(current => { if (current) URL.revokeObjectURL(current); return '' }); const input = document.getElementById('requested-photo'); if (input) input.value = '' }}
              >
                QUITAR FOTO
              </button>
            </div>
          )}
        </>
      )}

      {requestMessage && (
        <p role="status">{requestMessage}</p>
      )}

      <button
        type="submit"
        className="account-action-button account-action-primary"
        disabled={submittingRequest}
      >
        {submittingRequest ? 'ENVIANDO...' : 'ENVIAR SOLICITUD'}
      </button>

      <button
        type="button"
        className="account-action-button account-action-secondary"
        onClick={() => { setRequestMode(null); setRequestedPhoto(null); setRequestedPhotoPreview(current => { if (current) URL.revokeObjectURL(current); return '' }) }}
        disabled={submittingRequest}
      >
        CANCELAR
      </button>
    </form>
  </section>
)}




            <section className="account-panel account-actions-panel" data-mobile-section="perfil">
              <div className="account-panel-heading">
                <span>03 / GESTIÓN DE CUENTA</span>
                <Settings size={17} />
              </div>

              <p className="account-actions-description">
                Gestiona tu perfil deportivo y tu sesión de ORU Racing Team.
              </p>

              {!driver && pendingNewDriverRequest && (
                <div
                  className="account-request-message"
                  role="status"
                  style={{
                    margin: '18px 0',
                    padding: '16px',
                    border: '1px solid rgba(46, 190, 120, 0.55)',
                    borderLeft: '4px solid #2ebe78',
                    borderRadius: '8px',
                    background: 'rgba(46, 190, 120, 0.09)'
                  }}
                >
                  <strong style={{ display: 'block', marginBottom: '7px', color: '#42d68e' }}>
                    ✓ SOLICITUD DE REGISTRO DE PILOTO ENVIADA
                  </strong>
                  <span style={{ display: 'block', fontSize: '0.9rem', lineHeight: 1.5 }}>
                    Tu solicitud fue recibida correctamente y está pendiente de aprobación administrativa.
                  </span>
                  <span style={{
                    display: 'inline-block',
                    marginTop: '10px',
                    padding: '5px 9px',
                    borderRadius: '4px',
                    background: 'rgba(230, 170, 55, 0.14)',
                    color: '#f0bd58',
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    letterSpacing: '0.04em'
                  }}>
                    PENDIENTE DE REVISIÓN
                  </span>
                </div>
              )}

              {!driver && !pendingNewDriverRequest && (
                <div className="account-action-buttons">
                  <button
                    type="button"
                    className="account-action-button account-action-primary"
                    onClick={() => {
                      setRequestMode('claim')
                      setRequestMessage('')
                    }}
                    disabled={claimRequests.some(request => request.status === 'pending')}
                  >
                    RECLAMAR PILOTO EXISTENTE
                  </button>

                  <button
                    type="button"
                    className="account-action-button account-action-secondary"
                    onClick={() => {
                      setRequestMode('new')
                      setRequestMessage('')
                    }}
                    disabled={claimRequests.some(request => request.status === 'pending')}
                  >
                    REGISTRAR NUEVO PILOTO
                  </button>
                </div>
              )}

              {requestMessage && (
                <p className="account-request-message" role="status">
                  {requestMessage}
                </p>
              )}

              <div className="account-action-divider" />
              {profile?.role === 'admin' && (
  <button
    type="button"
    className="account-action-button account-action-primary"
    onClick={() => navigate('/admin/solicitudes')}
  >
    <Users size={16} />
    REVISAR SOLICITUDES
  </button>
)}

              <button
                type="button"
                className="account-action-button account-action-secondary account-logout-action"
                onClick={handleLogout}
                disabled={loggingOut}
              >
                <LogOut size={16} />
                {loggingOut ? 'CERRANDO SESIÓN...' : 'CERRAR SESIÓN'}
              </button>
            </section>

            <section className="account-panel account-requests-panel" data-mobile-section="perfil">
              <div className="account-panel-heading">
                <span>MIS SOLICITUDES</span>
                <History size={17} />
              </div>

              {claimRequests.length ? (
                <div className="account-requests-list">
                  {claimRequests.map(request => (
                    <article className="account-request-item" key={request.id}>
                      <div>
                        <strong>
                          {request.request_type === 'edit'
                            ? 'Edición de perfil deportivo'
                            : request.driver_id
                              ? 'Reclamo de piloto'
                              : `Nuevo piloto: ${request.requested_name || 'Sin nombre'}`}
                        </strong>
                        <small>
                          {request.created_at
                            ? new Date(request.created_at).toLocaleDateString('es-HN')
                            : ''}
                        </small>
                      </div>
                      <span className={`account-request-status account-request-status-${request.status}`}>
                        {request.status === 'pending'
                          ? 'PENDIENTE'
                          : request.status === 'approved'
                            ? 'APROBADA'
                            : request.status === 'rejected'
                              ? 'RECHAZADA'
                              : request.status?.toUpperCase() || 'SIN ESTADO'}
                      </span>
                      {request.admin_notes && (
                        <p className="account-request-admin-notes">
                          Nota del administrador: {request.admin_notes}
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              ) : (
                <p className="account-actions-description">Todavía no has enviado solicitudes.</p>
              )}
            </section>

          </aside>

          {/* COLUMNA CENTRAL */}

          <main className="account-center-column">

            <section className="account-panel account-activity-panel" data-mobile-section="actividad">

              <div className="account-panel-heading">
                

                <History size={20} />
              </div>

              <div className="account-activity-intro">
                <div>
                  <span className="account-label">
                    HISTORIAL DE COMPETICIÓN
                  </span>
                  <h3>Mi trayectoria deportiva</h3>
                  <p>
                    Tus participaciones y posiciones oficiales
                    registradas en ORU Racing Team.
                  </p>
                </div>
              </div>

              {driver ? (
                <>
                  {raceResults.length > 0 ? (
                    <>
                      <div
                        className="account-recent-races-heading"
                        style={{ display: 'flex', flexDirection: 'column', gap: 6, margin: '22px 0 14px' }}
                      >
                        <span className="account-label">ÚLTIMAS CARRERAS</span>
                        <small style={{ color: '#a6a6b0', fontSize: '0.78rem' }}>
                          Tus 5 participaciones más recientes, sin importar la temporada.
                        </small>
                      </div>
                      <div className="account-history-list account-race-results-list">
                        {raceResults.slice(0, 5).map(result => (
                        <article className="account-history-card" key={result.id}>
                          <div className="account-history-position">
                            {result.status === 'classified' && result.finishing_position
                              ? `${result.finishing_position}º`
                              : result.status === 'dns' ? 'DNS' : result.status === 'dnf' ? 'DNF' : result.status === 'dsq' ? 'DSQ' : '—'}
                          </div>
                          <div className="account-history-info">
                            <span className="account-kicker">
                              {result.season?.season_number ? `TEMPORADA ${result.season.season_number}` : 'RESULTADO REGISTRADO'}
                              {result.participation_type && result.participation_type !== 'titular'
                                ? ` · ${result.participation_type.toUpperCase()}` : ''}
                            </span>
                            <h3>
                              {result.race?.circuits?.name || result.race?.name || result.race?.race_name || result.race?.title || `Carrera ${result.race?.round_number || ''}`}
                            </h3>
                            <p>
                              {result.season?.name || 'Temporada'}
                              {' · '}{result.division?.name || 'División'}
                              {' · '}{result.team?.name || 'Equipo'}
                            </p>
                          </div>
                          <div className="account-history-points">
                            <strong>{Number(result.driver_points ?? result.points_awarded ?? 0).toLocaleString('es-HN')}</strong>
                            <span>PUNTOS</span>
                          </div>
                        </article>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="account-empty-state">
                      <History size={30} />
                      <h3>Todavía no hay actividad</h3>
                      <p>Cuando se registren tus resultados, aparecerán aquí carrera por carrera.</p>
                    </div>
                  )}

                  {history.length > 0 && (
                    <div className="account-history-list">
                      {history.map((item, index) => (
                        <article
                          className="account-history-card account-season-link"
                          key={`${item.season_id}-${item.division_id}-${item.team_id}-${index}`}
                          style={{ cursor: item.season?.season_number ? 'pointer' : 'default' }}
                          role="link"
                          tabIndex={0}
                          onClick={() => item.season?.season_number && navigate(`/temporadas/${item.season.season_number}/clasificaciones`)}
                          onKeyDown={event => {
                            if ((event.key === 'Enter' || event.key === ' ') && item.season?.season_number) {
                              event.preventDefault()
                              navigate(`/temporadas/${item.season.season_number}/clasificaciones`)
                            }
                          }}
                        >
                          <div className="account-history-position">
                            {item.position ? `${item.position}º` : '—'}
                          </div>
                          <div className="account-history-info">
                            <span className="account-kicker">TEMPORADA {item.season?.season_number ?? ''}</span>
                            <h3>{item.season?.name || 'Temporada'}</h3>
                            <p>{item.team?.name || 'Equipo no disponible'}{' · '}{item.division?.name || 'División no disponible'}</p>
                          </div>
                          <div className="account-history-points">
                            <strong>{Number(item.points || 0).toLocaleString('es-HN')}</strong>
                            <span>PUNTOS</span>
                          </div>
                          <ChevronRight className="account-history-arrow" size={17} />
                        </article>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <div className="account-empty-state">
                  <Trophy size={30} />
                  <h3>Tu trayectoria comienza aquí</h3>
                  <p>
                    Vincula tu perfil deportivo para consultar
                    tus temporadas y resultados.
                  </p>
                </div>
              )}

            </section>

            <section className="account-panel account-seasons-panel" data-mobile-section="actividad">

              <div className="account-panel-heading">
                <div>
                  <span>05 / COMPETICIONES</span>
                  <h2>MIS TEMPORADAS.</h2>
                </div>

                <CalendarDays size={20} />
              </div>

              {latestHistory ? (
                <div
                  className="account-latest-season account-season-link"
                  style={{ cursor: latestHistory.season?.season_number ? 'pointer' : 'default' }}
                  role="link"
                  tabIndex={0}
                  onClick={() => latestHistory.season?.season_number && navigate(`/temporadas/${latestHistory.season.season_number}/clasificaciones`)}
                  onKeyDown={event => {
                    if ((event.key === 'Enter' || event.key === ' ') && latestHistory.season?.season_number) {
                      event.preventDefault()
                      navigate(`/temporadas/${latestHistory.season.season_number}/clasificaciones`)
                    }
                  }}
                >
                  <div className="account-season-icon">
                    <Trophy size={25} />
                  </div>

                  <div>
                    <span className="account-label">
                      ÚLTIMA TEMPORADA REGISTRADA
                    </span>

                    <h3>
                      {latestHistory.season?.name || 'Temporada'}
                    </h3>

                    <p>
                      {latestHistory.division?.name || 'División'}
                      {' · '}
                      {latestHistory.team?.name || 'Equipo'}
                    </p>
                  </div>

                  <div className="account-season-position">
                    <strong>
                      {latestHistory.position
                        ? `${latestHistory.position}º`
                        : '—'}
                    </strong>
                    <span>POSICIÓN</span>
                  </div>
                </div>
              ) : (
                <div className="account-empty-inline">
                  Todavía no hay temporadas registradas.
                </div>
              )}

            </section>

          </main>

          {/* COLUMNA DERECHA */}

          <aside className="account-right-column">

            <section className="account-panel account-statistics-panel" data-mobile-section="estadisticas">

              <div className="account-panel-heading">
                <span>06 / ESTADÍSTICAS</span>
                <Medal size={18} />
              </div>

              <h2>MI RESUMEN.</h2>

<p className="account-stats-description">
  Tu trayectoria deportiva en ORU.
</p>

<div className="account-stat">
  <div className="account-stat-icon">
    <Trophy size={18} />
  </div>
  <div>
    <strong>{totalVictories}</strong>
    <span>VICTORIAS</span>
  </div>
</div>

<div className="account-stat">
  <div className="account-stat-icon">
    <Medal size={18} />
  </div>
  <div>
    <strong>{totalPodiums}</strong>
    <span>PODIOS</span>
  </div>
</div>

<div className="account-stat">
  <div className="account-stat-icon">
    <Flag size={18} />
  </div>
  <div>
    <strong>{totalPoles}</strong>
    <span>POLES</span>
  </div>
</div>

<div className="account-stat">
  <div className="account-stat-icon">
    <CalendarDays size={18} />
  </div>
  <div>
    <strong>{totalRaces}</strong>
    <span>CARRERAS REGISTRADAS</span>
  </div>
</div>

<div className="account-latest-stats">
  <span className="account-label">
    ÚLTIMA TEMPORADA
  </span>

  <h3>
  {latestHistory?.season?.name || 'Sin temporada registrada'}
</h3>

  <div className="account-stat">
    <div className="account-stat-icon">
      <Trophy size={18} />
    </div>
    <div>
      <strong>
        {latestSeasonPoints.toLocaleString('es-HN')}
      </strong>
      <span>PUNTOS</span>
    </div>
  </div>

  <div className="account-stat">
    <div className="account-stat-icon">
      <Medal size={18} />
    </div>
    <div>
      <strong>
        {latestSeasonPosition || '—'}
      </strong>
      <span>POSICIÓN FINAL</span>
    </div>
  </div>
</div>

            </section>

            <section className="account-panel account-quick-panel" data-mobile-section="accesos">

              <div className="account-panel-heading">
                <span>07 / ACCESOS</span>
              </div>

              <h3>EXPLORA ORU.</h3>

              <a href="/campeonatos">
                Campeonatos
                <ChevronRight size={16} />
              </a>

              <a href="/temporadas/9/clasificaciones">
                Clasificaciones
                <ChevronRight size={16} />
              </a>

              <a href="/temporadas/9/pilotos">
                Pilotos
                <ChevronRight size={16} />
              </a>

              <a href="/noticias">
                Noticias
                <ChevronRight size={16} />
              </a>

            </section>

          </aside>


        </div>

        {isEditingDriver && (
          <div
            className="account-edit-modal-overlay"
            onClick={() => !savingDriver && setIsEditingDriver(false)}
          >
            <section
              className="account-edit-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="account-edit-driver-title"
              onClick={event => event.stopPropagation()}
            >
              <header className="account-edit-modal-header">
                <div>
                  <span>ORU RACING TEAM</span>
                  <h2 id="account-edit-driver-title">EDITAR MI PERFIL</h2>
                </div>
                <button
                  type="button"
                  aria-label="Cerrar"
                  onClick={() => setIsEditingDriver(false)}
                  disabled={savingDriver}
                >
                  <X size={20} />
                </button>
              </header>

              <form onSubmit={handleDriverProfileSave}>
                <label>
                  NOMBRE DEPORTIVO
                  <input
                    value={driverForm.name}
                    onChange={event => setDriverForm(current => ({ ...current, name: event.target.value }))}
                    maxLength={100}
                    required
                  />
                </label>

                <label>
                  PAÍS
                  <input
                    value={driverForm.country}
                    onChange={event => setDriverForm(current => ({ ...current, country: event.target.value }))}
                    placeholder="Ej. Honduras"
                    maxLength={80}
                  />
                </label>

                <label>
                  PLAYSTATION NETWORK ID
                  <input
                    value={driverForm.psn_id}
                    onChange={event => setDriverForm(current => ({ ...current, psn_id: event.target.value }))}
                    maxLength={100}
                  />
                </label>

                <label>
                  GRAN TURISMO 7 ID
                  <input
                    value={driverForm.gt7_id}
                    onChange={event => setDriverForm(current => ({ ...current, gt7_id: event.target.value }))}
                    placeholder="Tu GT7 ID"
                    maxLength={100}
                  />
                </label>

                {driverEditMessage && (
                  <p className="account-edit-driver-message" role="alert">
                    {driverEditMessage}
                  </p>
                )}

                <div className="account-edit-modal-actions">
                  <button
                    type="button"
                    className="account-action-button account-action-secondary"
                    onClick={() => setIsEditingDriver(false)}
                    disabled={savingDriver}
                  >
                    CANCELAR
                  </button>
                  <button
                    type="submit"
                    className="account-action-button account-action-primary"
                    disabled={savingDriver}
                  >
                    {savingDriver ? 'GUARDANDO...' : 'GUARDAR CAMBIOS'}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}

      </div>
    </div>
  )
}

export default MiCuenta
