
import { useState } from 'react'
import { Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import AuthButton from './AuthButton'
import SearchOverlay from '../pages/Search'

function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)

  function closeMenu() {
    setMenuOpen(false)
  }

  function openSearch() {
    closeMenu()
    setSearchOpen(true)
  }

  return (
    <>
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
          <button
            type="button"
            className="search-button"
            aria-label="Buscar"
            onClick={openSearch}
          >
            <Search size={21} strokeWidth={1.7} />
          </button>

          <AuthButton />
        </div>

      </header>

      <SearchOverlay
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
      />
    </>
  )
}

export default SiteHeader
