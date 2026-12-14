
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

function SeasonStandings() {
  const [activeDivision, setActiveDivision] = useState('')
  const [divisions, setDivisions] = useState([])
  const [drivers, setDrivers] = useState([])
  const [teams, setTeams] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  function getAssetUrl(path) {
    if (!path) return null

    return path.startsWith('http')
      ? path
      : supabase.storage.from('oru-assets').getPublicUrl(path).data.publicUrl
  }

  useEffect(() => {
    async function loadStandings() {
      const { data: championship, error: championshipError } =
        await supabase
          .from('championships')
          .select('id')
          .eq('slug', 'oru-super-formula')
          .maybeSingle()

      if (championshipError || !championship) {
        setError('No se encontró el campeonato.')
        setLoading(false)
        return
      }

      const { data: season, error: seasonError } = await supabase
        .from('seasons')
        .select('id')
        .eq('championship_id', championship.id)
        .eq('season_number', 9)
        .maybeSingle()

      if (seasonError || !season) {
        setError('No se pudo cargar la Temporada 9.')
        setLoading(false)
        return
      }

      const [
        { data: divisionData, error: divisionError },
        { data: driverStandings, error: driverError },
        { data: teamStandings, error: teamError },
        { data: driverData, error: driversError },
        { data: teamData, error: teamsError }
      ] = await Promise.all([
        supabase
          .from('divisions')
          .select('id, name, sort_order')
          .eq('season_id', season.id)
          .order('sort_order'),

        supabase
          .from('season_final_driver_standings')
          .select('*')
          .eq('season_id', season.id),

        supabase
          .from('season_final_team_standings')
          .select('*')
          .eq('season_id', season.id),

        supabase
          .from('drivers')
          .select('id, name, photo_path'),

        supabase
          .from('teams')
          .select('id, name, logo_path')
      ])

      if (
        divisionError ||
        driverError ||
        teamError ||
        driversError ||
        teamsError
      ) {
        setError('No se pudieron cargar las clasificaciones.')
        setLoading(false)
        return
      }

      const driverMap = Object.fromEntries(
        (driverData || []).map(driver => [driver.id, driver])
      )

      const teamMap = Object.fromEntries(
        (teamData || []).map(team => [team.id, team])
      )

      const formattedDrivers = (driverStandings || [])
        .map(row => ({
          ...row,
          driver: driverMap[row.driver_id],
          team: teamMap[row.team_id],
          points: Number(row.points || 0)
        }))
        .sort((a, b) => Number(a.position) - Number(b.position))

      const formattedTeams = (teamStandings || [])
        .map(row => ({
          ...row,
          team: teamMap[row.team_id],
          points: Number(row.points || 0)
        }))
        .sort((a, b) => Number(a.position) - Number(b.position))

      setDivisions(divisionData || [])
      setActiveDivision(divisionData?.[0]?.id || '')
      setDrivers(formattedDrivers)
      setTeams(formattedTeams)
      setLoading(false)
    }

    loadStandings()
  }, [])

  const divisionDrivers = drivers.filter(
    driver => driver.division_id === activeDivision
  )

  const visibleDrivers = divisionDrivers.slice(0, 3)
  const nextDrivers = divisionDrivers.slice(3, 6)
  const topTeams = teams.slice(0, 3)

  if (loading) {
    return (
      <section className="content-section standings-section">
        <div className="team-standings-message">
          Cargando clasificaciones...
        </div>
      </section>
    )
  }

  if (error) {
    return (
      <section className="content-section standings-section">
        <div className="team-standings-message error">{error}</div>
      </section>
    )
  }

  return (
    <section className="content-section standings-section">

      <div className="section-heading">
        <div>
          <span className="section-kicker">ORU SUPER FORMULA 2026</span>
          <h2>Resultados del <span>campeonato.</span></h2>
          <p>Las posiciones finales de pilotos y equipos.</p>
        </div>

        <a href="/temporadas/9/clasificaciones" className="text-link">
          Clasificación completa ↗
        </a>
      </div>

      {/* CAMPEONATO DE PILOTOS */}
      <div className="home-standings-heading home-section-heading">
        <div className="home-heading-title">
          <span className="section-kicker">
            01 / CAMPEONATO DE PILOTOS
          </span>
          <h3>La lucha por <span>el título.</span></h3>
          <p>Los seis pilotos mejor posicionados de cada división.</p>
        </div>

        <div className="home-division-tabs">
          {divisions.map(division => (
            <button
              key={division.id}
              className={activeDivision === division.id ? 'active' : ''}
              onClick={() => setActiveDivision(division.id)}
            >
              {division.name}
            </button>
          ))}
        </div>
      </div>

      {divisionDrivers.length === 0 ? (
        <div className="team-standings-message">
          No hay pilotos registrados en esta división.
        </div>
      ) : (
        <>
          <div className="home-podium">
            {visibleDrivers.map((pilot, index) => (
              <a
                href="/temporadas/9/clasificaciones"
                className={`home-podium-card home-podium-${index + 1}`}
                key={`${pilot.driver_id}-${pilot.division_id}`}
              >
                <div className="home-podium-photo">
                  {pilot.driver?.photo_path ? (
                    <img
                      src={getAssetUrl(pilot.driver.photo_path)}
                      alt={pilot.driver.name}
                    />
                  ) : (
                    <div className="home-podium-placeholder">ORU</div>
                  )}
                  <span>{String(index + 1).padStart(2, '0')}</span>
                </div>

                <div className="home-podium-info">
                  <strong>{pilot.driver?.name || 'Piloto'}</strong>

                  <div className="home-podium-team">
                    {pilot.team?.logo_path && (
                      <img
                        src={getAssetUrl(pilot.team.logo_path)}
                        alt={pilot.team.name}
                      />
                    )}
                    <span>{pilot.team?.name || '—'}</span>
                  </div>

                  <b>
                    {pilot.points.toLocaleString('es-HN')}
                    <small> PTS.</small>
                  </b>
                </div>
              </a>
            ))}
          </div>

          {nextDrivers.length > 0 && (
            <div className="home-next-drivers">
              {nextDrivers.map((pilot, index) => (
                <a
                  href="/temporadas/9/clasificaciones"
                  className="home-next-driver"
                  key={`${pilot.driver_id}-${pilot.division_id}`}
                >
                  <span className="home-next-position">
                    {String(index + 4).padStart(2, '0')}
                  </span>

                  <div className="home-next-info">
                    <strong>{pilot.driver?.name || 'Piloto'}</strong>
                    <span>{pilot.team?.name || '—'}</span>
                  </div>

                  <b>
                    {pilot.points.toLocaleString('es-HN')}
                    <small> PTS.</small>
                  </b>
                </a>
              ))}
            </div>
          )}
        </>
      )}

      {/* CAMPEONATO DE EQUIPOS */}
      <div className="home-teams-preview">
        <div className="home-standings-heading home-section-heading">
          <div className="home-heading-title">
            <span className="section-kicker">
              02 / CAMPEONATO DE EQUIPOS
            </span>
            <h3>La batalla <span>entre escuderías.</span></h3>
            <p>Los tres equipos que lideran la clasificación general.</p>
          </div>
        </div>

        <div className="home-teams-list">
          {topTeams.map((row, index) => (
            <a
              href="/temporadas/9/clasificaciones"
              className="home-team-row"
              key={row.team_id}
            >
              <span className="home-team-position">
                {String(index + 1).padStart(2, '0')}
              </span>

              {row.team?.logo_path ? (
                <img
                  src={getAssetUrl(row.team.logo_path)}
                  alt={row.team.name}
                />
              ) : (
                <span className="team-placeholder">OR</span>
              )}

              <strong>{row.team?.name || row.team_name}</strong>

              <b>
                {row.points.toLocaleString('es-HN')}
                <small> PTS.</small>
              </b>
            </a>
          ))}
        </div>
      </div>

      <div className="home-standings-footer">
        <a
          href="/temporadas/9/clasificaciones"
          className="primary-button"
        >
          Ver todas las posiciones <span>↗</span>
        </a>
      </div>

    </section>
  )
}

export default SeasonStandings
