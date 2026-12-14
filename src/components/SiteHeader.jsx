
import { useState } from 'react'
import { Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import AuthButton from './AuthButton'

function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false)

  function closeMenu() {
    setMenuOpen(false)
  }

  return (
    <header className="site-header">

      <Link to="/" className="brand" onClick={closeMenu}>
        <img
          src="/oru-racing-logo.webp"
          alt="ORU Racing"
          className="brand-logo"
        />
      </Link>

      <button
        className="mobile-menu"
        onClick={() => setMenuOpen(!menuOpen)}
        aria-label="Abrir menú"
        aria-expanded={menuOpen}
      >
        <span></span>
        <span></span>
        <span></span>
      </button>

      <nav className={menuOpen ? 'main-nav open' : 'main-nav'}>
        <Link to="/" onClick={closeMenu}>Inicio</Link>

        <Link to="/campeonatos" onClick={closeMenu}>
          Campeonatos
        </Link>

        <Link
          to="/temporadas/9/clasificaciones"
          onClick={closeMenu}
        >
          Clasificaciones
        </Link>

        <Link
          to="/temporadas/9/pilotos"
          onClick={closeMenu}
        >
          Pilotos
        </Link>

        <Link to="/noticias" onClick={closeMenu}>
          Noticias
        </Link>
      </nav>

      <div className="header-actions">
        <Link
          to="/#buscador"
          className="search-button"
          aria-label="Buscar"
        >
          <Search size={20} strokeWidth={1.8} />
        </Link>

        <AuthButton />
      </div>

    </header>
  )
}

export default SiteHeader
