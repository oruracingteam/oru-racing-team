
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

function Teams() {
  const [teams, setTeams] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadTeams() {
      setLoading(true)
      setError('')

      // Buscar la Temporada 9 por su número histórico
      const { data: season, error: seasonError } = await supabase
        .from('seasons')
        .select('id, name, year, season_number')
        .eq('season_number', 9)
        .single()

      if (seasonError || !season) {
        console.error('Error buscando temporada:', seasonError)
        setError('No se pudo encontrar la Temporada 9.')
        setLoading(false)
        return
      }

      // Obtener la clasificación de equipos de esa temporada
      const { data, error: teamsError } = await supabase
        .from('team_standings')
        .select('season_id, team_id, team_name, total_points')
        .eq('season_id', season.id)
        .order('total_points', { ascending: false })

      if (teamsError) {
        console.error('Error cargando equipos:', teamsError)
        setError('No se pudo cargar la clasificación de equipos.')
      } else {
        setTeams(data || [])
      }

      setLoading(false)
    }

    loadTeams()
  }, [])

  return (
    <section className="content-section standings-section">
      <div className="section-heading">
        <div>
          <span className="section-kicker">
            ORU SUPER FORMULA 2026 · TEMPORADA 9
          </span>
          <h2>Clasificación <span>de equipos.</span></h2>
          <p>Puntos acumulados de Liga 1, Liga 2 y Liga 3.</p>
        </div>
      </div>

      <section className="team-standings">
        <div className="team-standings-heading">
          <div>
            <span className="section-kicker">CAMPEONATO DE EQUIPOS</span>
            <h3>Clasificación <span>general.</span></h3>
            <p>La lucha por el campeonato de constructores.</p>
          </div>
          <div className="team-trophy">🏆</div>
        </div>

        {loading ? (
          <div className="team-standings-message">
            Cargando clasificación de equipos...
          </div>
        ) : error ? (
          <div className="team-standings-message error">
            {error}
          </div>
        ) : teams.length === 0 ? (
          <div className="team-standings-message">
            Todavía no hay resultados registrados para esta temporada.
          </div>
        ) : (
          <div className="team-table-wrapper">
            <table className="team-table">
              <thead>
                <tr>
                  <th>POS.</th>
                  <th>EQUIPO</th>
                  <th className="points-heading">PUNTOS</th>
                </tr>
              </thead>

              <tbody>
                {teams.map((team, index) => (
                  <tr key={team.team_id}>
                    <td>
                      <span className={`team-position ${index < 3 ? 'top-position' : ''}`}>
                        {String(index + 1).padStart(2, '0')}
                      </span>
                    </td>

                    <td>
                      <div className="team-name-cell">
                        <span className="team-placeholder">
                          {team.team_name?.slice(0, 2).toUpperCase() || 'OR'}
                        </span>
                        <strong>{team.team_name}</strong>
                      </div>
                    </td>

                    <td className="team-points">
                      {Number(team.total_points || 0).toLocaleString('es-HN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  )
}

export default Teams
