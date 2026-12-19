import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Trophy, Crown, Medal, Flag, Search, Award, Users,
  Zap, ChevronRight, LoaderCircle, AlertCircle
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import CountryFlag from '../components/CountryFlag'
import './Palmares.css'

const emptyStats = () => ({
  titles: 0, victories: 0, podiums: 0, poles: 0, fastestLaps: 0, races: 0
})

function getPhotoUrl(path) {
  if (!path) return null
  return path.startsWith('http')
    ? path
    : supabase.storage.from('oru-assets').getPublicUrl(path).data.publicUrl
}

function Palmares() {
  const [drivers, setDrivers] = useState([])
  const [champions, setChampions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState('titles')

  useEffect(() => {
    let active = true

    async function loadData() {
      setLoading(true)
      setError('')
      try {
        const [
          { data: driverRows, error: driverError },
          { data: championRows, error: championError },
          { data: resultRows, error: resultError },
          { data: seasons, error: seasonError },
          { data: divisions, error: divisionError },
          { data: teams, error: teamError },
          { data: championships, error: championshipError }
        ] = await Promise.all([
          supabase.from('drivers').select('id,name,country,photo_path,psn_id,gt7_id,is_active').order('name'),
          supabase.from('season_champions').select('id,season_id,division_id,driver_id,team_id,category'),
          supabase.from('race_results').select('driver_id,finishing_position,status,is_pole_position,is_fastest_lap'),
          supabase.from('seasons').select('id,name,year,season_number,championship_id'),
          supabase.from('divisions').select('id,name,season_id'),
          supabase.from('teams').select('id,name'),
          supabase.from('championships').select('id,name')
        ])

        const queryError = driverError || championError || resultError ||
          seasonError || divisionError || teamError || championshipError
        if (queryError) throw queryError

        const driverMap = Object.fromEntries((driverRows || []).map(x => [x.id, x]))
        const seasonMap = Object.fromEntries((seasons || []).map(x => [x.id, x]))
        const divisionMap = Object.fromEntries((divisions || []).map(x => [x.id, x]))
        const teamMap = Object.fromEntries((teams || []).map(x => [x.id, x]))
        const championshipMap = Object.fromEntries((championships || []).map(x => [x.id, x]))

        const stats = {}
        ;(driverRows || []).forEach(driver => { stats[driver.id] = emptyStats() })

        ;(resultRows || []).forEach(result => {
          const item = stats[result.driver_id]
          if (!item) return
          item.races += 1
          if (result.status === 'classified') {
            const position = Number(result.finishing_position)
            if (position === 1) item.victories += 1
            if (position >= 1 && position <= 3) item.podiums += 1
          }
          if (result.is_pole_position) item.poles += 1
          if (result.is_fastest_lap) item.fastestLaps += 1
        })

        const championList = (championRows || []).map(champion => {
          const season = seasonMap[champion.season_id]
          return {
            ...champion,
            driver: driverMap[champion.driver_id],
            season,
            division: divisionMap[champion.division_id],
            team: teamMap[champion.team_id],
            championship: season ? championshipMap[season.championship_id] : null
          }
        }).filter(item => item.driver && item.season)
          .sort((a, b) =>
            Number(b.season.season_number || 0) - Number(a.season.season_number || 0)
          )

        championList.forEach(champion => {
          if (stats[champion.driver_id]) stats[champion.driver_id].titles += 1
        })

        const driverList = (driverRows || []).map(driver => ({
          ...driver,
          stats: stats[driver.id] || emptyStats()
        }))

        if (!active) return
        setDrivers(driverList)
        setChampions(championList)
      } catch (err) {
        console.error('Error cargando Palmarés:', err)
        if (active) setError('No se pudo cargar la información del palmarés. Revisa los permisos de lectura de Supabase.')
      } finally {
        if (active) setLoading(false)
      }
    }

    loadData()
    return () => { active = false }
  }, [])

  const filteredDrivers = useMemo(() => {
    const term = search.trim().toLowerCase()
    const key = sortBy
    return drivers
      .filter(driver =>
        !term || `${driver.name} ${driver.country || ''} ${driver.gt7_id || ''}`.toLowerCase().includes(term)
      )
      .sort((a, b) =>
        (b.stats[key] || 0) - (a.stats[key] || 0) || a.name.localeCompare(b.name)
      )
  }, [drivers, search, sortBy])

  const championsBySeason = useMemo(() => {
    const groups = new Map()
    champions.forEach(champion => {
      if (!groups.has(champion.season_id)) {
        groups.set(champion.season_id, { season: champion.season, championship: champion.championship, champions: [] })
      }
      groups.get(champion.season_id).champions.push(champion)
    })
    return [...groups.values()].sort((a, b) => Number(b.season?.season_number || 0) - Number(a.season?.season_number || 0))
  }, [champions])

  const ranking = useMemo(() =>
    [...drivers].sort((a, b) =>
      b.stats.titles - a.stats.titles ||
      b.stats.victories - a.stats.victories ||
      a.name.localeCompare(b.name)
    ).slice(0, 10),
  [drivers])

  const records = useMemo(() => {
    const categories = [
      { key: 'victories', label: 'Más victorias', Icon: Trophy, color: 'red' },
      { key: 'podiums', label: 'Más podios', Icon: Medal, color: 'blue' },
      { key: 'poles', label: 'Más pole positions', Icon: Flag, color: 'silver' },
      { key: 'fastestLaps', label: 'Más vueltas rápidas', Icon: Zap, color: 'purple' }
    ]
    return categories.map(record => ({
      ...record,
      driver: [...drivers].filter(d => d.stats[record.key] > 0)
        .sort((a, b) => b.stats[record.key] - a.stats[record.key])[0]
    })).filter(record => record.driver)
  }, [drivers])

  if (loading) return (
    <main className="palmares-page">
      <div className="palmares-state"><LoaderCircle className="palmares-spin" /> Cargando Palmarés...</div>
    </main>
  )

  if (error) return (
    <main className="palmares-page">
      <div className="palmares-state palmares-error"><AlertCircle /> {error}</div>
    </main>
  )

  return (
    <main className="palmares-page">
      <div className="palmares-container">
        <header className="palmares-hero">
          <div>
            <span className="palmares-kicker">ORU RACING TEAM · HISTORIA Y LEGADO</span>
            <h1>PALMAR<span>ÉS</span></h1>
            <p>Los nombres, títulos y récords que construyen nuestra historia.</p>
          </div>
          <div className="palmares-hero-emblem"><Trophy size={54} /><span>HISTORIA<br />EN PISTA</span></div>
        </header>

        <section className="palmares-section hall-section">
          <div className="palmares-section-heading hall-heading">
            <div>
              <span className="palmares-section-kicker">EL LEGADO</span>
              <h2><Crown /> SALÓN DE LOS CAMPEONES</h2>
              <p>Los campeones que han hecho historia en ORU.</p>
            </div>
            <span className="palmares-count">{champions.length} TÍTULOS</span>
          </div>
          {championsBySeason.length ? (
            <div className="hall-seasons">
              {championsBySeason.map(group => (
                <section className="hall-season-group" key={group.season.id}>
                  <div className="hall-season-heading">
                    <div className="hall-season-number"><span>TEMPORADA</span><strong>{String(group.season.season_number ?? '—').padStart(2, '0')}</strong></div>
                    <div className="hall-season-title">
                      <h3>{group.championship?.name || group.season.name}</h3>
                      <span>{group.season.year || 'Archivo histórico'} · {group.champions.length} {group.champions.length === 1 ? 'campeón' : 'campeones'}</span>
                    </div>
                    <div className="hall-season-rule" />
                    <Trophy className="hall-season-trophy" size={22} />
                  </div>
                  <div className="hall-season-champions">
                    {group.champions.map(champion => (
                      <article className="hall-winner-card" key={champion.id}>
                        <div className="hall-winner-category">
                          <span>{champion.division?.name || 'División'}</span>
                          {champion.category && champion.category !== 'GENERAL' && <span>{champion.category === 'HYPERCAR' ? 'HYPERCAR' : 'GT3'}</span>}
                        </div>
                        <div className="hall-winner-main">
                          <div className="hall-photo">
                            {champion.driver.photo_path ? <img src={getPhotoUrl(champion.driver.photo_path)} alt={champion.driver.name} /> : <Users size={30} />}
                          </div>
                          <div className="hall-driver-name">
                            <strong>{champion.driver.name}</strong>
                            <span className="hall-driver-country">
                              {champion.driver.country && <CountryFlag country={champion.driver.country} size={15} />}
                              {champion.driver.country || 'País no registrado'}
                            </span>
                            <div className="hall-driver-ids">
                              <small><b>PSN ID</b> {champion.driver.psn_id || '—'}</small>
                              <small><b>GT7 ID</b> {champion.driver.gt7_id || '—'}</small>
                            </div>
                            {champion.team?.name && <small className="hall-driver-team">{champion.team.name}</small>}
                          </div>
                          <div className="hall-winner-medal"><Crown size={23} /></div>
                        </div>
                        <Link to={`/pilotos/${champion.driver_id}`} className="hall-profile-link">VER PERFIL <ChevronRight size={15} /></Link>
                      </article>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : <p className="palmares-empty">Todavía no hay campeones registrados.</p>}
        </section>

        <section className="palmares-section">
          <div className="palmares-section-heading">
            <div><span className="palmares-section-kicker">ÉXITO ACUMULADO</span><h2><Trophy /> Ranking histórico</h2><p>Pilotos ordenados por cantidad de títulos oficiales.</p></div>
          </div>
          <div className="palmares-table-wrap">
            <table className="palmares-table">
              <thead><tr><th>#</th><th>PILOTO</th><th>TÍTULOS</th><th>VICTORIAS</th><th>PODIOS</th><th>POLES</th></tr></thead>
              <tbody>
                {ranking.map((driver, index) => (
                  <tr key={driver.id}>
                    <td><span className={`rank-number rank-${index + 1}`}>{String(index + 1).padStart(2, '0')}</span></td>
                    <td>
                      <Link className="palmares-driver-cell" to={`/pilotos/${driver.id}`}>
                        <span className="palmares-mini-photo">{driver.photo_path ? <img src={getPhotoUrl(driver.photo_path)} alt="" /> : <Users size={18} />}</span>
                        <span>
  <strong>{driver.name}</strong>
  <small className="palmares-country">
    {driver.country && <CountryFlag country={driver.country} size={13} />}
    {driver.country || 'ORU Racing Team'}
  </small>
</span>
                      </Link>
                    </td>
                    <td className="gold-number">{driver.stats.titles}</td>
                    <td>{driver.stats.victories}</td>
                    <td>{driver.stats.podiums}</td>
                    <td>{driver.stats.poles}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="palmares-section">
          <div className="palmares-section-heading">
            <div><span className="palmares-section-kicker">MARCAS DESTACADAS</span><h2><Award /> Récords históricos</h2><p>Los registros individuales más destacados de la competición.</p></div>
          </div>
          <div className="records-grid">
            {records.map(({ key, label, Icon, color, driver }) => (
              <article className={`record-card record-${color}`} key={key}>
                <div className="record-icon"><Icon size={22} /></div>
                <span>{label}</span>
                <strong>{driver.stats[key]}</strong>
                <Link to={`/pilotos/${driver.id}`}>{driver.name} <ChevronRight size={14} /></Link>
              </article>
            ))}
            {!records.length && <p className="palmares-empty">Todavía no hay récords disponibles.</p>}
          </div>
        </section>

        <section className="palmares-section drivers-directory" id="pilotos-oru">
          <div className="palmares-section-heading directory-heading">
            <div><span className="palmares-section-kicker">NUESTRA COMUNIDAD</span><h2><Users /> Pilotos ORU</h2><p>Explora los pilotos y consulta sus trayectorias.</p></div>
            <span className="palmares-count">{drivers.length} PILOTOS</span>
          </div>
          <div className="directory-controls">
            <label className="palmares-search"><Search size={18} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar piloto, país o GT7 ID..." /></label>
            <select value={sortBy} onChange={event => setSortBy(event.target.value)} aria-label="Ordenar pilotos">
              <option value="titles">Ordenar: títulos</option>
              <option value="victories">Ordenar: victorias</option>
              <option value="podiums">Ordenar: podios</option>
              <option value="poles">Ordenar: poles</option>
              <option value="fastestLaps">Ordenar: vueltas rápidas</option>
              <option value="races">Ordenar: carreras</option>
            </select>
          </div>
          <div className="directory-grid">
            {filteredDrivers.map(driver => (
              <Link to={`/pilotos/${driver.id}`} className="directory-driver" key={driver.id}>
                <div className="directory-photo">{driver.photo_path ? <img src={getPhotoUrl(driver.photo_path)} alt={driver.name} /> : <Users size={25} />}</div>
                <div className="directory-driver-info">
                  <strong>{driver.name}</strong>
                  <span className="directory-country">
  {driver.country && <CountryFlag country={driver.country} size={13} />}
  {driver.country || 'País no registrado'}
</span>
                  <small>{driver.gt7_id || 'GT7 ID no registrado'}</small>
                </div>
                <ChevronRight className="directory-arrow" size={18} />
              </Link>
            ))}
            {!filteredDrivers.length && <p className="palmares-empty">No encontramos pilotos con esa búsqueda.</p>}
          </div>
        </section>
      </div>
    </main>
  )
}

export default Palmares
