
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

function AuthButton() {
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
    if (authLoading) return

    setAuthLoading(true)

    if (user) {
      const { error } = await supabase.auth.signOut()

      if (error) {
        console.error('Error cerrando sesión:', error)
        alert('No se pudo cerrar la sesión.')
      }

      setAuthLoading(false)
      return
    }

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

  return (
    <button
      className="discord-button"
      onClick={handleAuth}
      disabled={loading || authLoading}
    >
      <span>◉</span>
      {loading
        ? 'Cargando...'
        : authLoading
          ? 'Conectando...'
          : user
            ? displayName
            : 'Iniciar sesión'}
    </button>
  )
}

export default AuthButton
