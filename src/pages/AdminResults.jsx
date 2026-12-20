
import { useEffect, useState } from 'react'
import {
  ShieldCheck,
  Flag,
  RefreshCw,
  AlertCircle,
  CalendarDays,
  Trophy,
  Users,
  CheckCircle2,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import './AdminResults.css'
import './AdminResults.manual.css'
import AdminResultsS10 from './AdminResultsS10'

const SEASON_ID = 'f1264b37-921f-4fae-83d3-bfa32478e9ca'

function AdminResultsS9({ selectedSeason, onSeasonChange }) {
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)

  const [divisions, setDivisions] = useState([])
  const [races, setRaces] = useState([])
  const [entries, setEntries] = useState([])
  const [reliefCandidates, setReliefCandidates] = useState([])
  const [driverCatalog, setDriverCatalog] = useState([])
  const [reserveDrafts, setReserveDrafts] = useState([])
  const [reserveForm, setReserveForm] = useState({ driverId: '' })
  const [reserveSearch, setReserveSearch] = useState('')
  const [replacementDrafts, setReplacementDrafts] = useState([])
  const [replacementForm, setReplacementForm] = useState({ entryId: '', driverId: '' })
  const [seasonEntryDriverIds, setSeasonEntryDriverIds] = useState([])
const [savingResults, setSavingResults] = useState(false)
const [completingRace, setCompletingRace] = useState(false)
const [hasExistingResults, setHasExistingResults] = useState(false)
const [success, setSuccess] = useState('')

  const [selectedDivision, setSelectedDivision] = useState('')
  const [selectedRace, setSelectedRace] = useState('')

  const [loadingRaces, setLoadingRaces] = useState(false)
  const [loadingEntries, setLoadingEntries] = useState(false)

  const [error, setError] = useState('')

  const [resultDrafts, setResultDrafts] = useState({})

  const scoringByPosition = {
    1: 25, 2: 20, 3: 16, 4: 13, 5: 11, 6: 9,
    7: 7, 8: 5, 9: 3, 10: 2, 11: 1
  }

  function getResultDraft(entryId) {
    return resultDrafts[entryId] || {
      originalPosition: '',
      originalTime: '',
      originalDifference: '',
      status: 'classified',
      participationType: 'titular',
      reliefEntryId: '',
      isPole: false,
      isFastestLap: false,
      timePenaltySeconds: '0',
      pointsDeduction: '0'
    }
  }

  function updateResultDraft(entryId, field, value) {
    setResultDrafts(current => ({
      ...current,
      [entryId]: {
        ...(current[entryId] || {
          originalPosition: '',
          originalTime: '',
          originalDifference: '',
          status: 'classified',
          participationType: 'titular',
          reliefEntryId: '',
              isPole: false,
          isFastestLap: false,
          timePenaltySeconds: '0',
          pointsDeduction: '0'
        }),
        [field]: value
      }
    }))
  }

  function getAdjustedTime(originalTime, penaltySeconds) {
    const value = String(originalTime || '').trim()
    const penalty = Math.max(0, Number(penaltySeconds) || 0)
    if (!value) return '—'
    if (/\d+\s*vueltas?/i.test(value)) return value

    const isGap = value.startsWith('+')
    const raw = isGap ? value.slice(1).trim() : value
    const parts = raw.split(':')
    let seconds = 0

    if (parts.length === 2) {
      seconds = Number(parts[0]) * 60 + Number(parts[1])
    } else if (parts.length === 1) {
      seconds = Number(parts[0])
    } else {
      return value
    }

    if (!Number.isFinite(seconds)) return value
    const adjusted = seconds + penalty
    const minutes = Math.floor(adjusted / 60)
    const remaining = (adjusted - minutes * 60).toFixed(3).padStart(6, '0')
    const formatted = minutes > 0
      ? `${minutes}:${remaining}`
      : remaining

    return isGap ? `+${formatted}` : formatted
  }

  function hasLapResult(originalTime = '') {
    return /\d+\s*vueltas?/i.test(String(originalTime || '').trim())
  }

  function parseRaceTime(originalTime = '') {
    const value = String(originalTime || '').trim()
    if (!value || hasLapResult(value)) return null
    const raw = value.startsWith('+') ? value.slice(1).trim() : value
    const parts = raw.split(':')
    let seconds = 0
    if (parts.length === 2) seconds = Number(parts[0]) * 60 + Number(parts[1])
    else if (parts.length === 1) seconds = Number(parts[0])
    else return null
    return Number.isFinite(seconds) ? seconds : null
  }

  function getEffectiveTimePenalty(draft) {
    return hasLapResult(draft.originalTime)
      ? 0
      : Math.max(0, Number(draft.timePenaltySeconds) || 0)
  }

  function getDraftPoints(draft, officialPosition) {
    if (draft.status !== 'classified') return 0
    const base = scoringByPosition[Number(officialPosition)] || 0
    const bonuses = (draft.isPole ? 1 : 0) + (draft.isFastestLap ? 1 : 0)
    const deduction = Math.max(0, Number(draft.pointsDeduction) || 0)
    return Math.max(0, base + bonuses - deduction)
}

  function getDivisionLevel(name = '') {
    const match = name.match(/(1|2|3)/)
    return match ? Number(match[1]) : null
  }

  function getReliefOptions(entry) {
  const level = getDivisionLevel(
    divisions.find(item => item.id === selectedDivision)?.name
  )

  if (!level || level >= 3) return []

  return reliefCandidates.filter(candidate =>
    candidate.team_id === entry.team_id &&
    getDivisionLevel(candidate.divisions?.name) === level + 1
  )
}

  function addReserve() {
    const selectedDriver = driverCatalog.find(driver =>
  driver.id === reserveForm.driverId &&
  !seasonEntryDriverIds.includes(driver.id)
)
    if (!selectedDriver) return

    setReserveDrafts(current => {
      if (current.some(reserve => reserve.driverId === selectedDriver.id)) return current
      return [...current, {
      id: `reserve-${Date.now()}-${current.length}`,
      driverId: selectedDriver.id,
      name: selectedDriver.name,
      gt7Id: selectedDriver.gt7_id || 'Sin GT7 ID',
      originalPosition: '',
      originalTime: '',
      originalDifference: '',
      status: 'classified',
      participationType: 'reserva',
      isPole: false,
      isFastestLap: false,
      timePenaltySeconds: '0',
      pointsDeduction: '0'
      }]
    })
    setReserveForm({ driverId: '' })
    setReserveSearch('')
  }


  function addReplacement() {
    const entry = entries.find(item => item.id === replacementForm.entryId)
    const driver = driverCatalog.find(item => item.id === replacementForm.driverId)
    if (!entry || !driver) return
    if (replacementDrafts.some(item => item.entryId === entry.id)) {
      setError('Esta inscripción ya tiene un reemplazo en esta carrera.')
      return
    }
    const usedDrivers = [
      ...entries.filter(item => item.id !== entry.id).map(item => getResultDraft(item.id).participationType === 'relevo'
        ? reliefCandidates.find(candidate => candidate.id === getResultDraft(item.id).reliefEntryId)?.driver_id || item.driver_id
        : item.driver_id),
      ...reserveDrafts.map(item => item.driverId),
      ...replacementDrafts.map(item => item.driverId)
    ]
    if (usedDrivers.includes(driver.id)) {
      setError('Este piloto ya participa en la carrera.')
      return
    }
    setResultDrafts(current => ({ ...current, [entry.id]: { ...getResultDraft(entry.id), status: 'dns', participationType: 'titular', originalPosition: '', originalTime: '', isPole: false, isFastestLap: false, timePenaltySeconds: '0', pointsDeduction: '0' } }))
    setReplacementDrafts(current => [...current, {
      entryId: entry.id, driverId: driver.id, name: driver.name, gt7Id: driver.gt7_id || 'Sin GT7 ID',
      originalPosition: '', originalTime: '', originalDifference: '', status: 'classified',
      isPole: false, isFastestLap: false, timePenaltySeconds: '0', pointsDeduction: '0'
    }])
    setReplacementForm({ entryId: '', driverId: '' })
    setError('')
  }

  function getPhotoUrl(path) {
    if (!path) return null

    return path.startsWith('http')
      ? path
      : supabase.storage
          .from('oru-assets')
          .getPublicUrl(path).data.publicUrl
  }

  async function loadInitialData() {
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

      const { data, error: divisionsError } = await supabase
  .from('divisions')
  .select('id, name')
  .eq('season_id', SEASON_ID)
  .order('name', { ascending: true })

      if (divisionsError) throw divisionsError

      setDivisions(data || [])

      if (data?.length > 0) {
        const preferredDivision =
          data.find(item => item.name === 'Liga 1') || data[0]

        setSelectedDivision(preferredDivision.id)
      }
    } catch (err) {
      console.error('Error cargando gestión de resultados:', err)
      setError(err.message || 'No se pudieron cargar los datos.')
    } finally {
      setLoading(false)
    }
  }

  async function loadRaces(divisionId) {
    if (!divisionId) {
      setRaces([])
      setSelectedRace('')
      setEntries([])
      return
    }

    setLoadingRaces(true)
    setError('')
    setRaces([])
    setEntries([])
    setSelectedRace('')

    try {
      const { data, error: racesError } = await supabase
        .from('races')
        .select(`
          id,
          round_number,
          scheduled_at,
          status,
          circuits ( name ),
          divisions ( name )
        `)
        .eq('season_id', SEASON_ID)
        .eq('division_id', divisionId)
        .order('round_number', { ascending: true })

      if (racesError) throw racesError

      setRaces(data || [])
    } catch (err) {
      console.error('Error cargando carreras:', err)
      setError(err.message || 'No se pudieron cargar las carreras.')
    } finally {
      setLoadingRaces(false)
    }
  }

  

async function loadEntries(divisionId) {
  if (!divisionId || !selectedRace) {
    setEntries([])
    setReliefCandidates([])
    setDriverCatalog([])
    setSeasonEntryDriverIds([])
    setResultDrafts({})
    setReserveDrafts([])
    setReplacementDrafts([])
    setHasExistingResults(false)
    return
  }

  setLoadingEntries(true)
  setError('')
  setSuccess('')
  setEntries([])
  setReliefCandidates([])
  setDriverCatalog([])
  setResultDrafts({})
  setReserveDrafts([])
  setReplacementDrafts([])
  setHasExistingResults(false)

  try {
    const [mainResult, allEntriesResult, driversResult, resultsResult] =
      await Promise.all([
        supabase.from('season_entries').select(`
          id, season_id, division_id, driver_id, team_id, created_at,
          drivers ( id, name, country, photo_path, gt7_id, psn_id ),
          teams ( id, name, logo_path )
        `)
          .eq('season_id', SEASON_ID)
          .eq('division_id', divisionId)
          .order('created_at', { ascending: true }),

        supabase.from('season_entries').select(`
          id, season_id, division_id, driver_id, team_id,
          drivers ( id, name, country, photo_path, gt7_id, psn_id ),
          teams ( id, name, logo_path ),
          divisions ( id, name )
        `).eq('season_id', SEASON_ID),

        supabase.from('drivers')
          .select('id, name, gt7_id, country, photo_path')
          .eq('is_active', true)
          .order('name'),

        supabase.from('race_results')
          .select(`
             id, entry_id, driver_id, team_id,
    original_position, finishing_position,
    race_time, time_gap,
    status, participation_type, notes,
    is_pole_position, is_fastest_lap,
    time_penalty_seconds
          `)
          .eq('race_id', selectedRace)
      ])

    if (mainResult.error) throw mainResult.error
    if (allEntriesResult.error) throw allEntriesResult.error
    if (driversResult.error) throw driversResult.error
    if (resultsResult.error) throw resultsResult.error

    const mainEntries = mainResult.data || []
    const allEntries = allEntriesResult.data || []
    const catalog = driversResult.data || []
    const raceResults = resultsResult.data || []

    setEntries(mainEntries)
    setReliefCandidates(
      allEntries.filter(item => item.division_id !== divisionId)
    )
    setDriverCatalog(catalog)
    setSeasonEntryDriverIds(allEntries.map(item => item.driver_id))

    // Recuperar deducciones existentes
    const resultIds = raceResults.map(item => item.id)
    let penaltiesByResult = {}

    if (resultIds.length > 0) {
      const { data: penalties, error: penaltiesError } = await supabase
        .from('penalties')
        .select(`
          race_result_id,
          driver_points_deduction,
          team_points_deduction
        `)
        .in('race_result_id', resultIds)

      if (penaltiesError) throw penaltiesError

      penaltiesByResult = Object.fromEntries(
        (penalties || []).map(item => [
          item.race_result_id,
          item
        ])
      )
    }

    const drafts = {}
    const reserves = []
    const replacements = []
    const replacementRows = raceResults.filter(result => result.participation_type === 'reemplazo' && result.entry_id)
    const replacedEntryIds = new Set(raceResults.filter(result => result.notes?.startsWith('ORU_REPLACED_ENTRY:')).map(result => result.notes.split(':')[1]))

    raceResults.forEach(result => {
      if (result.participation_type === 'reemplazo') {
        const entry = mainEntries.find(item => item.id === result.entry_id)
        const replacementDriver = catalog.find(driver => driver.id === result.driver_id)
        if (entry && replacementDriver) replacements.push({
          entryId: entry.id, driverId: replacementDriver.id, name: replacementDriver.name,
          gt7Id: replacementDriver.gt7_id || 'Sin GT7 ID',
          originalPosition: result.original_position ?? result.finishing_position ?? '',
          originalTime: result.race_time || result.time_gap || '', status: result.status || 'classified',
          isPole: result.is_pole_position || false, isFastestLap: result.is_fastest_lap || false,
          timePenaltySeconds: String(result.time_penalty_seconds ?? 0),
          pointsDeduction: String(penaltiesByResult[result.id]?.driver_points_deduction ?? 0)
        })
        return
      }
      if (result.notes?.startsWith('ORU_REPLACED_ENTRY:')) return
      const penalty = penaltiesByResult[result.id]
      const pointsDeduction =
        penalty?.driver_points_deduction ?? 0

      const resultIsDNS = result.status === 'dns'
      const commonDraft = {
        originalPosition: resultIsDNS
  ? ''
  : (result.original_position ?? result.finishing_position ?? ''),
        originalTime: resultIsDNS ? '' : (result.race_time || result.time_gap || ''),
        originalDifference: '',
        status: result.status || 'classified',
        participationType: resultIsDNS ? 'titular' : (result.participation_type || 'titular'),
        reliefEntryId: '',
        isPole: resultIsDNS ? false : (result.is_pole_position || false),
        isFastestLap: resultIsDNS ? false : (result.is_fastest_lap || false),
        timePenaltySeconds: resultIsDNS ? '0' : String(result.time_penalty_seconds ?? 0),
        pointsDeduction: resultIsDNS ? '0' : String(pointsDeduction)
      }

      if (result.entry_id) {
        const entry = mainEntries.find(
          item => item.id === result.entry_id
        )

        if (!entry) return

        if (result.participation_type === 'relevo') {
          const reliefEntry = allEntries.find(
            item => item.driver_id === result.driver_id
          )

          commonDraft.reliefEntryId = reliefEntry?.id || ''
        }

        drafts[result.entry_id] = commonDraft
      } else {
        const reserveDriver = catalog.find(
          driver => driver.id === result.driver_id
        )

        if (!reserveDriver) return

        reserves.push({
          id: `reserve-${reserveDriver.id}`,
          driverId: reserveDriver.id,
          name: reserveDriver.name,
          gt7Id: reserveDriver.gt7_id || 'Sin GT7 ID',
          ...commonDraft,
          participationType: 'reserva'
        })
      }
    })

    replacedEntryIds.forEach(entryId => {
      drafts[entryId] = { originalPosition: '', originalTime: '', originalDifference: '', status: 'dns', participationType: 'titular', reliefEntryId: '', isPole: false, isFastestLap: false, timePenaltySeconds: '0', pointsDeduction: '0' }
    })
    setResultDrafts(drafts)
    setReserveDrafts(reserves)
    setReplacementDrafts(replacements)
    setHasExistingResults(raceResults.length > 0)

  } catch (err) {
    console.error('Error cargando inscripciones y resultados:', err)
    setError(err.message || 'No se pudieron cargar los resultados.')
  } finally {
    setLoadingEntries(false)
  }
}


async function markRaceCompleted() {
  if (!selectedRace || !currentRace) return

  if (!hasExistingResults) {
    setError('Primero debes guardar los resultados de esta carrera.')
    return
  }

  const confirmed = window.confirm(
    '¿Confirmas marcar esta carrera como completada? Esta acción actualizará su estado oficial.'
  )

  if (!confirmed) return

  setError('')
  setSuccess('')
  setCompletingRace(true)

  try {
    const { error: updateError } = await supabase
      .from('races')
      .update({ status: 'completed' })
      .eq('id', selectedRace)

    if (updateError) throw updateError

    setRaces(current => current.map(race =>
      race.id === selectedRace
        ? { ...race, status: 'completed' }
        : race
    ))

    setSuccess('La carrera ha sido marcada como completada correctamente.')
  } catch (err) {
    console.error('Error completando carrera:', err)
    setError(err.message || 'No se pudo marcar la carrera como completada.')
  } finally {
    setCompletingRace(false)
  }
}


async function saveRaceResults() {
  if (!selectedRace) return

  setError('')
  setSuccess('')

  const payload = []

  for (const entry of entries) {
    const draft = getResultDraft(entry.id)
    const replacement = replacementDrafts.find(item => item.entryId === entry.id)
    if (replacement) {
      if (replacement.status === 'classified' && (!replacement.originalPosition || Number(replacement.originalPosition) <= 0)) {
        setError(`Falta la posición del reemplazo ${replacement.name}.`)
        return
      }
      payload.push({ entry_id: null, driver_id: entry.driver_id, team_id: entry.team_id, original_position: null, original_time: null, original_difference: null, status: 'dns', participation_type: 'titular', notes: `ORU_REPLACED_ENTRY:${entry.id}`, is_pole: false, is_fastest_lap: false, time_penalty_seconds: 0, points_deduction: 0 })
      payload.push({ entry_id: entry.id, driver_id: replacement.driverId, team_id: entry.team_id, original_position: replacement.status === 'classified' ? Number(replacement.originalPosition) : null, original_time: replacement.originalTime || null, original_difference: null, status: replacement.status, participation_type: 'reemplazo', is_pole: replacement.isPole, is_fastest_lap: replacement.isFastestLap, time_penalty_seconds: getEffectiveTimePenalty(replacement), points_deduction: Number(replacement.pointsDeduction) || 0 })
      continue
    }

    let driverId = entry.driver_id

    if (draft.participationType === 'relevo') {
      const reliefEntry = reliefCandidates.find(
        item => item.id === draft.reliefEntryId
      )

      if (!reliefEntry) {
        setError(`Debes seleccionar el relevista para ${entry.drivers?.name}.`)
        return
      }

      if (reliefEntry.team_id !== entry.team_id) {
        setError('El relevista debe pertenecer al mismo equipo.')
        return
      }

      driverId = reliefEntry.driver_id
    }

    if (
      draft.participationType !== 'titular' &&
      draft.participationType !== 'relevo'
    ) {
      setError('Se encontró un tipo de participación inválido.')
      return
    }

    if (
      draft.status === 'classified' &&
      (!draft.originalPosition || Number(draft.originalPosition) <= 0)
    ) {
      setError(`Falta la posición de ${entry.drivers?.name}.`)
      return
    }

    payload.push({
      entry_id: entry.id,
      driver_id: driverId,
      team_id: entry.team_id,
      original_position: draft.originalPosition
        ? Number(draft.originalPosition)
        : null,
      original_time: draft.originalTime || null,
original_difference: null,
      status: draft.status,
      participation_type: draft.participationType,
      is_pole: draft.isPole,
      is_fastest_lap: draft.isFastestLap,
      time_penalty_seconds: getEffectiveTimePenalty(draft),
      points_deduction: Number(draft.pointsDeduction) || 0,
      notes: null
    })
  }

  for (const reserve of reserveDrafts) {
    if (
      reserve.status === 'classified' &&
      (!reserve.originalPosition || Number(reserve.originalPosition) <= 0)
    ) {
      setError(`Falta la posición de la reserva ${reserve.name}.`)
      return
    }

    payload.push({
      entry_id: null,
      driver_id: reserve.driverId,
      team_id: null,
      original_position: reserve.status === 'classified'
  ? officialPositionByKey[reserve.id] ?? null
  : null,
      original_time: reserve.originalTime || null,
      original_difference: null,
      status: reserve.status,
      participation_type: 'reserva',
      is_pole: reserve.isPole,
      is_fastest_lap: reserve.isFastestLap,
      time_penalty_seconds: getEffectiveTimePenalty(reserve),
      points_deduction: Number(reserve.pointsDeduction) || 0,
      notes: null
    })
  }

  if (payload.length === 0) {
    setError('No hay participantes para guardar.')
    return
  }

  const driverIds = payload.map(item => item.driver_id)
  if (new Set(driverIds).size !== driverIds.length) {
    setError('Un mismo piloto no puede aparecer dos veces en esta carrera.')
    return
  }

  const positions = payload
    .filter(item => item.status === 'classified')
    .map(item => item.original_position)

  if (new Set(positions).size !== positions.length) {
    setError('Hay posiciones repetidas. Revisa la captura.')
    return
  }

  const confirmed = window.confirm(
    '¿Confirmas guardar estos resultados? Se incluirán todos los pilotos inscritos y las reservas agregadas. Los resultados anteriores de esta carrera se actualizarán.'
  )

  if (!confirmed) return

  setSavingResults(true)

  try {
    const { data, error: saveError } = await supabase.rpc(
      'admin_save_race_results',
      {
        p_race_id: selectedRace,
        p_results: payload
      }
    )

    if (saveError) throw saveError

    if (!data?.success) {
      throw new Error(data?.message || 'No se pudieron guardar los resultados.')
    }

    setSuccess(
      `Resultados guardados correctamente. Participantes registrados: ${data.saved_count}.`
    )

    await loadEntries(selectedDivision)

  } catch (err) {
    console.error('Error guardando resultados:', err)
    setError(err.message || 'Ocurrió un error al guardar los resultados.')
  } finally {
    setSavingResults(false)
  }
}


  useEffect(() => {
    loadInitialData()
  }, [])

  useEffect(() => {
    if (selectedDivision) {
      setResultDrafts({})
      setReserveDrafts([])
      setReplacementDrafts([])
      setReplacementForm({ entryId: '', driverId: '' })
      setReserveForm({ name: '', gt7Id: '' })
      loadRaces(selectedDivision)
    } else {
      setRaces([])
      setSelectedRace('')
      setEntries([])
    }
  }, [selectedDivision])

  useEffect(() => {
    if (selectedRace && selectedDivision) {
      loadEntries(selectedDivision)
    } else {
      setEntries([])
      setResultDrafts({})
      setReserveDrafts([])
      setReplacementDrafts([])
    }
  }, [selectedRace, selectedDivision])

  const currentRace = races.find(
    race => race.id === selectedRace
  )
  // Posiciones oficiales calculadas en vivo, incluyendo reservas.
  // Los gaps se comparan respecto al ganador; las vueltas perdidas quedan al final.
  const allRankedDrafts = [
    ...entries.map((entry, index) => ({ key: entry.id, draft: getResultDraft(entry.id), index })),
    ...reserveDrafts.map((reserve, index) => ({ key: reserve.id, draft: reserve, index: entries.length + index })),
    ...replacementDrafts.map((replacement, index) => ({ key: `replacement-${replacement.entryId}`, draft: replacement, index: entries.length + reserveDrafts.length + index })),
  ]

  const classifiedForRanking = allRankedDrafts
    .filter(item => item.draft.status === 'classified' && Number(item.draft.originalPosition) > 0)
    .sort((a, b) => {
      const aLaps = hasLapResult(a.draft.originalTime)
      const bLaps = hasLapResult(b.draft.originalTime)
      if (aLaps !== bLaps) return aLaps ? 1 : -1
      if (aLaps && bLaps) {
        return Number(a.draft.originalPosition) - Number(b.draft.originalPosition)
      }

      const aRaw = parseRaceTime(a.draft.originalTime)
      const bRaw = parseRaceTime(b.draft.originalTime)
      if (aRaw === null || bRaw === null) {
        return Number(a.draft.originalPosition) - Number(b.draft.originalPosition)
      }

      const aWinner = Number(a.draft.originalPosition) === 1 && !String(a.draft.originalTime).trim().startsWith('+')
      const bWinner = Number(b.draft.originalPosition) === 1 && !String(b.draft.originalTime).trim().startsWith('+')
      const aScore = (aWinner ? 0 : aRaw) + getEffectiveTimePenalty(a.draft)
      const bScore = (bWinner ? 0 : bRaw) + getEffectiveTimePenalty(b.draft)
      return aScore - bScore || Number(a.draft.originalPosition) - Number(b.draft.originalPosition)
    })

  const officialPositionByKey = Object.fromEntries(
    classifiedForRanking.map((item, index) => [item.key, index + 1])
  )

  // Unificar titulares y reemplazos en una sola lista para que compartan
  // el orden oficial: clasificados, DNF, DSQ y finalmente DNS.
  const sortedEntries = [
    ...entries.map((entry, index) => ({
      ...entry,
      _rowType: 'entry',
      _draft: getResultDraft(entry.id),
      _originalIndex: index
    })),
    ...replacementDrafts.map((replacement, index) => {
      const originalEntry = entries.find(entry => entry.id === replacement.entryId)
      const replacementDriver = driverCatalog.find(driver => driver.id === replacement.driverId)
      return {
        id: `replacement-${replacement.entryId}`,
        _rowType: 'replacement',
        _draft: replacement,
        _replacement: replacement,
        _originalEntry: originalEntry,
        _replacementDriver: replacementDriver,
        _originalIndex: entries.length + index
      }
    })
  ].filter(row => row._rowType !== 'replacement' || row._originalEntry)
    .sort((a, b) => {
      const statusOrder = { classified: 0, dnf: 1, dsq: 2, dns: 3 }
      const orderA = statusOrder[a._draft.status] ?? 4
      const orderB = statusOrder[b._draft.status] ?? 4
      if (orderA !== orderB) return orderA - orderB
      const posA = officialPositionByKey[a.id] ?? Number.MAX_SAFE_INTEGER
      const posB = officialPositionByKey[b.id] ?? Number.MAX_SAFE_INTEGER
      return posA - posB || a._originalIndex - b._originalIndex
    })

  if (loading) {
    return (
      <section className="admin-results-page">
        <p>Cargando gestión de resultados...</p>
      </section>
    )
  }

  if (!isAdmin) {
    return (
      <section className="admin-results-page">
        <div className="admin-results-access-error">
          <ShieldCheck size={38} />
          <h2>ACCESO RESTRINGIDO</h2>
          <p>{error}</p>
        </div>
      </section>
    )
  }

  return (
    <section className="admin-results-page">

      <div className="admin-results-header">
        <div>
          <span className="section-kicker">
            ORU RACING TEAM · ADMINISTRACIÓN
          </span>

          <h1>GESTIÓN DE RESULTADOS.</h1>

          <p>
            Selecciona una carrera para administrar sus resultados oficiales.
          </p>
        </div>

        <button
          className="admin-results-refresh"
          onClick={loadInitialData}
          disabled={loading}
        >
          <RefreshCw size={16} />
          ACTUALIZAR
        </button>
      </div>

      {error && (
        <div className="admin-results-message error">
          <AlertCircle size={17} />
          {error}
        </div>
      )}

      <div className="admin-results-selection">

        <div className="admin-results-section-heading">
          <div>
            <span>CONFIGURACIÓN DE CARRERA</span>
            <h2>SELECCIONAR EVENTO</h2>
          </div>

          <Flag size={23} />
        </div>

        <div className="admin-results-fields">

          <label>
            TEMPORADA
            <select
              value={selectedSeason}
              onChange={event => onSeasonChange(event.target.value)}
            >
              <option value="9">Temporada 9 · 2026</option>
              <option value="10">Temporada 10</option>
            </select>
          </label>

          <label>
            LIGA
            <select
              value={selectedDivision}
              onChange={event => {
                          setResultDrafts({})
                setReserveDrafts([])
                setReserveForm({ name: '', gt7Id: '' })
                setSelectedDivision(event.target.value)
              }}
            >
              <option value="">Seleccionar liga</option>

              {divisions.map(division => (
                <option key={division.id} value={division.id}>
                  {division.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            CARRERA
            <select
              value={selectedRace}
              onChange={event => {
                          setResultDrafts({})
                setReserveDrafts([])
                setReserveForm({ name: '', gt7Id: '' })
                setSelectedRace(event.target.value)
              }}
              disabled={!selectedDivision || loadingRaces}
            >
              <option value="">
                {loadingRaces
                  ? 'Cargando carreras...'
                  : 'Seleccionar carrera'}
              </option>

              {races.map(race => (
                <option key={race.id} value={race.id}>
                  Fecha {race.round_number} · {race.circuits?.name || 'Circuito'}
                </option>
              ))}
            </select>
          </label>

        </div>

        {loadingRaces && (
          <p className="admin-results-loading">
            Cargando carreras de la liga...
          </p>
        )}

        {!loadingRaces && selectedDivision && races.length === 0 && !error && (
          <p className="admin-results-empty">
            No se encontraron carreras para esta liga.
          </p>
        )}

      </div>

      {currentRace && (
        <div className="admin-results-race-panel">

          <div className="admin-results-section-heading">
            <div>
              <span>EVENTO SELECCIONADO</span>
              <h2>FECHA {currentRace.round_number}</h2>
            </div>

            <Trophy size={23} />
          </div>

          <div className="admin-results-race-details">

            <div>
              <CalendarDays size={20} />
              <span>CIRCUITO</span>
              <strong>
                {currentRace.circuits?.name || 'Sin circuito'}
              </strong>
            </div>

            <div>
              <Flag size={20} />
              <span>DIVISIÓN</span>
              <strong>
                {currentRace.divisions?.name || 'Sin división'}
              </strong>
            </div>

            <div className="admin-results-race-status-card">
              <ShieldCheck size={20} />
              <span>ESTADO</span>
              <strong>
                {currentRace.status || 'Pendiente'}
              </strong>
            </div>

          </div>

          <div className="admin-results-entries">

            <div className="admin-results-section-heading">
              <div>
                <span>INSCRIPCIONES DE LA TEMPORADA</span>
                <h2>INGRESO DE RESULTADOS · PILOTOS DE LA LIGA</h2>
              </div>

              <div className="admin-results-heading-actions">
                <button
                  type="button"
                  className="admin-results-save-button"
                  onClick={saveRaceResults}
                  disabled={savingResults || loadingEntries || completingRace}
                >
                  <span className="admin-results-save-icon">▣</span>
                  {savingResults
                    ? 'GUARDANDO...'
                    : hasExistingResults
                      ? 'ACTUALIZAR RESULTADOS'
                      : 'GUARDAR RESULTADOS'}
                </button>

                <button
                  type="button"
                  className="admin-results-complete-button"
                  onClick={markRaceCompleted}
                  disabled={
                    completingRace || savingResults || loadingEntries ||
                    !hasExistingResults || currentRace.status === 'completed'
                  }
                  title={currentRace.status === 'completed'
                    ? 'Esta carrera ya está completada'
                    : 'Marcar esta carrera como completada'}
                >
                  <CheckCircle2 size={16} />
                  {completingRace
                    ? 'COMPLETANDO...'
                    : currentRace.status === 'completed'
                      ? 'CARRERA COMPLETADA'
                      : 'MARCAR COMO COMPLETADA'}
                </button>

                <Users size={23} />
              </div>
            </div>

            {loadingEntries ? (
              <p className="admin-results-loading">
                Cargando pilotos inscritos...
              </p>
            ) : (
              <>
                <div className="admin-results-entries-summary">
                  <strong>{entries.length}</strong>
                  <span>PILOTOS INSCRITOS</span>
                </div>

                <div className="admin-results-table-wrapper">
                  <table className="admin-results-table admin-results-entry-table">
                    <thead>
                      <tr>
                        <th>PILOTO</th><th>GT7 ID</th><th>EQUIPO</th>
                      
<th className="art-col-position">POS. GT7</th><th className="art-col-time">TIEMPO GT7</th><th className="art-col-adjusted">TIEMPO AJUSTADO</th>
                        <th>ESTADO</th><th>ROL / REEMPLAZO</th><th>POLE</th><th>V. RÁPIDA</th>
                        <th>PEN. TIEMPO (s)</th><th>DESC. PUNTOS</th><th>PTS. PRELIMINARES</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedEntries.map(entry => {
                        if (entry._rowType === 'replacement') {
                          const replacement = entry._replacement
                          const originalEntry = entry._originalEntry
                          const replacementDriver = entry._replacementDriver
                          const replacementKey = entry.id
                          const updateReplacement = (field, value) => setReplacementDrafts(current => current.map(item => item.entryId === replacement.entryId ? { ...item, [field]: value } : item))
                          const replacementDNS = replacement.status === 'dns'
                          return (
                            <tr key={replacementKey} className="admin-results-replacement-row">
                              <td><div className="admin-results-driver">
                                <span className={`admin-results-official-position ${Number(officialPositionByKey[replacementKey]) === 1 ? 'position-gold' : Number(officialPositionByKey[replacementKey]) === 2 ? 'position-silver' : Number(officialPositionByKey[replacementKey]) === 3 ? 'position-bronze' : 'position-standard'}`}>{officialPositionByKey[replacementKey] ?? '—'}</span>
                                {replacementDriver?.photo_path ? <img src={getPhotoUrl(replacementDriver.photo_path)} alt={replacement.name} /> : <div className="admin-results-driver-placeholder">ORU</div>}
                                <div><strong>{replacement.name}</strong><small>Reemplazo de {originalEntry.drivers?.name || 'titular'}</small></div>
                              </div></td>
                              <td>{replacement.gt7Id}</td>
                              <td><div className="admin-results-team">{originalEntry.teams?.logo_path && <img src={getPhotoUrl(originalEntry.teams.logo_path)} alt={originalEntry.teams.name} />}{originalEntry.teams?.name || 'Sin equipo'}</div></td>
                              <td className="art-col-position"><input className="admin-results-entry-input numeric" type="number" min="1" value={replacement.originalPosition} disabled={replacementDNS} onChange={event => updateReplacement('originalPosition', event.target.value)} /></td>
                              <td className="art-col-time"><input className="admin-results-entry-input time" value={replacement.originalTime} disabled={replacementDNS} placeholder="Tiempo / diferencia" onChange={event => updateReplacement('originalTime', event.target.value)} /></td>
                              <td className="art-col-adjusted"><strong>{getAdjustedTime(replacement.originalTime, getEffectiveTimePenalty(replacement))}</strong></td>
                              <td><select className="admin-results-entry-select" value={replacement.status} onChange={event => updateReplacement('status', event.target.value)}><option value="classified">Clasificado</option><option value="dnf">DNF</option><option value="dns">DNS</option><option value="dsq">DSQ</option></select></td>
                              <td className="admin-results-role-cell"><span className="admin-results-reserve-tag">REEMPLAZO</span></td>
                              <td className="admin-results-check-cell"><input type="checkbox" checked={replacement.isPole} disabled={replacementDNS} onChange={event => updateReplacement('isPole', event.target.checked)} /></td>
                              <td className="admin-results-check-cell"><input type="checkbox" checked={replacement.isFastestLap} disabled={replacementDNS} onChange={event => updateReplacement('isFastestLap', event.target.checked)} /></td>
                              <td><input className="admin-results-entry-input numeric" type="number" min="0" value={replacement.timePenaltySeconds} disabled={replacementDNS || hasLapResult(replacement.originalTime)} onChange={event => updateReplacement('timePenaltySeconds', event.target.value)} /></td>
                              <td><input className="admin-results-entry-input numeric" type="number" min="0" value={replacement.pointsDeduction} disabled={replacementDNS} onChange={event => updateReplacement('pointsDeduction', event.target.value)} /></td>
                              <td className="admin-results-points-cell">{getDraftPoints(replacement, officialPositionByKey[replacementKey])}</td>
                            </tr>
                          )
                        }
                        const driver = entry.drivers
                        const team = entry.teams
                        const draft = getResultDraft(entry.id)
                        const isDNS = draft.status === 'dns'
                        const reliefEntry = reliefCandidates.find(item => item.id === draft.reliefEntryId)
                        const participantDriver = draft.participationType === 'relevo'
                          ? reliefEntry?.drivers || driver
                          : driver
                        return (
                          <tr key={entry.id}>
                            <td>
                              <div className="admin-results-driver">
                                <span
                                  className={`admin-results-official-position ${
                                    Number(officialPositionByKey[entry.id]) === 1 ? 'position-gold' :
                                    Number(officialPositionByKey[entry.id]) === 2 ? 'position-silver' :
                                    Number(officialPositionByKey[entry.id]) === 3 ? 'position-bronze' :
                                    'position-standard'
                                  }`}
                                >
                                  {officialPositionByKey[entry.id] ?? "—"}
                                </span>
                                {driver?.photo_path ? <img src={getPhotoUrl(driver.photo_path)} alt={driver.name} /> : <div className="admin-results-driver-placeholder">ORU</div>}
                                <strong>{participantDriver?.name || 'Piloto sin identificar'}</strong>
                                {draft.participationType === 'relevo' && <small>Relevo de {driver?.name}</small>}
                              </div>
                            </td>
                            <td>{participantDriver?.gt7_id || 'Sin GT7 ID'}</td>
                            <td>
                              <div className="admin-results-team">
                                {team?.logo_path && <img src={getPhotoUrl(team.logo_path)} alt={team.name} />}
                                {team?.name || 'Sin equipo'}
                              </div>
                            </td>
                            
                            <td className="art-col-position"><input className="admin-results-entry-input numeric" style={{ width: '100%', maxWidth: 58 }} type="number" min="1" step="1" value={draft.originalPosition} disabled={isDNS} placeholder={isDNS ? '' : '—'} onChange={event => updateResultDraft(entry.id, 'originalPosition', event.target.value)} /></td>
                            <td className="art-col-time">
  <input
    className="admin-results-entry-input time"
    type="text"
    value={draft.originalTime}
    disabled={isDNS}
    placeholder={isDNS ? '' : '54:15.526 / +02.725 / 2 Vueltas'}
    onChange={event =>
      updateResultDraft(entry.id, 'originalTime', event.target.value)
    }
  />
</td>
                            <td className="art-col-adjusted"><strong>{getAdjustedTime(draft.originalTime, getEffectiveTimePenalty(draft))}</strong></td>
                            <td>
                              <select className="admin-results-entry-select" value={draft.status} onChange={event => {
                                const nextStatus = event.target.value
                                if (nextStatus === 'dns') {
                                  setResultDrafts(current => ({
                                    ...current,
                                    [entry.id]: {
                                      ...getResultDraft(entry.id),
                                      status: 'dns',
                                      originalPosition: '',
                                      originalTime: '',
                                      originalDifference: '',
                                      participationType: 'titular',
                                      reliefEntryId: '',
                                      isPole: false,
                                      isFastestLap: false,
                                      timePenaltySeconds: '0',
                                      pointsDeduction: '0'
                                    }
                                  }))
                                } else {
                                  updateResultDraft(entry.id, 'status', nextStatus)
                                }
                              }}>
                                <option value="classified">Clasificado</option><option value="dnf">DNF</option><option value="dns">DNS</option><option value="dsq">DSQ</option>
                              </select>
                            </td>
                            <td className="admin-results-role-cell">
                              <select className="admin-results-entry-select" value={draft.participationType} disabled={isDNS}
                                onChange={event => {
                                  updateResultDraft(entry.id, 'participationType', event.target.value)
                                  updateResultDraft(entry.id, 'reliefEntryId', '')
                                }}>
                                <option value="titular">Titular</option>
                                {getReliefOptions(entry).length > 0 && (
                                  <option value="relevo">Relevo</option>
                                )}

                              </select>
                              {draft.participationType === 'relevo' && (
                                <select className="admin-results-entry-select" value={draft.reliefEntryId} disabled={isDNS}
                                  onChange={event => updateResultDraft(entry.id, 'reliefEntryId', event.target.value)}>
                                  <option value="">Seleccionar relevo...</option>
                                  {getReliefOptions(entry).map(candidate => (
                                    <option key={candidate.id} value={candidate.id}>
                                      {candidate.drivers?.name} · {candidate.divisions?.name}
                                    </option>
                                  ))}
                                </select>
                              )}

                            </td>
                            <td className="admin-results-check-cell"><input type="checkbox" checked={draft.isPole} disabled={isDNS} onChange={event => updateResultDraft(entry.id, 'isPole', event.target.checked)} aria-label={`Pole de ${driver?.name || ''}`} /></td>
                            <td className="admin-results-check-cell"><input type="checkbox" checked={draft.isFastestLap} disabled={isDNS} onChange={event => updateResultDraft(entry.id, 'isFastestLap', event.target.checked)} aria-label={`Vuelta rápida de ${driver?.name || ''}`} /></td>
                            <td><input className="admin-results-entry-input numeric" type="number" min="0" step="1" value={draft.timePenaltySeconds} disabled={isDNS || hasLapResult(draft.originalTime)} onChange={event => updateResultDraft(entry.id, 'timePenaltySeconds', event.target.value)} /></td>
                            <td><input className="admin-results-entry-input numeric" type="number" min="0" step="1" value={draft.pointsDeduction} disabled={isDNS} onChange={event => updateResultDraft(entry.id, 'pointsDeduction', event.target.value)} /></td>
                            <td className="admin-results-points-cell">{getDraftPoints(draft, officialPositionByKey[entry.id])}</td>
                          </tr>
                        )
                      })}
                      {reserveDrafts.map(reserve => {
                        const reserveIsDNS = reserve.status === 'dns'
                        const updateReserve = (field, value) => {
                          setReserveDrafts(current =>
                            current.map(item =>
                              item.id === reserve.id ? { ...item, [field]: value } : item
                            )
                          )
                        }

                        return (
                          <tr key={reserve.id} className="admin-results-reserve-row">
                            <td>
                              <div className="admin-results-driver">
                                <span
                                  className={`admin-results-official-position ${
                                    Number(officialPositionByKey[reserve.id]) === 1 ? 'position-gold' :
                                    Number(officialPositionByKey[reserve.id]) === 2 ? 'position-silver' :
                                    Number(officialPositionByKey[reserve.id]) === 3 ? 'position-bronze' :
                                    'position-standard'
                                  }`}
                                >
                                  {officialPositionByKey[reserve.id] ?? '—'}
                                </span>
                                <div className="admin-results-reserve-driver-name">
                                  <strong>{reserve.name}</strong>
                                  <small>Reserva añadida manualmente</small>
                                </div>
                              </div>
                            </td>
                            <td>{reserve.gt7Id}</td>
                            <td>—</td>
                            <td className="art-col-position">
                              <input
                                className="admin-results-entry-input numeric"
                                type="number"
                                min="1"
                                step="1"
                                value={reserve.originalPosition}
                                disabled={reserveIsDNS}
                                placeholder={reserveIsDNS ? '' : '—'}
                                onChange={event => updateReserve('originalPosition', event.target.value)}
                              />
                            </td>
                            <td className="art-col-time">
                              <input
                                className="admin-results-entry-input time"
                                type="text"
                                value={reserve.originalTime}
                                disabled={reserveIsDNS}
                                placeholder={reserveIsDNS ? '' : '54:15.526 / +02.725 / 2 Vueltas'}
                                onChange={event => updateReserve('originalTime', event.target.value)}
                              />
                            </td>
                            <td className="art-col-adjusted">
                              <strong>{getAdjustedTime(reserve.originalTime, getEffectiveTimePenalty(reserve))}</strong>
                            </td>
                            <td>
                              <select
                                className="admin-results-entry-select"
                                value={reserve.status}
                                onChange={event => {
                                  const nextStatus = event.target.value
                                  if (nextStatus === 'dns') {
                                    setReserveDrafts(current =>
                                      current.map(item =>
                                        item.id === reserve.id
                                          ? {
                                              ...item,
                                              status: 'dns',
                                              originalPosition: '',
                                              originalTime: '',
                                              originalDifference: '',
                                              isPole: false,
                                              isFastestLap: false,
                                              timePenaltySeconds: '0',
                                              pointsDeduction: '0'
                                            }
                                          : item
                                      )
                                    )
                                  } else {
                                    updateReserve('status', nextStatus)
                                  }
                                }}
                              >
                                <option value="classified">Clasificado</option>
                                <option value="dnf">DNF</option>
                                <option value="dns">DNS</option>
                                <option value="dsq">DSQ</option>
                              </select>
                            </td>
                            <td className="admin-results-role-cell">
                              <div className="admin-results-reserve-actions">
                                <span className="admin-results-reserve-tag">Reserva</span>
                                <button
                                  type="button"
                                  className="admin-results-remove-button"
                                  onClick={() =>
                                    setReserveDrafts(current =>
                                      current.filter(item => item.id !== reserve.id)
                                    )
                                  }
                                  title={`Eliminar reserva ${reserve.name}`}
                                  aria-label={`Eliminar reserva ${reserve.name}`}
                                >
                                  <span>×</span>
                                </button>
                              </div>
                            </td>
                            <td className="admin-results-check-cell">
                              <input
                                type="checkbox"
                                checked={reserve.isPole}
                                disabled={reserveIsDNS}
                                onChange={event => updateReserve('isPole', event.target.checked)}
                                aria-label={`Pole de ${reserve.name}`}
                              />
                            </td>
                            <td className="admin-results-check-cell">
                              <input
                                type="checkbox"
                                checked={reserve.isFastestLap}
                                disabled={reserveIsDNS}
                                onChange={event => updateReserve('isFastestLap', event.target.checked)}
                                aria-label={`Vuelta rápida de ${reserve.name}`}
                              />
                            </td>
                            <td>
                              <input
                                className="admin-results-entry-input numeric"
                                type="number"
                                min="0"
                                step="1"
                                value={reserve.timePenaltySeconds}
                                disabled={reserveIsDNS || hasLapResult(reserve.originalTime)}
                                onChange={event => updateReserve('timePenaltySeconds', event.target.value)}
                              />
                            </td>
                            <td>
                              <input
                                className="admin-results-entry-input numeric"
                                type="number"
                                min="0"
                                step="1"
                                value={reserve.pointsDeduction}
                                disabled={reserveIsDNS}
                                onChange={event => updateReserve('pointsDeduction', event.target.value)}
                              />
                            </td>
                            <td className="admin-results-points-cell">
                              {getDraftPoints(reserve, officialPositionByKey[reserve.id])}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>

                  {entries.length === 0 && (
                    <div className="admin-results-empty">
                      No hay pilotos inscritos en esta liga.
                    </div>
                  )}
                </div>
                <div className="admin-results-entry-summary">
                  <span>PILOTOS INCLUIDOS: <strong>{entries.length + reserveDrafts.length + replacementDrafts.length}</strong></span>
                  <span>PUNTOS INDIVIDUALES PRELIMINARES: <strong>{entries.reduce(
  (sum, entry) => sum + getDraftPoints(getResultDraft(entry.id), officialPositionByKey[entry.id]),
  0
) + replacementDrafts.reduce((sum, replacement) => sum + getDraftPoints(replacement, officialPositionByKey[`replacement-${replacement.entryId}`]), 0) + reserveDrafts.reduce(
  (sum, reserve) => sum + getDraftPoints(reserve, officialPositionByKey[reserve.id]),
  0
)}</strong></span>
                </div>
                <div className="admin-results-reserve-panel admin-results-replacement-panel">
                  <h3>AÑADIR REEMPLAZO PARA ESTA CARRERA</h3>
                  <p>El titular quedará como DNS. El reemplazo sumará puntos individuales y para el equipo del titular.</p>
                  <div className="admin-results-reserve-fields">
                    <select value={replacementForm.entryId} onChange={event => setReplacementForm(current => ({ ...current, entryId: event.target.value }))}>
                      <option value="">Seleccionar titular...</option>
                      {entries.filter(entry => !replacementDrafts.some(item => item.entryId === entry.id)).map(entry => <option key={entry.id} value={entry.id}>{entry.drivers?.name || 'Piloto'} · {entry.teams?.name || 'Sin equipo'}</option>)}
                    </select>
                    <select value={replacementForm.driverId} onChange={event => setReplacementForm(current => ({ ...current, driverId: event.target.value }))}>
                      <option value="">Seleccionar piloto reemplazo...</option>
                      {driverCatalog.filter(driver => driver.id !== entries.find(entry => entry.id === replacementForm.entryId)?.driver_id && !reserveDrafts.some(item => item.driverId === driver.id) && !replacementDrafts.some(item => item.driverId === driver.id) && !entries.some(entry => entry.id !== replacementForm.entryId && (entry.driver_id === driver.id || reliefCandidates.some(candidate => candidate.id === getResultDraft(entry.id).reliefEntryId && candidate.driver_id === driver.id)))).map(driver => <option key={driver.id} value={driver.id}>{driver.name} · {driver.gt7_id || 'Sin GT7 ID'}</option>)}
                    </select>
                    <button type="button" onClick={addReplacement} disabled={!replacementForm.entryId || !replacementForm.driverId}>AÑADIR REEMPLAZO</button>
                  </div>
                  {replacementDrafts.length > 0 && <p className="admin-results-replacement-note">Los reemplazos ya aparecen en la tabla superior. Puedes editar allí sus resultados o quitarlos desde aquí.</p>}
                  {replacementDrafts.map(item => <div className="admin-results-replacement-item" key={item.entryId}><span>{entries.find(entry => entry.id === item.entryId)?.drivers?.name} → <strong>{item.name}</strong></span><button type="button" onClick={() => { setReplacementDrafts(current => current.filter(value => value.entryId !== item.entryId)); setResultDrafts(current => ({ ...current, [item.entryId]: { ...getResultDraft(item.entryId), status: 'classified' } })) }}>Quitar reemplazo</button></div>)}
                </div>
                <div className="admin-results-reserve-panel">
                  <h3>AGREGAR PILOTO RESERVA</h3>
                  <p>Para participantes que no aparecen en la lista de inscritos.</p>
                  <div className="admin-results-reserve-fields">
                    <input
                      type="text"
                      list="admin-results-reserve-drivers"
                      value={reserveSearch}
                      placeholder="Buscar piloto por nombre o GT7 ID..."
                      onChange={event => {
                        const value = event.target.value
                        setReserveSearch(value)
                        const selected = driverCatalog.find(driver =>
                          !reserveDrafts.some(reserve => reserve.driverId === driver.id) &&
                          `${driver.name} · ${driver.gt7_id || 'Sin GT7 ID'}` === value
                        )
                        setReserveForm({ driverId: selected?.id || '' })
                      }}
                    />
                    <datalist id="admin-results-reserve-drivers">
                      {driverCatalog
  .filter(driver =>
    !seasonEntryDriverIds.includes(driver.id) &&
    !reserveDrafts.some(reserve => reserve.driverId === driver.id)
  )
                        .map(driver => (
                          <option
                            key={driver.id}
                            value={`${driver.name} · ${driver.gt7_id || 'Sin GT7 ID'}`}
                          />
                        ))}
                    </datalist>
                    <button type="button" onClick={addReserve}
                      disabled={!reserveForm.driverId}>
                      AGREGAR RESERVA
                    </button>
                  </div>
                  {reserveDrafts.length > 0 && (
                    <div className="admin-results-reserve-list">
                      {reserveDrafts.map(reserve => (
                        <div key={reserve.id}>
                          <strong>{reserve.name}</strong> · {reserve.gt7Id}
                          <span>Reserva · puntos individuales</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
{success && (
  <div className="admin-results-message success">
    <ShieldCheck size={17} />
    {success}
  </div>
)}
                <p className="admin-results-table-help"> Los resultados se guardan en Supabase. Al actualizar una carrera,
  se reemplazan los datos anteriores de sus participantes.
  Los relevos representan únicamente a compañeros del mismo equipo.
  Las reservas suman puntos individuales, sin puntos de equipo.</p>
              </>
            )}

          </div>



        </div>
      )}

    </section>
  )
}

function AdminResults() {
  const [selectedSeason, setSelectedSeason] = useState('9')

  return selectedSeason === '9'
    ? <AdminResultsS9 selectedSeason={selectedSeason} onSeasonChange={setSelectedSeason} />
    : <AdminResultsS10 selectedSeason={selectedSeason} onSeasonChange={setSelectedSeason} />
}

export default AdminResults
