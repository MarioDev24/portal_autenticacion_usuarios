import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { login } from '../api/auth';
import { PasswordField } from './PasswordField';

export function LoginForm({ onSuccess }: { onSuccess: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setBusy(true);
    try { await login({ email: email.trim(), password }); onSuccess(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'No fue posible iniciar sesión.'); }
    finally { setBusy(false); }
  }
  return (
    <form className="auth-form" onSubmit={submit}>
      <div className="field"><label htmlFor="login-email">Correo electrónico</label><input id="login-email" name="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" maxLength={254} required /></div>
      <PasswordField id="login-password" label="Contraseña" value={password} onChange={setPassword} autoComplete="current-password" />
      <p className="recovery-link"><Link to="/reset-password">¿Olvidaste tu contraseña?</Link></p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="primary-button" type="submit" disabled={busy}>{busy ? 'Verificando…' : 'Iniciar sesión'}</button>
      <p className="auth-switch">¿Primera vez aquí? <Link to="/register">Crea una cuenta</Link></p>
    </form>
  );
}
