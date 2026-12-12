import { LoginForm } from '../components/LoginForm';
import { AuthLayout } from '../components/AuthLayout';

export function Login({ onSuccess }: { onSuccess: () => void }) {
  return <AuthLayout title="Qué bueno verte" subtitle="Inicia sesión con los datos de tu cuenta."><LoginForm onSuccess={onSuccess} /></AuthLayout>;
}
