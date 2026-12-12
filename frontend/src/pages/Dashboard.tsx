import { useEffect, useMemo, useState } from 'react';
import { listUsers, updateUser, type User } from '../api/auth';

const dateFormat = new Intl.DateTimeFormat('es', { dateStyle: 'medium' });

export function Dashboard({ user, onLogout }: { user: User; onLogout: () => Promise<void> }) {
  const [users, setUsers] = useState<User[]>([]);
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  useEffect(() => {
    if (user.role !== 'admin') return;
    let ignore = false;
    listUsers().then((result) => { if (!ignore) setUsers(result); }).catch((reason: unknown) => { if (!ignore) setError(reason instanceof Error ? reason.message : 'No se pudo cargar la lista.'); });
    return () => { ignore = true; };
  }, [user.role]);
  const filteredUsers = useMemo(() => users.filter((entry) => `${entry.name} ${entry.email}`.toLocaleLowerCase('es').includes(query.toLocaleLowerCase('es'))), [users, query]);
  async function handleLogout() {
    setError('');
    try { await onLogout(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'No se pudo cerrar la sesión. Comprueba la conexión e inténtalo de nuevo.'); }
  }
  async function changeUser(target: User, change: { role?: User['role']; isActive?: boolean }) {
    setError(''); setMessage(''); setBusyId(target.id);
    try {
      const updated = await updateUser(target.id, change);
      setUsers((current) => current.map((entry) => entry.id === updated.id ? updated : entry));
      setMessage(`Se actualizó la cuenta de ${updated.name}.`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'No se pudo guardar el cambio.'); }
    finally { setBusyId(null); }
  }
  return (
    <main className="portal-shell">
      <header className="portal-header"><a className="brand portal-brand" href="/" aria-label="Portal de admisión"><span className="brand-mark">A</span><span>Portal de admisión</span></a><div className="header-actions"><span className="account-name">{user.name}</span><button className="quiet-button" onClick={() => void handleLogout()}>Cerrar sesión</button></div></header>
      <section className="portal-content">
        <div className="welcome-block"><div><p className="auth-kicker">Tu cuenta</p><h1>Hola, {user.name.split(' ')[0]}.</h1><p>Este es tu espacio de acceso al portal y a sus servicios disponibles.</p></div><span className={`role-chip ${user.role === 'admin' ? 'role-admin' : ''}`}>{user.role === 'admin' ? 'Administración' : 'Cuenta personal'}</span></div>
        {user.role === 'admin' ? <section className="directory" aria-labelledby="directory-title"><div className="directory-heading"><div><h2 id="directory-title">Cuentas del portal</h2><p>Administra accesos y permisos de las cuentas registradas.</p></div><span className="count-label">{users.length} {users.length === 1 ? 'cuenta' : 'cuentas'}</span></div>
          <label className="search-field"><span className="sr-only">Buscar por nombre o correo</span><span aria-hidden="true">⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar cuentas" /></label>
          {error && <p className="form-error" role="alert">{error}</p>}{message && <p className="success-message" role="status">{message}</p>}
          <div className="table-wrap"><table><thead><tr><th>Cuenta</th><th>Registro</th><th>Acceso</th><th>Permiso</th><th><span className="sr-only">Acciones</span></th></tr></thead><tbody>{filteredUsers.map((entry) => <tr key={entry.id}><td><div className="user-cell"><span className="avatar" aria-hidden="true">{entry.name.slice(0, 1).toLocaleUpperCase('es')}</span><span><strong>{entry.name}</strong><small>{entry.email}</small></span></div></td><td>{dateFormat.format(new Date(`${entry.createdAt.replace(' ', 'T')}Z`))}</td><td><span className={`status ${entry.isActive ? 'status-active' : 'status-inactive'}`}><i />{entry.isActive ? 'Activa' : 'Pausada'}</span></td><td><span className="permission-label">{entry.role === 'admin' ? 'Administración' : 'Usuario'}</span></td><td><div className="row-actions"><button disabled={busyId === entry.id || entry.id === user.id} onClick={() => void changeUser(entry, { role: entry.role === 'admin' ? 'user' : 'admin' })}>{entry.role === 'admin' ? 'Quitar admin' : 'Hacer admin'}</button><button disabled={busyId === entry.id || entry.id === user.id} onClick={() => void changeUser(entry, { isActive: !entry.isActive })}>{entry.isActive ? 'Pausar' : 'Reactivar'}</button></div></td></tr>)}</tbody></table>{filteredUsers.length === 0 && <p className="empty-state">No hay cuentas que coincidan con la búsqueda.</p>}</div>
        </section> : <section className="account-note"><span className="note-mark" aria-hidden="true">✓</span><div><h2>Tu cuenta está lista</h2><p>La información de acceso se administra desde este portal. Los servicios de admisión se publicarán aquí cuando estén disponibles.</p></div></section>}
        <footer className="portal-footer">El acceso administrativo solo está disponible para el personal autorizado.</footer>
      </section>
    </main>
  );
}
