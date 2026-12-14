
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

function MiCuenta() {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadAccount() {
      const { data: { user } } = await supabase.auth.getUser()

      if (!user) {
        setLoading(false)
        return
      }

      setUser(user)

      const { data, error } = await supabase
        .from('profiles')
        .select('display_name, role')
        .eq('id', user.id)
        .single()

      if (error) {
        console.error('Error cargando perfil:', error)
      } else {
        setProfile(data)
      }

      setLoading(false)
    }

    loadAccount()
  }, [])

  if (loading) return <p>Cargando cuenta...</p>

  if (!user) return <p>Debes iniciar sesión con Discord.</p>

  return (
    <main className="mi-cuenta-page">
      <h1>MI CUENTA</h1>

      <section>
        <h2>Mi perfil</h2>
        <p>Discord: {user.user_metadata?.full_name || user.user_metadata?.name || user.user_metadata?.preferred_username || 'Usuario Discord'}</p>
        <p>Correo: {user.email || 'No disponible'}</p>
        <p>Nombre de perfil: {profile?.display_name || 'No disponible'}</p>
        <p>Rol: {profile?.role || 'Miembro'}</p>
      </section>
    </main>
  )
}

export default MiCuenta
