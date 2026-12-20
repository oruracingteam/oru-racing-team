import { useEffect, useState } from 'react'
import {
  Search,
  ChevronDown,
  ShieldCheck,
  Users,
  ClipboardList,
  UserCog,
  Flag,
  Trophy,
  Newspaper
} from 'lucide-react'

import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import AuthButton from './AuthButton'
import SearchOverlay from '../pages/Search'

import {
  SiInstagram,
  SiFacebook,
  SiYoutube,
  SiWhatsapp
} from '@icons-pack/react-simple-icons'

function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [adminMenuOpen, setAdminMenuOpen] = useState(false)
  const [userRole, setUserRole] = useState(null)
 

  async function loadUserRole() {
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      setUserRole(null)
      return
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle()

    if (error) {
      console.error('Error consultando rol:', error)
      setUserRole(null)
      return
    }

    setUserRole(data?.role || null)
  }

  useEffect(() => {
    loadUserRole()

    const { data: { subscription } } =
      supabase.auth.onAuthStateChange(() => {
        loadUserRole()
      })

    return () => subscription.unsubscribe()
  }, [])

  function closeMenu() {
    setMenuOpen(false)
    setAdminMenuOpen(false)
  }

  function openSearch() {
    closeMenu()
    setSearchOpen(true)
  }

  const canManage = ['owner', 'admin'].includes(userRole)
  const isOwner = userRole === 'owner'

  return (
    <>
      <header className="site-header">

        <div className="header-left">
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

  <Link to="/" className="brand" onClick={closeMenu}>
    <img
      src="/oru-racing-logo.webp"
      alt="ORU Racing"
      className="brand-logo"
    />
  </Link>
</div>

        
<nav className={menuOpen ? 'main-nav open' : 'main-nav'}>
  <Link to="/" onClick={closeMenu}>Inicio</Link>

  <Link to="/campeonatos" onClick={closeMenu}>
    Campeonatos
  </Link>

  <Link to="/temporadas/9/clasificaciones" onClick={closeMenu}>
    Clasificaciones
  </Link>

  <Link to="/noticias" onClick={closeMenu}>
    Noticias
  </Link>

  <Link to="/palmares" onClick={closeMenu}>
    Palmarés
  </Link>

  {canManage && (
    <div className="admin-nav-container">
      <button
        type="button"
        className={`admin-nav-trigger ${adminMenuOpen ? 'active' : ''}`}
        onClick={() => setAdminMenuOpen(!adminMenuOpen)}
        aria-expanded={adminMenuOpen}
      >
        <ShieldCheck size={15} />
        COMISARIO
        <ChevronDown
          size={18}
          className={adminMenuOpen ? 'rotated' : ''}
        />
      </button>

      {adminMenuOpen && (
        <div className="admin-nav-dropdown">
          <Link to="/admin/solicitudes" onClick={closeMenu}>
            <ClipboardList size={16} />
            SOLICITUDES Y RECLAMOS
          </Link>

          <Link to="/admin/resultados" onClick={closeMenu}>
            <Flag size={16} />
            GESTIÓN DE RESULTADOS
          </Link>

          <Link to="/admin/pilotos" onClick={closeMenu}>
            <Users size={16} />
            GESTIÓN DE PILOTOS
          </Link>

          <Link to="/admin/campeones" onClick={closeMenu}>
            <Trophy size={16} />
            GESTIÓN DE CAMPEONES
          </Link>

          <Link to="/admin/noticias" onClick={closeMenu}>
            <Newspaper size={16} />
            GESTIÓN DE NOTICIAS/AVISOS
          </Link>

          {isOwner && (
            <Link to="/admin/usuarios" onClick={closeMenu}>
              <UserCog size={16} />
              GESTIÓN DE USUARIOS
            </Link>
          )}
        </div>
      )}
    </div>
  )}

  <div className="mobile-social-links">
    <span>SÍGUENOS EN ORU</span>

    <div>
      <a href="https://www.instagram.com/oru_racing/" target="_blank" rel="noopener noreferrer">
        <SiInstagram size={20} />
        Instagram
      </a>

      <a href="https://www.facebook.com/oruracingteam" target="_blank" rel="noopener noreferrer">
        <SiFacebook size={20} />
        Facebook
      </a>

      <a href="https://www.youtube.com/@ORURacingTeam" target="_blank" rel="noopener noreferrer">
        <SiYoutube size={20} />
        YouTube
      </a>

      <a href="https://chat.whatsapp.com/If5mToIcXQ5DtNdJhEuEgA?s=cl&p=i&iam=2" target="_blank" rel="noopener noreferrer">
        <SiWhatsapp size={20} />
        WhatsApp
      </a>
    </div>
  </div>
</nav>


        




        <div className="header-actions">
          <div className="social-header">
  <a href="https://www.instagram.com/oru_racing/" target="_blank" rel="noopener noreferrer" aria-label="Instagram">
    <SiInstagram size={19} />
  </a>

  <a href="https://www.facebook.com/oruracingteam" target="_blank" rel="noopener noreferrer" aria-label="Facebook">
    <SiFacebook size={19} />
  </a>

  <a href="https://www.youtube.com/@ORURacingTeam" target="_blank" rel="noopener noreferrer" aria-label="YouTube">
    <SiYoutube size={19} />
  </a>

  <a href="https://chat.whatsapp.com/If5mToIcXQ5DtNdJhEuEgA?s=cl&p=i&iam=2" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp">
    <SiWhatsapp size={19} />
  </a>
</div>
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
