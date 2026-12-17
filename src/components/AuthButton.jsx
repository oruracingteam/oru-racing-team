
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useNavigate } from 'react-router-dom'
import './AuthButton.css'

function AuthButton() {
  const navigate = useNavigate()
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [authLoading, setAuthLoading] = useState(false)

  useEffect(() => {
    let active = true

    async function loadSession() {
      const { data, error } = await supabase.auth.getSession()

      if (error) {
        console.error('Error consultando sesión:', error)
      }

      if (active) {
        setUser(data?.session?.user || null)
        setLoading(false)
      }
    }

    loadSession()

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null)
      setLoading(false)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  async function handleAuth() {
    if (authLoading || loading) return

    if (user) {
      navigate('/mi-cuenta')
      return
    }

    setAuthLoading(true)
    
    console.log('ORIGEN ACTUAL:', window.location.origin)

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'discord',
      options: {
        redirectTo: window.location.origin,
        scopes: 'identify email'
      }
    })

    if (error) {
      console.error('Error iniciando sesión con Discord:', error)
      alert('No se pudo iniciar sesión con Discord. Inténtalo nuevamente.')
      setAuthLoading(false)
    }
  }

  const displayName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.user_metadata?.preferred_username ||
    'Mi cuenta'

  const avatar = user?.user_metadata?.avatar_url

  if (loading) {
    return (
      <button className="discord-button" disabled>
        Cargando...
      </button>
    )
  }

  if (user) {
    return (
      <button
        type="button"
        className="header-profile-button"
        onClick={handleAuth}
        aria-label="Acceder a mi perfil"
      >
        <span className="header-profile-avatar">
          {avatar ? (
            <img src={avatar} alt="" />
          ) : (
            <span>{displayName.charAt(0).toUpperCase()}</span>
          )}
        </span>

        <span className="header-profile-info">
          <strong>{displayName}</strong>
          <small>MI PERFIL</small>
        </span>

        <span className="header-profile-arrow">›</span>
      </button>
    )
  }

  return (
    <button
      type="button"
      className="discord-button"
      onClick={handleAuth}
      disabled={authLoading}
    >
      <span>◉</span>
      {authLoading ? 'Conectando...' : 'Iniciar sesión'}
    </button>
  )
}

export default AuthButton
