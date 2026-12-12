import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import { db, toPublicUser, type UserRecord } from '../db/database.js';
import { isMailConfigured, sendPasswordResetEmail } from '../email.js';
import { createSession, requireAuth, requireCsrf, type AuthenticatedRequest } from '../middleware/validate.js';
import { normalizeEmail, validPassword } from '../middleware/validate-input.js';

export const authRouter = Router();
const dummyHash = bcrypt.hashSync(randomBytes(24).toString('hex'), 12);

function requestBody(req: AuthenticatedRequest): Record<string, unknown> {
  return typeof req.body === 'object' && req.body !== null && !Array.isArray(req.body)
    ? req.body as Record<string, unknown>
    : {};
}

authRouter.get('/csrf', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ csrfToken: req.csrfToken });
});

authRouter.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});

authRouter.post('/register', async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = requestBody(req);
    const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : '';
    const email = normalizeEmail(body.email);
    if (name.length < 2 || name.length > 100 || !email || !validPassword(body.password)) {
      res.status(400).json({ error: 'Revisa tu nombre, correo y contraseña. Usa al menos 12 caracteres con mayúscula, minúscula y número.' });
      return;
    }
    const passwordHash = await bcrypt.hash(body.password, 12);
    const result = db.prepare("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'user')").run(name, email, passwordHash);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid) as UserRecord;
    createSession(user, res);
    res.status(201).json({ user: toPublicUser(user) });
  } catch (error) {
    if (error instanceof Error && error.message.includes('UNIQUE constraint failed: users.email')) {
      res.status(409).json({ error: 'Ya existe una cuenta con ese correo.' });
      return;
    }
    next(error);
  }
});

authRouter.post('/login', async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = requestBody(req);
    const email = normalizeEmail(body.email);
    const password = typeof body.password === 'string' ? body.password : '';
    if (!email || password.length === 0 || Buffer.byteLength(password, 'utf8') > 72) {
      res.status(400).json({ error: 'Escribe un correo y una contraseña válidos.' });
      return;
    }
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as UserRecord | undefined;
    const matches = await bcrypt.compare(password, user?.password_hash ?? dummyHash);
    if (!user || !matches || user.is_active !== 1) {
      res.status(401).json({ error: 'El correo o la contraseña no son correctos.' });
      return;
    }
    createSession(user, res);
    res.json({ user: toPublicUser(user) });
  } catch (error) {
    next(error);
  }
});

authRouter.post('/password-reset/request', async (req: AuthenticatedRequest, res) => {
  const genericMessage = 'Si existe una cuenta activa con ese correo, recibirás instrucciones para restablecer la contraseña.';
  if (!isMailConfigured()) {
    res.status(503).json({ error: 'La recuperación de contraseña no está disponible en este momento.' });
    return;
  }

  const email = normalizeEmail(requestBody(req).email);
  if (email) {
    const user = db.prepare('SELECT id, email FROM users WHERE email = ? AND is_active = 1').get(email) as { id: number; email: string } | undefined;
    if (user) {
      const token = randomBytes(32).toString('base64url');
      const tokenHash = createHash('sha256').update(token).digest('hex');
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString().replace('T', ' ').slice(0, 19);
      const createResetToken = db.transaction(() => {
        db.prepare('DELETE FROM password_reset_tokens WHERE user_id = ?').run(user.id);
        db.prepare('INSERT INTO password_reset_tokens (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(tokenHash, user.id, expiresAt);
      });
      createResetToken();
      void sendPasswordResetEmail(user.email, token).catch(() => {
        db.prepare('DELETE FROM password_reset_tokens WHERE token_hash = ?').run(tokenHash);
        console.error('No se pudo enviar un correo de recuperación. Revisa la configuración SMTP.');
      });
    }
  }
  res.status(202).json({ message: genericMessage });
});

authRouter.post('/password-reset/confirm', async (req: AuthenticatedRequest, res) => {
  const body = requestBody(req);
  const token = typeof body.token === 'string' && body.token.length <= 128 ? body.token : '';
  if (!token || !validPassword(body.password)) {
    res.status(400).json({ error: 'El enlace no es válido o venció. Revisa también los requisitos de la nueva contraseña.' });
    return;
  }

  const tokenHash = createHash('sha256').update(token).digest('hex');
  const reset = db.prepare("SELECT user_id FROM password_reset_tokens WHERE token_hash = ? AND expires_at > datetime('now')").get(tokenHash) as { user_id: number } | undefined;
  if (!reset) {
    res.status(400).json({ error: 'El enlace no es válido o venció. Solicita uno nuevo para continuar.' });
    return;
  }

  const passwordHash = await bcrypt.hash(body.password, 12);
  const completeReset = db.transaction(() => {
    const currentToken = db.prepare("SELECT user_id FROM password_reset_tokens WHERE token_hash = ? AND expires_at > datetime('now')").get(tokenHash) as { user_id: number } | undefined;
    if (!currentToken || currentToken.user_id !== reset.user_id) return false;
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(passwordHash, reset.user_id);
    db.prepare('DELETE FROM password_reset_tokens WHERE user_id = ?').run(reset.user_id);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(reset.user_id);
    return true;
  });
  if (!completeReset()) {
    res.status(400).json({ error: 'El enlace no es válido o venció. Solicita uno nuevo para continuar.' });
    return;
  }
  res.json({ message: 'Tu contraseña se actualizó. Ya puedes iniciar sesión.' });
});


authRouter.post('/logout', requireAuth, requireCsrf, (req: AuthenticatedRequest, res) => {
  db.prepare('DELETE FROM sessions WHERE id = ?').run(req.sessionId);
  res.clearCookie('admission_session', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/' });
  res.status(204).end();
});

