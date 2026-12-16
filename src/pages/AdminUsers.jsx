
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import {
  ShieldCheck,
  Search,
  RefreshCw,
  UserRound,
  Crown,
  Shield,
  User,
  ArrowUpCircle,
  ArrowDownCircle,
  AlertCircle
} from 'lucide-react'
import './AdminUsers.css'

function AdminUsers() {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState(null)
  const [currentUserId, setCurrentUserId] = useState(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [search, setSearch] = useState('')
  const [roleLogs, setRoleLogs] = useState([])
const [loadingLogs, setLoadingLogs] = useState(false)
const [logsError, setLogsError] = useState('')

  async function loadUsers() {
    setLoading(true)
    setError('')

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser()

      if (authError || !authData.user) {
        throw new Error('Debes iniciar sesión.')
      }

      setCurrentUserId(authData.user.id)

      const { data: ownerAccess, error: ownerError } =
        await supabase.rpc('is_oru_owner')

      if (ownerError || ownerAccess !== true) {
        throw new Error('Solo los propietarios pueden gestionar usuarios.')
      }

      const { data, error: usersError } =
        await supabase.rpc('get_admin_users')

      if (usersError) throw usersError

      setUsers(data || [])
    } catch (err) {
      console.error('Error cargando usuarios:', err)
      setError(err.message || 'No se pudieron cargar los usuarios.')
    } finally {
      setLoading(false)
    }
  }

async function loadRoleLogs() {
  setLoadingLogs(true)
  setLogsError('')

  try {
    const { data, error } = await supabase
      .from('user_role_change_logs')
      .select('id, target_user_id, changed_by, old_role, new_role, created_at')
      .order('created_at', { ascending: false })

    if (error) throw error

    setRoleLogs(data || [])
  } catch (err) {
    console.error('Error cargando historial de roles:', err)
    setLogsError('No se pudo cargar el historial de roles.')
  } finally {
    setLoadingLogs(false)
  }
}

  useEffect(() => {
  loadUsers()
  loadRoleLogs()
}, [])

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase()

    if (!term) return users

    return users.filter(user =>
      [
        user.discord_name,
        user.display_name,
        user.email,
        user.role
      ].some(value =>
        (value || '').toLowerCase().includes(term)
      )
    )
  }, [users, search])

  async function handleRoleChange(user) {
    const newRole = user.role === 'admin' ? 'member' : 'admin'

    const confirmed = window.confirm(
      newRole === 'admin'
        ? `¿Deseas convertir a ${user.discord_name || user.display_name} en administrador?`
        : `¿Deseas retirar los permisos administrativos de ${user.discord_name || user.display_name}?`
    )

    if (!confirmed) return

    setSavingId(user.id)
    setError('')
    setSuccess('')

    try {
      const { error: changeError } = await supabase.rpc(
        'admin_change_user_role',
        {
          p_target_user_id: user.id,
          p_new_role: newRole
        }
      )

      if (changeError) throw changeError

      setSuccess(
        newRole === 'admin'
          ? 'El usuario ahora es administrador.'
          : 'Los permisos administrativos fueron retirados.'
      )

      await loadUsers()
      await loadRoleLogs()
    } catch (err) {
      console.error('Error cambiando rol:', err)
      setError(err.message || 'No se pudo cambiar el rol.')
    } finally {
      setSavingId(null)
    }
  }

  const ownersCount = users.filter(user => user.role === 'owner').length
  const adminsCount = users.filter(user => user.role === 'admin').length
  const membersCount = users.filter(user => user.role === 'member').length

  function roleLabel(role) {
    if (role === 'owner') return 'PROPIETARIO'
    if (role === 'admin') return 'ADMINISTRADOR'
    return 'MIEMBRO'
  }

  function RoleIcon({ role }) {
    if (role === 'owner') return <Crown size={15} />
    if (role === 'admin') return <Shield size={15} />
    return <User size={15} />
  }

  if (loading) {
    return (
      <section className="admin-users-page">
        <p>Cargando usuarios...</p>
      </section>
    )
  }

  if (error && users.length === 0) {
    return (
      <section className="admin-users-page">
        <div className="admin-users-access-error">
          <ShieldCheck size={38} />
          <h2>ACCESO RESTRINGIDO</h2>
          <p>{error}</p>
        </div>
      </section>
    )
  }

  return (
    <section className="admin-users-page">

      <div className="admin-users-header">
        <div>
          <span className="section-kicker">
            ORU RACING TEAM · ADMINISTRACIÓN
          </span>
          <h1>GESTIÓN DE USUARIOS.</h1>
          <p>Administra los permisos y roles de los miembros registrados.</p>
        </div>

        <button
          className="admin-users-refresh"
          onClick={loadUsers}
          disabled={loading}
        >
          <RefreshCw size={16} />
          ACTUALIZAR
        </button>
      </div>

      {error && (
        <div className="admin-users-message error">
          <AlertCircle size={17} />
          {error}
        </div>
      )}

      {success && (
        <div className="admin-users-message success">
          {success}
        </div>
      )}

      <div className="admin-users-summary">

        <div>
          <Crown size={21} />
          <strong>{ownersCount}</strong>
          <span>PROPIETARIOS</span>
        </div>

        <div>
          <Shield size={21} />
          <strong>{adminsCount}</strong>
          <span>ADMINISTRADORES</span>
        </div>

        <div>
          <UserRound size={21} />
          <strong>{membersCount}</strong>
          <span>MIEMBROS</span>
        </div>

      </div>

      <div className="admin-users-search">
        <Search size={19} />
        <input
          type="text"
          placeholder="Buscar por Discord, nombre o correo..."
          value={search}
          onChange={event => setSearch(event.target.value)}
        />
      </div>

      <div className="admin-users-table-wrapper">
        <table className="admin-users-table">
          <thead>
            <tr>
              <th>USUARIO</th>
              <th>CORREO</th>
              <th>ROL</th>
              <th>REGISTRO</th>
              <th>ACCIÓN</th>
            </tr>
          </thead>

          <tbody>
            {filteredUsers.map(user => (
              <tr key={user.id}>

                <td>
                  <div className="admin-users-identity">
                    <strong>
                      {user.discord_name || user.display_name || 'Usuario'}
                    </strong>
                    <span>{user.display_name || 'Sin nombre de perfil'}</span>
                  </div>
                </td>

                <td>{user.email || 'No disponible'}</td>

                <td>
                  <span className={`admin-users-role ${user.role}`}>
                    <RoleIcon role={user.role} />
                    {roleLabel(user.role)}
                  </span>
                </td>

                <td>
                  {new Date(user.created_at).toLocaleDateString('es-HN')}
                </td>

                <td>
                  {user.role === 'owner' ? (
                    <span className="admin-users-protected">
                      <Crown size={14} />
                      PROTEGIDO
                    </span>
                  ) : (
                    <button
                      className={`admin-users-action ${
                        user.role === 'admin' ? 'demote' : 'promote'
                      }`}
                      onClick={() => handleRoleChange(user)}
                      disabled={savingId === user.id}
                    >
                      {user.role === 'admin' ? (
                        <ArrowDownCircle size={14} />
                      ) : (
                        <ArrowUpCircle size={14} />
                      )}

                      {savingId === user.id
                        ? 'GUARDANDO...'
                        : user.role === 'admin'
                          ? 'RETIRAR ADMIN'
                          : 'HACER ADMIN'}
                    </button>
                  )}
                </td>

              </tr>
            ))}
          </tbody>
        </table>

        {filteredUsers.length === 0 && (
          <div className="admin-users-empty">
            No se encontraron usuarios.
          </div>
        )}
      </div>

<div className="admin-users-history">

  <div className="admin-users-history-header">
    <div>
      <span>REGISTRO ADMINISTRATIVO</span>
      <h2>HISTORIAL DE CAMBIOS DE ROLES</h2>
    </div>

    <span className="admin-users-history-count">
      {roleLogs.length} REGISTROS
    </span>
  </div>

  {loadingLogs ? (
    <p className="admin-users-history-message">
      Cargando historial...
    </p>
  ) : logsError ? (
    <p className="admin-users-history-message error">
      {logsError}
    </p>
  ) : roleLogs.length === 0 ? (
    <p className="admin-users-history-message">
      Todavía no hay cambios de roles registrados.
    </p>
  ) : (
    <div className="admin-users-history-list">

      {roleLogs.map(log => {
        const targetUser = users.find(
          user => user.id === log.target_user_id
        )

        const adminUser = users.find(
          user => user.id === log.changed_by
        )

        return (
          <div className="admin-users-history-item" key={log.id}>

            <div className="admin-users-history-item-top">
              <strong>
                {targetUser?.discord_name ||
                  targetUser?.display_name ||
                  'Usuario desconocido'}
              </strong>

              <span>
                {new Date(log.created_at).toLocaleString('es-HN')}
              </span>
            </div>

            <div className="admin-users-history-roles">

              <div>
                <span>ROL ANTERIOR</span>
                <strong className={`admin-users-role ${log.old_role}`}>
                  {log.old_role.toUpperCase()}
                </strong>
              </div>

              <div>
                <span>NUEVO ROL</span>
                <strong className={`admin-users-role ${log.new_role}`}>
                  {log.new_role.toUpperCase()}
                </strong>
              </div>

            </div>

            <div className="admin-users-history-admin">
              MODIFICADO POR: {
                adminUser?.discord_name ||
                adminUser?.display_name ||
                'Usuario desconocido'
              }
            </div>

          </div>
        )
      })}

    </div>
  )}

</div>

      <div className="admin-users-footer">
        <ShieldCheck size={17} />
        <span>
          Los propietarios están protegidos. Solo los propietarios pueden
          modificar los permisos de otros usuarios.
        </span>
      </div>

    </section>
  )
}

export default AdminUsers
