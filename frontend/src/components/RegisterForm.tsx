import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { register } from '../api/auth';
import { PasswordField } from './PasswordField';

export function RegisterForm({ onSuccess }: { onSuccess: () => void }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const passwordsMismatch = confirmPassword.length > 0 && password !== confirmPassword;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('');
    const cleanName = name.trim().replace(/\s+/g, ' ');
    if (cleanName.length < 2 || cleanName.length > 100) { setError('Escribe tu nombre completo (de 2 a 100 caracteres).'); return; }
    if (password !== confirmPassword) { setError('Las contraseñas no coinciden.'); return; }
    if (password.length < 12 || password.length > 72 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) { setError('Usa al menos 12 caracteres, con una mayúscula, una minúscula y un número.'); return; }
    setBusy(true);
    try { await register({ name: cleanName, email: email.trim(), password }); onSuccess(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'No se pudo crear la cuenta.'); }
    finally { setBusy(false); }
  }
  return (
    <form className="auth-form" onSubmit={submit}>
      <div className="field"><label htmlFor="register-name">Nombre completo</label><input id="register-name" name="name" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" maxLength={100} required /></div>
      <div className="field"><label htmlFor="register-email">Correo electrónico</label><input id="register-email" name="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" maxLength={254} required /></div>
      <PasswordField id="register-password" label="Contraseña" value={password} onChange={setPassword} autoComplete="new-password" />
      <PasswordField id="register-confirm-password" label="Repite tu contraseña" value={confirmPassword} onChange={setConfirmPassword} autoComplete="new-password" error={passwordsMismatch ? 'Las contraseñas no coinciden.' : undefined} />
      <p className="hint">12 caracteres como mínimo, con mayúscula, minúscula y número.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="primary-button" type="submit" disabled={busy}>{busy ? 'Creando cuenta…' : 'Crear cuenta'}</button>
      <p className="auth-switch">¿Ya tienes cuenta? <Link to="/login">Inicia sesión</Link></p>
    </form>
  );
}
