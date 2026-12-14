
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Lock } from 'lucide-react'
import '../App.css'
import './Championships.css'

const seasons = [
  { number: 1, name: 'Campeonato ORU', status: 'Finalizada' },
  { number: 2, name: 'Campeonato ORU', status: 'Finalizada' },
  { number: 3, name: 'Campeonato ORU', status: 'Finalizada' },
  { number: 4, name: 'Campeonato ORU', status: 'Finalizada' },
  { number: 5, name: 'Campeonato ORU', status: 'Finalizada' },
  { number: 6, name: 'Campeonato ORU', status: 'Finalizada' },
  { number: 7, name: 'Campeonato ORU', status: 'Finalizada' },
  { number: 8, name: 'Campeonato ORU', status: 'Finalizada' },
  {
    number: 9,
    name: 'ORU Super Formula 2026',
    status: 'Finalizada',
    featured: true,
  },
]

function Championships() {
  const navigate = useNavigate()

  return (
    <div className="oru-site championships-page">

      <header className="site-header">
        <a href="/" className="brand">
          <img
            src="/oru-racing-logo.webp"
            alt="ORU Racing"
            className="brand-logo"
          />
        </a>

        <nav className="main-nav">
          <a href="/">Inicio</a>
          <a href="/campeonatos" className="active">Campeonatos</a>
          <a href="/temporadas/9/clasificaciones">Clasificaciones</a>
          <a href="/temporadas/9/pilotos">Pilotos</a>
          <a href="/noticias">Noticias</a>
        </nav>

        <div className="header-actions">
          <button className="discord-button">
            <span>◉</span> Iniciar sesión
          </button>
        </div>
      </header>

      <main>

        <section className="championships-hero">
          <div className="championships-hero-content">
            <span className="section-kicker">
              ORU RACING TEAM · HISTORIAL
            </span>

            <h1>
              NUESTROS
              <br />
              <span>CAMPEONATOS.</span>
            </h1>

            <p>
              Cada temporada representa una nueva historia.
              Revive el camino de ORU Racing Team a través
              de sus campeonatos.
            </p>
          </div>
        </section>

        <section className="championships-content">

          <div className="championships-heading">
            <div>
              <span className="section-kicker">NUESTRA HISTORIA</span>
              <h2>Archivo de <span>temporadas.</span></h2>
              <p>Explora las competiciones de ORU Racing Team.</p>
            </div>
          </div>

          <div className="championships-grid">
            {seasons.map(season => (
              <article
                className={`season-card ${season.featured ? 'featured' : ''}`}
                key={season.number}
              >
                <div className="season-card-image">
                  <div className="season-number">
                    TEMPORADA {season.number}
                  </div>

                  <div className="season-card-overlay">
                    <span>{season.status}</span>
                    <h3>{season.name}</h3>
                    {season.number === 9 && (
  <button
    onClick={() => navigate('/temporadas/9')}
  >
    EXPLORAR TEMPORADA
    <ArrowRight size={17} />
  </button>
)}
                  </div>
                </div>
              </article>
            ))}

            <article className="season-card season-coming-soon">
              <div className="season-card-image">
                <div className="season-number">
                  TEMPORADA 10
                </div>

                <div className="season-coming-content">
                  <Lock size={28} />
                  <span>EL PRÓXIMO CAPÍTULO</span>
                  <h3>MUY PRONTO.</h3>
                  <p>
                    Una nueva temporada está por llegar.
                    Su contenido todavía no ha sido revelado.
                  </p>
                </div>
              </div>
            </article>
          </div>

        </section>
      </main>

      <footer className="site-footer">
        <a href="/" className="brand">
          <img
            src="/oru-racing-logo.webp"
            alt="ORU Racing"
            className="brand-logo"
          />
        </a>

        <p>COMPETICIÓN · COMUNIDAD · PASIÓN</p>

        <span>
          © {new Date().getFullYear()} ORU Racing Team. Todos los derechos reservados.
        </span>

        <span>
          © {new Date().getFullYear()} Desarrollado por Kedu Studio.
        </span>
      </footer>

    </div>
  )
}

export default Championships
