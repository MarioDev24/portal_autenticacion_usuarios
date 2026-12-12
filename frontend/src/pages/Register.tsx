import { RegisterForm } from '../components/RegisterForm';
import { AuthLayout } from '../components/AuthLayout';

export function Register({ onSuccess }: { onSuccess: () => void }) {
  return <AuthLayout title="Crea tu cuenta" subtitle="Regístrate para acceder al portal de admisión."><RegisterForm onSuccess={onSuccess} /></AuthLayout>;
}
