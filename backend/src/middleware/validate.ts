import type { Request, Response, NextFunction } from 'express';
import { randomBytes, createHash } from 'node:crypto';
import { db, type PublicUser, type UserRecord, toPublicUser } from '../db/database.js';

export interface AuthenticatedRequest extends Request {
  user?: PublicUser;
  sessionId?: number;
  csrfToken?: string;
}

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

export function validPassword(value: unknown): value is string {
  return typeof value === 'string' && value.length >= 12 && Buffer.byteLength(value, 'utf8') <= 72 && /[a-z]/.test(value) && /[A-Z]/.test(value) && /\d/.test(value);
}

export function createSession(user: UserRecord, res: Response): void {
  const token = randomBytes(32).toString('base64url');
  const csrfToken = randomBytes(32).toString('base64url');
  const tokenHash = createHash('sha256').update(token).digest('hex');
  const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().replace('T', ' ').slice(0, 19);
  db.prepare('INSERT INTO sessions (token_hash, csrf_token, user_id, expires_at) VALUES (?, ?, ?, ?)').run(tokenHash, csrfToken, user.id, expiresAt);
  res.cookie('admission_session', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: 8 * 60 * 60 * 1000,
  });
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = req.cookies?.admission_session;
  if (typeof token !== 'string' || token.length > 128) {
    res.status(401).json({ error: 'Inicia sesión para continuar.' });
    return;
  }
  const tokenHash = createHash('sha256').update(token).digest('hex');
  const row = db.prepare(`SELECT s.id AS session_id, s.csrf_token, u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > datetime('now')`).get(tokenHash) as (UserRecord & { session_id: number; csrf_token: string }) | undefined;
  if (!row || row.is_active !== 1) {
    if (row) db.prepare('DELETE FROM sessions WHERE id = ?').run(row.session_id);
    res.clearCookie('admission_session', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/' });
    res.status(401).json({ error: 'La sesión no es válida. Inicia sesión de nuevo.' });
    return;
  }
  req.user = toPublicUser(row);
  req.sessionId = row.session_id;
  req.csrfToken = row.csrf_token;
  next();
}

export function requireSameOrigin(req: Request, res: Response, next: NextFunction): void {
  const origin = req.get('origin');
  const fetchSite = req.get('sec-fetch-site');
  if (fetchSite === 'cross-site') {
    res.status(403).json({ error: 'La solicitud fue bloqueada por seguridad.' });
    return;
  }
  if (!origin && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    res.status(403).json({ error: 'La solicitud no incluye un origen verificable.' });
    return;
  }
  if (origin) {
    try {
      const parsed = new URL(origin);
      const host = req.get('host');
      const forwardedProto = req.get('x-forwarded-proto');
      const protocol = req.protocol;
      if (parsed.host !== host || (parsed.protocol !== `${protocol}:` && parsed.protocol !== `${forwardedProto}:`)) {
        res.status(403).json({ error: 'El origen de la solicitud no es válido.' });
        return;
      }
    } catch {
      res.status(403).json({ error: 'El origen de la solicitud no es válido.' });
      return;
    }
  }
  next();
}

export function requireCsrf(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.csrfToken || req.get('x-csrf-token') !== req.csrfToken) {
    res.status(403).json({ error: 'La solicitud de seguridad expiró. Recarga la página e inténtalo de nuevo.' });
    return;
  }
  next();
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (req.user?.role !== 'admin') {
    res.status(403).json({ error: 'No tienes permiso para administrar cuentas.' });
    return;
  }
  next();
}
