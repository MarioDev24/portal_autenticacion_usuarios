import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { requestPasswordReset, resetPassword } from '../api/auth';
import { AuthLayout } from '../components/AuthLayout';
import { PasswordField } from '../components/PasswordField';

export function ResetPassword() {
  const [searchParams] = useSearchParams();
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('token') ?? searchParams.get('token') ?? '');
  useEffect(() => {
    if (window.location.hash) window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
  }, []);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [complete, setComplete] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');
    if (token && (password.length < 12 || password.length > 72 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password))) {
      setError('Usa al menos 12 caracteres, con una mayúscula, una minúscula y un número.');
      return;
    }
    setBusy(true);
    try {
      if (token) {
        setMessage(await resetPassword({ token, password }));
        setComplete(true);
      } else {
        setMessage(await requestPasswordReset(email.trim()));
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo completar la solicitud.');
    } finally {
      setBusy(false);
    }
  }

  const title = token ? 'Crea una contraseña nueva' : 'Recupera tu acceso';
  const subtitle = token
    ? 'Elige una contraseña segura para volver a entrar en tu cuenta.'
    : 'Te enviaremos un enlace seguro si encontramos una cuenta asociada.';

  return (
    <AuthLayout title={title} subtitle={subtitle}>
      {complete ? (
        <div className="auth-form">
          <p className="success-message" role="status">{message}</p>
          <Link className="primary-button button-link" to="/login">Ir a iniciar sesión</Link>
        </div>
      ) : (
        <form className="auth-form" onSubmit={submit}>
          {token ? (
            <>
              <PasswordField id="reset-password" label="Contraseña nueva" value={password} onChange={setPassword} autoComplete="new-password" />
              <p className="hint">12 caracteres como mínimo, con mayúscula, minúscula y número.</p>
            </>
          ) : (
            <div className="field"><label htmlFor="reset-email">Correo electrónico</label><input id="reset-email" name="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" maxLength={254} required /></div>
          )}
          {error && <p className="form-error" role="alert">{error}</p>}
          {message && <p className="success-message" role="status">{message}</p>}
          <button className="primary-button" type="submit" disabled={busy}>{busy ? 'Un momento…' : token ? 'Guardar contraseña nueva' : 'Enviar enlace'}</button>
          <p className="auth-switch"><Link to="/login">Volver a iniciar sesión</Link></p>
        </form>
      )}
    </AuthLayout>
  );
}
