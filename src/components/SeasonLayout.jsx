
import { NavLink, Outlet } from 'react-router-dom'

function SeasonLayout() {
  return (
    <div className="season-page">

      {/* Identidad de la temporada */}
      <section className="season-heading">
        <span className="section-kicker">ORU RACING TEAM</span>
        <h1>TEMPORADA <span>9.</span></h1>
        <p>ORU Super Formula 2026 · Gran Turismo 7</p>
      </section>

      {/* Navegación exclusiva de la temporada */}
      <nav className="season-nav">
        <NavLink end to="/temporadas/9">General</NavLink>
        <NavLink to="/temporadas/9/calendario">Calendario</NavLink>
        <NavLink to="/temporadas/9/clasificaciones">Clasificaciones</NavLink>
        <NavLink to="/temporadas/9/pilotos">Nuestros pilotos</NavLink>
        <NavLink to="/temporadas/9/equipos">Equipos</NavLink>
      </nav>

      <main>
        <Outlet />
      </main>

    </div>
  )
}

export default SeasonLayout
