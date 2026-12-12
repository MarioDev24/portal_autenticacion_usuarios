export interface User {
  id: number;
  name: string;
  email: string;
  role: 'user' | 'admin';
  isActive: boolean;
  createdAt: string;
}

interface UserResponse { user: User }
interface UsersResponse { users: User[] }
interface CsrfResponse { csrfToken: string }
let csrfToken: string | null = null;

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
    });
  } catch {
    throw new Error('No se pudo conectar con el servidor. Comprueba que la API esté en ejecución e inténtalo de nuevo.');
  }

  if (response.status === 204) return undefined as T;

  let payload: unknown;
  if (response.headers.get('content-type')?.includes('application/json')) {
    try {
      payload = await response.json() as unknown;
    } catch {
      throw new Error('El servidor devolvió una respuesta incompleta. Inténtalo de nuevo.');
    }
  }

  if (!response.ok) {
    if (typeof payload === 'object' && payload !== null && 'error' in payload && typeof payload.error === 'string') {
      throw new Error(payload.error);
    }
    if (response.status === 502 || response.status === 503 || response.status === 504) {
      throw new Error('El servicio no está disponible en este momento. Inténtalo de nuevo más tarde.');
    }
    throw new Error('No fue posible completar la solicitud. Inténtalo de nuevo.');
  }

  if (payload === undefined) {
    throw new Error('El servidor devolvió una respuesta inesperada. Inténtalo de nuevo.');
  }
  return payload as T;
}

export async function register(data: { name: string; email: string; password: string }): Promise<User> {
  return (await request<UserResponse>('/api/auth/register', { method: 'POST', body: JSON.stringify(data) })).user;
}

export async function login(data: { email: string; password: string }): Promise<User> {
  return (await request<UserResponse>('/api/auth/login', { method: 'POST', body: JSON.stringify(data) })).user;
}

export async function requestPasswordReset(email: string): Promise<string> {
  const response = await request<{ message: string }>('/api/auth/password-reset/request', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
  return response.message;
}

export async function resetPassword(data: { token: string; password: string }): Promise<string> {
  const response = await request<{ message: string }>('/api/auth/password-reset/confirm', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  return response.message;
}

export async function currentUser(): Promise<User> {
  return (await request<UserResponse>('/api/auth/me')).user;
}

export async function getCsrfToken(): Promise<string> {
  csrfToken = (await request<CsrfResponse>('/api/auth/csrf')).csrfToken;
  return csrfToken;
}

export async function logout(): Promise<void> {
  const token = csrfToken ?? await getCsrfToken();
  await request<void>('/api/auth/logout', { method: 'POST', headers: { 'X-CSRF-Token': token } });
  csrfToken = null;
}

export async function listUsers(): Promise<User[]> {
  return (await request<UsersResponse>('/api/users')).users;
}

export async function updateUser(id: number, change: { role?: User['role']; isActive?: boolean }): Promise<User> {
  const token = csrfToken ?? await getCsrfToken();
  return (await request<UserResponse>(`/api/users/${id}`, { method: 'PATCH', headers: { 'X-CSRF-Token': token }, body: JSON.stringify(change) })).user;
}
