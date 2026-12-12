import { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { currentUser, logout, type User } from './api/auth';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { Dashboard } from './pages/Dashboard';
import { ResetPassword } from './pages/ResetPassword';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  useEffect(() => {
    let ignore = false;
    currentUser().then((result) => { if (!ignore) setUser(result); }).catch(() => { if (!ignore) setUser(null); }).finally(() => { if (!ignore) setLoading(false); });
    return () => { ignore = true; };
  }, []);
  function signedIn() { void currentUser().then((result) => { setUser(result); navigate('/'); }).catch(() => navigate('/login')); }
  async function signedOut() { await logout(); setUser(null); navigate('/login'); }
  if (loading) return <main className="loading-screen" aria-live="polite">Cargando el portal…</main>;
  return <Routes><Route path="/login" element={user ? <Navigate to="/" replace /> : <Login onSuccess={signedIn} />} /><Route path="/register" element={user ? <Navigate to="/" replace /> : <Register onSuccess={signedIn} />} /><Route path="/reset-password" element={user ? <Navigate to="/" replace /> : <ResetPassword />} /><Route path="/" element={user ? <Dashboard user={user} onLogout={signedOut} /> : <Navigate to="/login" replace />} /><Route path="*" element={<Navigate to="/" replace />} /></Routes>;
}
