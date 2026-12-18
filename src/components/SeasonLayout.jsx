
import { NavLink, Outlet } from 'react-router-dom'

function SeasonLayout() {
  return (
    <div className="season-page">

      {/* Identidad de la temporada */}
      <section className="season-heading">
        <span className="section-kicker">TEMPORADA 9</span>
        <h1>SUPER FÓRMULA <span>2026 </span></h1>
        <p>ORU Super Formula 2026 · Gran Turismo 7</p>
      </section>

      {/* Navegación exclusiva de la temporada */}
      <nav className="season-nav">
      <NavLink to="/temporadas/9/clasificaciones">Clasificaciones</NavLink>
        <NavLink to="/temporadas/9/calendario">Calendario</NavLink>
        
        <NavLink to="/temporadas/9/pilotos">Nuestros pilotos</NavLink>
      
      </nav>

      <main>
        <Outlet />
      </main>

    </div>
  )
}

export default SeasonLayout
