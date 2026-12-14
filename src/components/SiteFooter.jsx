
import { Link } from 'react-router-dom'

function SiteFooter() {
  const year = new Date().getFullYear()

  return (
    <footer className="site-footer">

      <Link to="/" className="brand">
        <img
          src="/oru-racing-logo.webp"
          alt="ORU Racing"
          className="brand-logo"
        />
      </Link>

      <p>COMPETICIÓN · COMUNIDAD · PASIÓN</p>

      <span>
        © {year} ORU Racing Team. Todos los derechos reservados.
      </span>

      <span>
        © {year} Desarrollado por Kedu Studio.
      </span>

    </footer>
  )
}

export default SiteFooter
