
import { NavLink, Link, Outlet } from 'react-router-dom'

function SeasonLayout() {
  return (
    <div className="oru-site">
      {/* Navegación principal de ORU */}
      <header className="site-header">
        <Link to="/" className="brand">
  <img
    src="/oru-racing-logo.webp"
    alt="ORU Racing"
    className="brand-logo"
  />
</Link>

        <nav className="main-nav">
          <NavLink to="/">Inicio</NavLink>
          <NavLink to="/campeonatos">Campeonatos</NavLink>
          <NavLink to="/noticias">Noticias</NavLink>
          <NavLink to="/transmisiones">Transmisiones</NavLink>
        </nav>

        <div className="header-actions">
          <button className="discord-button">
            <span>◉</span> Iniciar sesión
          </button>
        </div>
      </header>

      {/* Identidad de la temporada */}
      <section className="season-heading">
        <span className="section-kicker">ORU RACING TEAM</span>
        <h1>TEMPORADA <span>9.</span></h1>
        <p>ORU Super Formula 2026 · Gran Turismo 7</p>
      </section>

      {/* Navegación exclusiva de la temporada */}
      <nav className="season-nav">
        <NavLink end to="/temporadas/9">General</NavLink>
        <NavLink to="/temporadas/9/equipos">Equipos</NavLink>
        <NavLink to="/temporadas/9/clasificaciones">Clasificaciones</NavLink>
        <NavLink to="/temporadas/9/pilotos">Nuestros pilotos</NavLink>
        <NavLink to="/temporadas/9/calendario">Calendario</NavLink>
        <NavLink to="/temporadas/9/resultados">Resultados</NavLink>
        <NavLink to="/temporadas/9/reglamento">Reglamento</NavLink>
        <NavLink to="/temporadas/9/estadisticas">Estadísticas</NavLink>
      </nav>

      <main>
        <Outlet />
      </main>

      <footer className="site-footer">
        <Link to="/" className="brand">
  <img
    src="/oru-racing-logo.webp"
    alt="ORU Racing"
    className="brand-logo"
  />
</Link>
        <p>COMPETICIÓN · COMUNIDAD · PASIÓN</p>
        <span>© {new Date().getFullYear()} ORU Racing Team.</span>
      </footer>
    </div>
  )
}

export default SeasonLayout
