import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { Trophy, RefreshCw, ShieldCheck, AlertCircle, CheckCircle2, Save, RotateCcw, Crown } from 'lucide-react'
import './AdminChampions.css'

function AdminChampions() {
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const [saving, setSaving] = useState(false)
  const [seasons, setSeasons] = useState([])
  const [divisions, setDivisions] = useState([])
  const [entries, setEntries] = useState([])
  const [champions, setChampions] = useState([])
  const [selectedSeason, setSelectedSeason] = useState('')
  const [selectedDivision, setSelectedDivision] = useState('')
  const [selectedDriver, setSelectedDriver] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('HYPERCAR')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function verifyAdmin() {
    const { data: authData, error: authError } = await supabase.auth.getUser()
    if (authError || !authData.user) throw new Error('Debes iniciar sesión para acceder.')
    const { data, error: adminError } = await supabase.rpc('is_oru_admin')
    if (adminError || data !== true) throw new Error('No tienes permisos para acceder a esta sección.')
    setIsAdmin(true)
  }

  async function loadInitialData() {
    setLoading(true)
    setError('')
    setSuccess('')
    try {
      await verifyAdmin()
      const { data, error: queryError } = await supabase
        .from('seasons')
        .select('id, name, year, season_number, championship_id')
      if (queryError) throw queryError

      const seasonRows = data || []
      const championshipIds = [...new Set(seasonRows.map(row => row.championship_id).filter(Boolean))]
      const { data: championshipRows, error: championshipError } = championshipIds.length
        ? await supabase.from('championships').select('id, name').in('id', championshipIds)
        : { data: [], error: null }
      if (championshipError) throw championshipError

      const championshipMap = new Map((championshipRows || []).map(row => [row.id, row.name]))
      const list = seasonRows
        .map(row => ({
          ...row,
          championship_name: championshipMap.get(row.championship_id) || row.name
        }))
        .sort((a, b) => Number(b.season_number || 0) - Number(a.season_number || 0))

      setSeasons(list)
      const stillExists = list.some(item => item.id === selectedSeason)
      if (!stillExists && list.length) setSelectedSeason(list[0].id)
      if (!list.length) {
        setSelectedSeason('')
        setDivisions([])
        setEntries([])
        setChampions([])
      }
    } catch (err) {
      console.error('Error cargando temporadas:', err)
      setIsAdmin(false)
      setError(err.message || 'No se pudieron cargar las temporadas.')
    } finally {
      setLoading(false)
    }
  }

  async function loadSeasonData(seasonId) {
    if (!seasonId) {
      setDivisions([])
      setEntries([])
      setChampions([])
      setSelectedDivision('')
      setSelectedDriver('')
      return
    }
    setError('')
    setSuccess('')
    setEntries([])
    setSelectedDriver('')
    try {
      const [
        { data: divisionData, error: divisionError },
        { data: championData, error: championError }
      ] = await Promise.all([
        supabase.from('divisions').select('id, name, sort_order')
          .eq('season_id', seasonId).order('sort_order', { ascending: true }),
        supabase.from('season_champions')
          .select('id, season_id, division_id, driver_id, team_id, category')
          .eq('season_id', seasonId)
      ])
      if (divisionError) throw divisionError
      if (championError) throw championError
      const list = divisionData || []
      setDivisions(list)
      setChampions(championData || [])
      setSelectedDivision(current => list.some(item => item.id === current) ? current : (list[0]?.id || ''))
    } catch (err) {
      console.error('Error cargando divisiones y campeones:', err)
      setError('No se pudieron cargar las ligas y campeones de esta temporada.')
      setDivisions([])
      setChampions([])
      setSelectedDivision('')
    }
  }

  async function loadDivisionEntries(seasonId, divisionId, seasonNumber, category, currentChampions = champions) {
    if (!seasonId || !divisionId) {
      setEntries([])
      setSelectedDriver('')
      return
    }

    setError('')
    setEntries([])
    try {
      let list = []

      if (Number(seasonNumber) >= 1 && Number(seasonNumber) <= 8) {
        // Temporadas históricas: se puede elegir cualquier piloto registrado,
        // incluso si no existe una inscripción histórica en season_entries.
        const { data: drivers, error: driversError } = await supabase
          .from('drivers')
          .select('id, name, gt7_id')
          .order('name', { ascending: true })

        if (driversError) throw driversError

        list = (drivers || []).map(driver => ({
          driver_id: driver.id,
          driver_name: driver.name,
          gt7_id: driver.gt7_id || '',
          team_id: null,
          team_name: ''
        }))
      } else {
        // Temporada 9 y futuras: limitar la selección a los pilotos inscritos.
        const { data: rawEntries, error: entriesError } = await supabase
          .from('season_entries')
          .select('driver_id, team_id')
          .eq('season_id', seasonId)
          .eq('division_id', divisionId)
          .not('driver_id', 'is', null)

        if (entriesError) throw entriesError

        const rows = rawEntries || []
        const driverIds = [...new Set(rows.map(row => row.driver_id).filter(Boolean))]
        const teamIds = [...new Set(rows.map(row => row.team_id).filter(Boolean))]
        const [driverResult, teamResult] = await Promise.all([
          driverIds.length
            ? supabase.from('drivers').select('id, name, gt7_id').in('id', driverIds)
            : Promise.resolve({ data: [], error: null }),
          teamIds.length
            ? supabase.from('teams').select('id, name').in('id', teamIds)
            : Promise.resolve({ data: [], error: null })
        ])
        if (driverResult.error) throw driverResult.error
        if (teamResult.error) throw teamResult.error

        const driverMap = new Map((driverResult.data || []).map(row => [row.id, row]))
        const teamMap = new Map((teamResult.data || []).map(row => [row.id, row]))
        const unique = new Map()
        rows.forEach(row => {
          const driver = driverMap.get(row.driver_id)
          if (driver && !unique.has(row.driver_id)) {
            unique.set(row.driver_id, {
              driver_id: row.driver_id,
              driver_name: driver.name,
              gt7_id: driver.gt7_id || '',
              team_id: row.team_id,
              team_name: teamMap.get(row.team_id)?.name || ''
            })
          }
        })
        list = [...unique.values()].sort((a, b) => a.driver_name.localeCompare(b.driver_name, 'es'))
      }

      setEntries(list)
      const existing = currentChampions.find(row => row.division_id === divisionId && (row.category || 'GENERAL') === category)
      setSelectedDriver(existing?.driver_id || '')
    } catch (err) {
      console.error('Error cargando pilotos disponibles:', err)
      setError('No se pudieron cargar los pilotos disponibles para esta temporada y liga.')
      setEntries([])
      setSelectedDriver('')
    }
  }

  useEffect(() => { loadInitialData() }, [])

  useEffect(() => {
    if (isAdmin && selectedSeason) loadSeasonData(selectedSeason)
  }, [selectedSeason, isAdmin])

  const seasonData = useMemo(() => seasons.find(row => row.id === selectedSeason), [seasons, selectedSeason])

  useEffect(() => {
    if (isAdmin && selectedSeason && selectedDivision && seasonData) {
      loadDivisionEntries(selectedSeason, selectedDivision, seasonData.season_number, Number(seasonData.season_number) === 7 ? selectedCategory : 'GENERAL', champions)
    }
  }, [selectedSeason, selectedDivision, isAdmin, seasonData, champions, selectedCategory])

  const divisionData = useMemo(() => divisions.find(row => row.id === selectedDivision), [divisions, selectedDivision])
  const isWecSeason = Number(seasonData?.season_number) === 7
  const activeCategory = isWecSeason ? selectedCategory : 'GENERAL'
  const currentChampion = useMemo(() => champions.find(row => row.division_id === selectedDivision && (row.category || 'GENERAL') === activeCategory), [champions, selectedDivision, activeCategory])
  const selectedEntry = useMemo(() => entries.find(row => row.driver_id === selectedDriver), [entries, selectedDriver])

  function seasonLabel(season) {
    return [
      season.season_number ? `Temporada ${season.season_number}` : '',
      season.championship_name || season.name || '',
      season.year && !(season.championship_name || '').includes(String(season.year)) ? season.year : ''
    ].filter(Boolean).join(' · ') || 'Temporada'
  }

  async function handleSave() {
    if (!selectedSeason || !selectedDivision || !selectedDriver || !selectedEntry) {
      setError('Selecciona una temporada, una liga y un piloto.')
      return
    }
    if (!window.confirm(`¿Confirmas a ${selectedEntry.driver_name} como campeón${isWecSeason ? ` de ${activeCategory}` : ''} de ${divisionData?.name || 'esta liga'}?`)) return

    setSaving(true)
    setError('')
    setSuccess('')
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser()
      if (authError || !authData.user) throw new Error('Tu sesión no está disponible.')
      const { data: adminAccess, error: adminError } = await supabase.rpc('is_oru_admin')
      if (adminError || adminAccess !== true) throw new Error('No tienes permisos de administrador.')

      const { data, error: saveError } = await supabase.from('season_champions')
        .upsert({
          season_id: selectedSeason,
          division_id: selectedDivision,
          driver_id: selectedDriver,
          team_id: selectedEntry.team_id || null,
          category: activeCategory,
          updated_at: new Date().toISOString()
        }, { onConflict: 'season_id,division_id,category' })
        .select('id, season_id, division_id, driver_id, team_id, category')
        .single()
      if (saveError) throw saveError

      setChampions(current => [
        ...current.filter(row => !(row.division_id === selectedDivision && (row.category || 'GENERAL') === activeCategory)),
        data
      ])
      setSuccess(`${selectedEntry.driver_name} quedó registrado como campeón${isWecSeason ? ` de ${activeCategory}` : ''} de ${divisionData?.name}.`)
    } catch (err) {
      console.error('Error guardando campeón:', err)
      setError(err.message || 'No se pudo guardar el campeón.')
    } finally {
      setSaving(false)
    }
  }

  async function handleRemove() {
    if (!currentChampion) return
    if (!window.confirm('¿Deseas retirar el campeón registrado para esta liga?')) return
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      const { data, error: adminError } = await supabase.rpc('is_oru_admin')
      if (adminError || data !== true) throw new Error('No tienes permisos de administrador.')
      const { error: deleteError } = await supabase.from('season_champions')
        .delete().eq('season_id', selectedSeason).eq('division_id', selectedDivision).eq('category', activeCategory)
      if (deleteError) throw deleteError
      setChampions(current => current.filter(row => !(row.division_id === selectedDivision && (row.category || 'GENERAL') === activeCategory)))
      setSelectedDriver('')
      setSuccess('El campeón se retiró del registro correctamente.')
    } catch (err) {
      console.error('Error retirando campeón:', err)
      setError(err.message || 'No se pudo retirar el campeón.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <section className="admin-champions-page"><p className="admin-champions-loading">Cargando gestión de campeones...</p></section>

  if (!isAdmin) {
    return (
      <section className="admin-champions-page">
        <div className="admin-champions-access-error">
          <ShieldCheck size={38} />
          <h2>ACCESO RESTRINGIDO</h2>
          <p>{error || 'No tienes permisos para acceder a esta sección.'}</p>
        </div>
      </section>
    )
  }

  return (
    <section className="admin-champions-page">
      <div className="admin-champions-header">
        <div>
          <span className="section-kicker">ORU RACING TEAM · ADMINISTRACIÓN</span>
          <h1>GESTIÓN DE CAMPEONES.</h1>
          <p>Registra manualmente a los campeones oficiales de cada temporada y liga.</p>
        </div>
        <button className="admin-champions-refresh" type="button" onClick={loadInitialData} disabled={saving}>
          <RefreshCw size={16} /> ACTUALIZAR
        </button>
      </div>

      {error && <div className="admin-champions-message error"><AlertCircle size={17} />{error}</div>}
      {success && <div className="admin-champions-message success"><CheckCircle2 size={17} />{success}</div>}

      <div className="admin-champions-layout">
        <div className="admin-champions-panel">
          <div className="admin-champions-panel-heading">
            <div className="admin-champions-icon"><Trophy size={21} /></div>
            <div>
              <span>REGISTRO HISTÓRICO</span>
              <h2>Asignar campeón</h2>
              <p>Selecciona la temporada, la liga y el piloto campeón correspondiente.</p>
            </div>
          </div>

          <div className="admin-champions-fields">
            <label>
              TEMPORADA
              <select value={selectedSeason} onChange={event => setSelectedSeason(event.target.value)} disabled={!seasons.length || saving}>
                <option value="">Seleccionar temporada...</option>
                {seasons.map(season => <option key={season.id} value={season.id}>{seasonLabel(season)}</option>)}
              </select>
            </label>

            <label>
              LIGA / DIVISIÓN
              <select value={selectedDivision} onChange={event => setSelectedDivision(event.target.value)} disabled={!selectedSeason || !divisions.length || saving}>
                <option value="">Seleccionar liga...</option>
                {divisions.map(division => <option key={division.id} value={division.id}>{division.name}</option>)}
              </select>
            </label>

            {isWecSeason && (
              <label>
                CATEGORÍA
                <select value={selectedCategory} onChange={event => setSelectedCategory(event.target.value)} disabled={!selectedDivision || saving}>
                  <option value="HYPERCAR">Hypercar</option>
                  <option value="GT3">GT3</option>
                </select>
              </label>
            )}

            <label>
              PILOTO CAMPEÓN
              <select value={selectedDriver} onChange={event => setSelectedDriver(event.target.value)} disabled={!selectedDivision || !entries.length || saving}>
                <option value="">Seleccionar piloto...</option>
                {entries.map(entry => (
                  <option key={entry.driver_id} value={entry.driver_id}>
                    {entry.driver_name}{entry.gt7_id ? ` · GT7: ${entry.gt7_id}` : ''}{entry.team_name ? ` · ${entry.team_name}` : ''}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {selectedSeason && divisions.length === 0 && <div className="admin-champions-empty">Esta temporada todavía no tiene ligas o divisiones registradas.</div>}
          {selectedDivision && entries.length === 0 && <div className="admin-champions-empty">No se encontraron pilotos disponibles para esta temporada y liga.</div>}

          <div className="admin-champions-actions">
            <button type="button" className="admin-champions-save" onClick={handleSave} disabled={saving || !selectedDriver || !selectedDivision}>
              <Save size={16} />{saving ? 'GUARDANDO...' : currentChampion ? 'ACTUALIZAR CAMPEÓN' : 'GUARDAR CAMPEÓN'}
            </button>
            {currentChampion && (
              <button type="button" className="admin-champions-remove" onClick={handleRemove} disabled={saving}>
                <RotateCcw size={15} /> RETIRAR REGISTRO
              </button>
            )}
          </div>
        </div>

        <aside className="admin-champions-preview">
          <div className="admin-champions-preview-top"><Crown size={22} /><span>{isWecSeason ? `CAMPEÓN ${activeCategory}` : 'CAMPEÓN DE LA DIVISIÓN'}</span></div>
          {currentChampion ? (
            <>
              <div className="admin-champions-crown"><Trophy size={31} /></div>
              <strong>{entries.find(row => row.driver_id === currentChampion.driver_id)?.driver_name || 'Campeón registrado'}</strong>
              <span>{divisionData?.name || 'División seleccionada'}</span>
              <small>{seasonData ? seasonLabel(seasonData) : ''}</small>
              <div className="admin-champions-registered">CAMPEÓN REGISTRADO</div>
            </>
          ) : (
            <div className="admin-champions-preview-empty">
              <Trophy size={35} />
              <strong>Sin campeón asignado</strong>
              <span>El campeón que registres aparecerá aquí.</span>
            </div>
          )}
        </aside>
      </div>

      <div className="admin-champions-records">
        <div className="admin-champions-records-heading">
          <div><span>RESUMEN DE TEMPORADA</span><h2>Campeones registrados</h2></div>
          <strong>{champions.length} / {divisions.length * (isWecSeason ? 2 : 1)}</strong>
        </div>
        {divisions.length === 0 ? (
          <div className="admin-champions-empty">Selecciona una temporada con divisiones.</div>
        ) : (
          <div className="admin-champions-records-grid">
            {divisions.map(division => {
              const categories = isWecSeason ? ['HYPERCAR', 'GT3'] : ['GENERAL']
              return categories.map(category => {
                const champion = champions.find(row =>
                  row.division_id === division.id && (row.category || 'GENERAL') === category
                )
                const championName = entries.find(row => row.driver_id === champion?.driver_id)?.driver_name
                return (
                  <div className="admin-champions-record" key={`${division.id}-${category}`}>
                    <span>{division.name}{isWecSeason ? ` · ${category}` : ''}</span>
                    <strong>{champion ? (championName || 'Campeón registrado') : 'Pendiente de asignar'}</strong>
                    <small className={champion ? 'assigned' : 'pending'}>{champion ? 'REGISTRADO' : 'PENDIENTE'}</small>
                  </div>
                )
              })
            })}
          </div>
        )}
      </div>
    </section>
  )
}

export default AdminChampions
