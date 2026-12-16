
import { useEffect, useState } from 'react'
import {
  ShieldCheck,
  Flag,
  RefreshCw,
  AlertCircle,
  CalendarDays,
  Trophy,
  Users,
  Upload,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import './AdminResults.css'
import './AdminResults.manual.css'

const SEASON_ID = 'f1264b37-921f-4fae-83d3-bfa32478e9ca'

function AdminResults() {
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)

  const [divisions, setDivisions] = useState([])
  const [races, setRaces] = useState([])
  const [entries, setEntries] = useState([])
  const [reliefCandidates, setReliefCandidates] = useState([])
  const [driverCatalog, setDriverCatalog] = useState([])
  const [reserveDrafts, setReserveDrafts] = useState([])
  const [reserveForm, setReserveForm] = useState({ name: '', gt7Id: '', teamId: '' })

  const [selectedDivision, setSelectedDivision] = useState('')
  const [selectedRace, setSelectedRace] = useState('')

  const [loadingRaces, setLoadingRaces] = useState(false)
  const [loadingEntries, setLoadingEntries] = useState(false)

  const [error, setError] = useState('')
  const [selectedImages, setSelectedImages] = useState([])

  const [resultDrafts, setResultDrafts] = useState({})

  function clearSelectedImages() {
    setSelectedImages(current => {
      current.forEach(image => URL.revokeObjectURL(image.preview))
      return []
    })
  }

  function handleImageSelection(event) {
    const files = Array.from(event.target.files || [])
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp']
    const validFiles = files.filter(file => allowedTypes.includes(file.type))

    if (validFiles.length !== files.length) {
      setError('Algunos archivos no se agregaron. Solo se permiten imágenes JPG, PNG o WEBP.')
    } else {
      setError('')
    }

    const newImages = validFiles.map((file, index) => ({
      id: `${Date.now()}-${index}-${file.name}`,
      file,
      preview: URL.createObjectURL(file)
    }))

    if (newImages.length) {
      setSelectedImages(current => [...current, ...newImages])
    }

    // Permite volver a seleccionar el mismo archivo si hace falta.
    event.target.value = ''
  }

  function removeSelectedImage(imageId) {
    setSelectedImages(current => {
      const imageToRemove = current.find(image => image.id === imageId)
      if (imageToRemove) URL.revokeObjectURL(imageToRemove.preview)
      return current.filter(image => image.id !== imageId)
    })
  }

  const scoringByPosition = {
    1: 25, 2: 20, 3: 16, 4: 13, 5: 11, 6: 9,
    7: 7, 8: 5, 9: 3, 10: 2, 11: 1
  }

  function getResultDraft(entryId) {
    return resultDrafts[entryId] || {
      participated: false,
      originalPosition: '',
      originalTime: '',
      originalDifference: '',
      status: 'classified',
      participationType: 'titular',
      reliefEntryId: '',
      replacementDriverId: '',
      isPole: false,
      isFastestLap: false,
      timePenaltySeconds: '0',
      pointsDeduction: '0'
    }
  }

  function updateResultDraft(entryId, field, value) {
    setResultDrafts(current => ({
      ...current,
      [entryId]: { ...getResultDraft(entryId), [field]: value }
    }))
  }

  function getDraftPoints(draft) {
    if (!draft.participated || draft.status !== 'classified' ||
        ['relevo', 'reserva'].includes(draft.participationType)) return 0
    const base = scoringByPosition[Number(draft.originalPosition)] || 0
    const bonuses = (draft.isPole ? 1 : 0) + (draft.isFastestLap ? 1 : 0)
    const deduction = Math.max(0, Number(draft.pointsDeduction) || 0)
    return Math.max(0, base + bonuses - deduction)
  }

  function getDivisionLevel(name = '') {
    const match = name.match(/(1|2|3)/)
    return match ? Number(match[1]) : null
  }

  function getReliefOptions(entry) {
    const level = getDivisionLevel(divisions.find(item => item.id === selectedDivision)?.name)
    if (!level) return []
    return reliefCandidates.filter(candidate =>
      candidate.team_id === entry.team_id &&
      getDivisionLevel(candidate.divisions?.name) > level
    )
  }

  function getDriverById(driverId) {
    return driverCatalog.find(driver => driver.id === driverId)
  }

  function addReserve() {
    const name = reserveForm.name.trim()
    if (!name || !reserveForm.gt7Id.trim() || !reserveForm.teamId) return
    setReserveDrafts(current => [...current, {
      id: `reserve-${Date.now()}-${current.length}`,
      name,
      gt7Id: reserveForm.gt7Id.trim(),
      teamId: reserveForm.teamId,
      teamName: teamsForReserve.find(team => team.id === reserveForm.teamId)?.name || 'Sin equipo',
      participated: true,
      originalPosition: '',
      originalTime: '',
      originalDifference: '',
      status: 'classified',
      participationType: 'reserva',
      isPole: false,
      isFastestLap: false,
      timePenaltySeconds: '0',
      pointsDeduction: '0'
    }])
    setReserveForm({ name: '', gt7Id: '', teamId: '' })
  }

  const teamsForReserve = [...new Map(entries.filter(entry => entry.teams).map(entry => [entry.team_id, entry.teams])).values()]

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
    if (!divisionId) {
      setEntries([])
      setReliefCandidates([])
      setDriverCatalog([])
      return
    }

    setLoadingEntries(true)
    setError('')
    setEntries([])
    setReliefCandidates([])
    setDriverCatalog([])

    try {
      const [mainResult, allEntriesResult, driversResult] = await Promise.all([
        supabase.from('season_entries').select(`
          id, season_id, division_id, driver_id, team_id, created_at,
          drivers ( id, name, country, photo_path, gt7_id, psn_id ),
          teams ( id, name, logo_path )
        `).eq('season_id', SEASON_ID).eq('division_id', divisionId).order('created_at', { ascending: true }),
        supabase.from('season_entries').select(`
          id, season_id, division_id, driver_id, team_id,
          drivers ( id, name, country, photo_path, gt7_id, psn_id ),
          teams ( id, name, logo_path ),
          divisions ( id, name )
        `).eq('season_id', SEASON_ID),
        supabase.from('drivers').select('id, name, gt7_id, country, photo_path').eq('is_active', true).order('name')
      ])

      if (mainResult.error) throw mainResult.error
      if (allEntriesResult.error) throw allEntriesResult.error
      if (driversResult.error) throw driversResult.error

      setEntries(mainResult.data || [])
      setReliefCandidates((allEntriesResult.data || []).filter(item => item.division_id !== divisionId))
      setDriverCatalog(driversResult.data || [])
    } catch (err) {
      console.error('Error cargando inscripciones:', err)
      setError(err.message || 'No se pudieron cargar los pilotos inscritos.')
    } finally {
      setLoadingEntries(false)
    }
  }

  useEffect(() => {
    loadInitialData()

    return () => {
      setSelectedImages(current => {
        current.forEach(image => {
          URL.revokeObjectURL(image.preview)
        })
        return []
      })
    }
  }, [])

  useEffect(() => {
    if (selectedDivision) {
      clearSelectedImages()
      setResultDrafts({})
      setReserveDrafts([])
      setReserveForm({ name: '', gt7Id: '', teamId: '' })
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
    }
  }, [selectedRace, selectedDivision])

  const currentRace = races.find(
    race => race.id === selectedRace
  )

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
            <input
              type="text"
              value="Temporada 9 · 2026"
              disabled
            />
          </label>

          <label>
            LIGA
            <select
              value={selectedDivision}
              onChange={event => {
                clearSelectedImages()
                setResultDrafts({})
                setReserveDrafts([])
                setReserveForm({ name: '', gt7Id: '', teamId: '' })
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
                clearSelectedImages()
                setResultDrafts({})
                setReserveDrafts([])
                setReserveForm({ name: '', gt7Id: '', teamId: '' })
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

            <div>
              <ShieldCheck size={20} />
              <span>ESTADO</span>
              <strong>
                {currentRace.status || 'Pendiente'}
              </strong>
            </div>

          </div>

          {/* CARGA DE CAPTURAS: SOLO APARECE CON UNA CARRERA SELECCIONADA */}
          <div className="admin-results-upload">

            <div className="admin-results-section-heading">
              <div>
                <span>PROCESAMIENTO DE CARRERA</span>
                <h2>CARGA DE RESULTADOS</h2>
              </div>

              <Upload size={23} />
            </div>

            <p className="admin-results-upload-description">
              Estás preparando las capturas para la Fecha {currentRace.round_number},
              {' '}{currentRace.circuits?.name || 'circuito seleccionado'}.
              Puedes cargar varias imágenes de una misma carrera.
            </p>

            <label className="admin-results-dropzone">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handleImageSelection}
              />

              <div className="admin-results-upload-icon">
                <Upload size={30} />
              </div>

              <strong>SELECCIONAR CAPTURAS</strong>

              <span>
                Selecciona una o varias imágenes de Gran Turismo 7.
              </span>

              <small>FORMATOS: JPG · PNG · WEBP</small>
            </label>

            <div className="admin-results-upload-summary">
              <strong>{selectedImages.length}</strong>

              <span>
                {selectedImages.length === 1
                  ? 'IMAGEN SELECCIONADA'
                  : 'IMÁGENES SELECCIONADAS'}
              </span>

              {selectedImages.length > 0 && (
                <button
                  type="button"
                  onClick={clearSelectedImages}
                >
                  ELIMINAR TODAS
                </button>
              )}
            </div>

            {selectedImages.length > 0 && (
              <div className="admin-results-image-grid">
                {selectedImages.map((image, index) => (
                  <div
                    className="admin-results-image-card"
                    key={image.id}
                  >
                    <img
                      src={image.preview}
                      alt={`Captura ${index + 1}`}
                    />

                    <div className="admin-results-image-info">
                      <span>CAPTURA {index + 1}</span>

                      <button
                        type="button"
                        onClick={() => removeSelectedImage(image.id)}
                        aria-label={`Eliminar captura ${index + 1}`}
                      >
                        ELIMINAR
                      </button>
                    </div>

                    <p>{image.file.name}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="admin-results-processing-info">
              <ShieldCheck size={20} />

              <div>
                <strong>RECONOCIMIENTO AUTOMÁTICO</strong>

                <p>
                  Aquí procesaremos las capturas para detectar posiciones,
                  identificadores GT7, tiempos y vueltas de diferencia.
                  Los resultados serán revisados antes de guardarse.
                </p>
              </div>
            </div>

          </div>

          <div className="admin-results-entries">

            <div className="admin-results-section-heading">
              <div>
                <span>INSCRIPCIONES DE LA TEMPORADA</span>
                <h2>INGRESO DE RESULTADOS · PILOTOS DE LA LIGA</h2>
              </div>

              <Users size={23} />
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
                        <th>PARTICIPÓ</th><th>POS. GT7</th><th>TIEMPO DE CARRERA</th><th>DIFERENCIA / VUELTAS</th>
                        <th>ESTADO</th><th>ROL / REEMPLAZO</th><th>POLE</th><th>V. RÁPIDA</th>
                        <th>PEN. TIEMPO (s)</th><th>DESC. PUNTOS</th><th>PTS. PRELIMINARES</th>
                      </tr>
                    </thead>
                    <tbody>
                      {entries.map(entry => {
                        const driver = entry.drivers
                        const team = entry.teams
                        const draft = getResultDraft(entry.id)
                        const reliefEntry = reliefCandidates.find(item => item.id === draft.reliefEntryId)
                        const replacementDriver = getDriverById(draft.replacementDriverId)
                        const participantDriver = draft.participationType === 'relevo'
                          ? reliefEntry?.drivers || driver
                          : draft.participationType === 'reemplazo'
                            ? replacementDriver || driver
                            : driver
                        const disabled = !draft.participated
                        return (
                          <tr key={entry.id} className={disabled ? 'admin-results-not-participating' : ''}>
                            <td>
                              <div className="admin-results-driver">
                                {driver?.photo_path ? <img src={getPhotoUrl(driver.photo_path)} alt={driver.name} /> : <div className="admin-results-driver-placeholder">ORU</div>}
                                <strong>{participantDriver?.name || 'Piloto sin identificar'}</strong>
                                {draft.participationType === 'reemplazo' && <small>Reemplaza a {driver?.name}</small>}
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
                            <td className="admin-results-check-cell">
                              <input type="checkbox" checked={draft.participated}
                                onChange={event => updateResultDraft(entry.id, 'participated', event.target.checked)}
                                aria-label={`Participó ${driver?.name || ''}`} />
                            </td>
                            <td><input className="admin-results-entry-input numeric" type="number" min="1" step="1" value={draft.originalPosition} disabled={disabled} placeholder="—" onChange={event => updateResultDraft(entry.id, 'originalPosition', event.target.value)} /></td>
                            <td><input className="admin-results-entry-input time" type="text" value={draft.originalTime} disabled={disabled} placeholder="54:15.526" onChange={event => updateResultDraft(entry.id, 'originalTime', event.target.value)} /></td>
                            <td><input className="admin-results-entry-input gap" type="text" value={draft.originalDifference} disabled={disabled} placeholder="+02.725 / 2 Vueltas" onChange={event => updateResultDraft(entry.id, 'originalDifference', event.target.value)} /></td>
                            <td>
                              <select className="admin-results-entry-select" value={draft.status} disabled={disabled} onChange={event => updateResultDraft(entry.id, 'status', event.target.value)}>
                                <option value="classified">Clasificado</option><option value="dnf">DNF</option><option value="dns">DNS</option><option value="dsq">DSQ</option>
                              </select>
                            </td>
                            <td className="admin-results-role-cell">
                              <select className="admin-results-entry-select" value={draft.participationType} disabled={disabled}
                                onChange={event => {
                                  updateResultDraft(entry.id, 'participationType', event.target.value)
                                  updateResultDraft(entry.id, 'reliefEntryId', '')
                                  updateResultDraft(entry.id, 'replacementDriverId', '')
                                }}>
                                <option value="titular">Titular</option>
                                <option value="relevo">Relevo</option>
                                <option value="reemplazo">Reemplazado</option>
                              </select>
                              {draft.participationType === 'relevo' && (
                                <select className="admin-results-entry-select" value={draft.reliefEntryId} disabled={disabled}
                                  onChange={event => updateResultDraft(entry.id, 'reliefEntryId', event.target.value)}>
                                  <option value="">Seleccionar relevo...</option>
                                  {getReliefOptions(entry).map(candidate => (
                                    <option key={candidate.id} value={candidate.id}>
                                      {candidate.drivers?.name} · {candidate.divisions?.name}
                                    </option>
                                  ))}
                                </select>
                              )}
                              {draft.participationType === 'reemplazo' && (
                                <select className="admin-results-entry-select" value={draft.replacementDriverId} disabled={disabled}
                                  onChange={event => updateResultDraft(entry.id, 'replacementDriverId', event.target.value)}>
                                  <option value="">Reemplazado por...</option>
                                  {driverCatalog.filter(driver => driver.id !== entry.driver_id).map(driver => (
                                    <option key={driver.id} value={driver.id}>
                                      {driver.name} · {driver.gt7_id || 'Sin GT7 ID'}
                                    </option>
                                  ))}
                                </select>
                              )}
                            </td>
                            <td className="admin-results-check-cell"><input type="checkbox" checked={draft.isPole} disabled={disabled} onChange={event => updateResultDraft(entry.id, 'isPole', event.target.checked)} aria-label={`Pole de ${driver?.name || ''}`} /></td>
                            <td className="admin-results-check-cell"><input type="checkbox" checked={draft.isFastestLap} disabled={disabled} onChange={event => updateResultDraft(entry.id, 'isFastestLap', event.target.checked)} aria-label={`Vuelta rápida de ${driver?.name || ''}`} /></td>
                            <td><input className="admin-results-entry-input numeric" type="number" min="0" step="0.001" value={draft.timePenaltySeconds} disabled={disabled} onChange={event => updateResultDraft(entry.id, 'timePenaltySeconds', event.target.value)} /></td>
                            <td><input className="admin-results-entry-input numeric" type="number" min="0" step="1" value={draft.pointsDeduction} disabled={disabled} onChange={event => updateResultDraft(entry.id, 'pointsDeduction', event.target.value)} /></td>
                            <td className="admin-results-points-cell">{disabled ? '—' : getDraftPoints(draft)}</td>
                          </tr>
                        )
                      })}
                      {reserveDrafts.map(reserve => (
                        <tr key={reserve.id} className="admin-results-reserve-row">
                          <td><strong>{reserve.name}</strong><small>Reserva añadida manualmente</small></td>
                          <td>{reserve.gt7Id}</td>
                          <td>{reserve.teamName}</td>
                          <td className="admin-results-check-cell"><input type="checkbox" checked disabled /></td>
                          <td><input className="admin-results-entry-input numeric" type="number" min="1" value={reserve.originalPosition}
                            onChange={event => setReserveDrafts(current => current.map(item => item.id === reserve.id ? { ...item, originalPosition: event.target.value } : item))} /></td>
                          <td><input className="admin-results-entry-input time" type="text" value={reserve.originalTime}
                            placeholder="54:15.526"
                            onChange={event => setReserveDrafts(current => current.map(item => item.id === reserve.id ? { ...item, originalTime: event.target.value } : item))} /></td>
                          <td><input className="admin-results-entry-input gap" type="text" value={reserve.originalDifference}
                            placeholder="+02.725 / 2 Vueltas"
                            onChange={event => setReserveDrafts(current => current.map(item => item.id === reserve.id ? { ...item, originalDifference: event.target.value } : item))} /></td>
                          <td>
                            <select className="admin-results-entry-select" value={reserve.status}
                              onChange={event => setReserveDrafts(current => current.map(item => item.id === reserve.id ? { ...item, status: event.target.value } : item))}>
                              <option value="classified">Clasificado</option><option value="dnf">DNF</option><option value="dns">DNS</option><option value="dsq">DSQ</option>
                            </select>
                          </td>
                          <td><span className="admin-results-reserve-tag">Reserva</span></td>
                          <td className="admin-results-check-cell"><input type="checkbox" checked={reserve.isPole} onChange={event => setReserveDrafts(current => current.map(item => item.id === reserve.id ? { ...item, isPole: event.target.checked } : item))} /></td>
                          <td className="admin-results-check-cell"><input type="checkbox" checked={reserve.isFastestLap} onChange={event => setReserveDrafts(current => current.map(item => item.id === reserve.id ? { ...item, isFastestLap: event.target.checked } : item))} /></td>
                          <td><input className="admin-results-entry-input numeric" type="number" min="0" step="0.001" value={reserve.timePenaltySeconds}
                            onChange={event => setReserveDrafts(current => current.map(item => item.id === reserve.id ? { ...item, timePenaltySeconds: event.target.value } : item))} /></td>
                          <td><input className="admin-results-entry-input numeric" type="number" min="0" value={reserve.pointsDeduction}
                            onChange={event => setReserveDrafts(current => current.map(item => item.id === reserve.id ? { ...item, pointsDeduction: event.target.value } : item))} /></td>
                          <td className="admin-results-points-cell">0</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {entries.length === 0 && (
                    <div className="admin-results-empty">
                      No hay pilotos inscritos en esta liga.
                    </div>
                  )}
                </div>
                <div className="admin-results-entry-summary">
                  <span>PARTICIPANTES MARCADOS: <strong>{Object.values(resultDrafts).filter(item => item.participated).length + reserveDrafts.length}</strong></span>
                  <span>PUNTOS INDIVIDUALES PRELIMINARES: <strong>{entries.reduce((sum, entry) => sum + getDraftPoints(getResultDraft(entry.id)), 0)}</strong></span>
                </div>
                <div className="admin-results-reserve-panel">
                  <h3>AGREGAR PILOTO RESERVA</h3>
                  <p>Para participantes que no aparecen en la lista de inscritos.</p>
                  <div className="admin-results-reserve-fields">
                    <input value={reserveForm.name} placeholder="Nombre del piloto"
                      onChange={event => setReserveForm(current => ({ ...current, name: event.target.value }))} />
                    <input value={reserveForm.gt7Id} placeholder="ID de GT7"
                      onChange={event => setReserveForm(current => ({ ...current, gt7Id: event.target.value }))} />
                    <select value={reserveForm.teamId}
                      onChange={event => setReserveForm(current => ({ ...current, teamId: event.target.value }))}>
                      <option value="">Seleccionar equipo...</option>
                      {teamsForReserve.map(team => <option key={team.id} value={team.id}>{team.name}</option>)}
                    </select>
                    <button type="button" onClick={addReserve}
                      disabled={!reserveForm.name.trim() || !reserveForm.gt7Id.trim() || !reserveForm.teamId}>
                      AGREGAR RESERVA
                    </button>
                  </div>
                  {reserveDrafts.length > 0 && (
                    <div className="admin-results-reserve-list">
                      {reserveDrafts.map(reserve => (
                        <div key={reserve.id}>
                          <strong>{reserve.name}</strong> · {reserve.gt7Id} · {reserve.teamName}
                          <span>Reserva · sin puntos</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <p className="admin-results-table-help">Los relevos se seleccionan entre compañeros del mismo equipo inscritos en una liga inferior. Los reemplazos se vinculan al titular sustituido. Los datos son preliminares y todavía no se guardan en Supabase.</p>
              </>
            )}

          </div>



        </div>
      )}

    </section>
  )
}

export default AdminResults
