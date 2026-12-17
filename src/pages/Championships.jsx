
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Lock, Play } from 'lucide-react'
import '../App.css'
import './Championships.css'

const playlistSeason9 =
  'https://www.youtube.com/playlist?list=PLXUYs8e0zIHU'

const videoSeason9 = 't88bOG1ELJ4'

const historicalSeasons = [
  { number: 8, name: 'Ferrari Challenge 2026' },
  { number: 7, name: 'ORU WEC 2026' },
  { number: 6, name: 'ORU Super GT 2026' },
  { number: 5, name: 'ORU Kings GT League' },
  { number: 4, name: 'ORU Super Formula 2025' },
  { number: 3, name: 'GT4 Royal Club' },
  { number: 2, name: 'Ferrari Challenge 2025' },
  { number: 1, name: 'ORU Super GT 2025' },
]

function Championships() {
  const navigate = useNavigate()

  return (
    <main className="championships-page">

      {/* TEMPORADA 9 DESTACADA */}
      <section className="championships-hero">
        <div className="championships-hero-content">
          <span className="championships-kicker">
            ORU RACING TEAM · TEMPORADA 09
          </span>

          <h1>
            ORU SUPER
            <br />
            FORMULA <span>2026</span>
          </h1>

          <p>
            Una nueva temporada, nuevos desafíos y la lucha
            por convertirse en campeón.
          </p>

          <div className="championships-hero-actions">
            <button
              className="championships-main-button"
              onClick={() => navigate('/temporadas/9/clasificaciones')}
            >
              Explorar campeonato
              <ArrowRight size={18} />
            </button>

            <a
              className="championships-youtube-button"
              href={playlistSeason9}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Play size={17} />
              Ver carreras
            </a>
          </div>
        </div>

        

        <div className="championships-hero-decoration">
          <span>09</span>
          <span>SEASON</span>
        </div>
      </section>

      {/* TEMPORADAS HISTÓRICAS */}
      <section className="championships-content">
        <div className="championships-section-heading">
          <div>
            <span>ARCHIVO HISTÓRICO</span>
            <h2>Temporadas anteriores</h2>
          </div>

          <p>
            Revive los campeonatos que forman parte
            de la historia de ORU Racing Team.
          </p>
        </div>

        <div className="historical-seasons-grid">
          {historicalSeasons.map((season) => {
            const seasonImage =
              `/images/championships/season_${String(season.number).padStart(2, '0')}_${
                {
                  8: 'Ferrari_Challenge_2026',
                  7: 'ORU_WEC_2026',
                  6: 'ORU_Super_GT_2026',
                  5: 'ORU_Kings_GT_League',
                  4: 'ORU_Super_Formula_2025',
                  3: 'GT4_Royal_Club',
                  2: 'Ferrari_Challenge_2025',
                  1: 'ORU_Super_GT_2025',
                }[season.number]
              }.jpg`

            return (
              <article
                className="historical-season-card"
                key={season.number}
              >
                <div className="historical-season-video">
                  <img
                    src={seasonImage}
                    alt={`${season.name} - Temporada ${season.number}`}
                    loading="lazy"
                  />

                  <span className="historical-season-number">
                    {String(season.number).padStart(2, '0')}
                  </span>

                  <span className="historical-season-status">
                    Finalizada
                  </span>
                </div>

                <div className="historical-season-info">
                  <h3>{season.name}</h3>
                  <p>Temporada {season.number}</p>
                </div>

                <Lock
                  size={16}
                  className="historical-season-lock"
                />
              </article>
            )
          })}
        </div>
      </section>

      {/* TEMPORADA 10 */}
      <section className="upcoming-season">
        <div>
          <span>PRÓXIMA TEMPORADA</span>
          <h2>Temporada 10</h2>
          <p>Una nueva historia está por comenzar.</p>
        </div>

        <div className="upcoming-season-number">10</div>

        <span className="upcoming-season-status">
          <Lock size={15} />
          MUY PRONTO
        </span>
      </section>

    </main>
  )
}

export default Championships
