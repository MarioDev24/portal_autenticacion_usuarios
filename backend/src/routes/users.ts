import { Router } from 'express';
import { db, toPublicUser, type UserRecord } from '../db/database.js';
import { requireAdmin, requireAuth, requireCsrf, type AuthenticatedRequest } from '../middleware/validate.js';

export const usersRouter = Router();
usersRouter.use(requireAuth, requireAdmin);

usersRouter.get('/', (req: AuthenticatedRequest, res) => {
  const users = db.prepare('SELECT * FROM users ORDER BY created_at DESC, id DESC').all() as UserRecord[];
  res.json({ users: users.map(toPublicUser) });
});

usersRouter.patch('/:id', requireCsrf, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    res.status(400).json({ error: 'La cuenta indicada no es válida.' });
    return;
  }
  const body = typeof req.body === 'object' && req.body !== null ? req.body as Record<string, unknown> : {};
  const role = body.role;
  const isActive = body.isActive;
  if ((role !== undefined && role !== 'user' && role !== 'admin') || (isActive !== undefined && typeof isActive !== 'boolean') || (role === undefined && isActive === undefined)) {
    res.status(400).json({ error: 'El cambio solicitado no es válido.' });
    return;
  }
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRecord | undefined;
  if (!target) {
    res.status(404).json({ error: 'No se encontró esa cuenta.' });
    return;
  }
  const willBeAdmin = role === undefined ? target.role === 'admin' : role === 'admin';
  const willBeActive = isActive === undefined ? target.is_active === 1 : isActive;
  if (target.id === req.user?.id && (!willBeActive || !willBeAdmin)) {
    res.status(400).json({ error: 'No puedes desactivar ni quitar el acceso de administración a tu propia cuenta.' });
    return;
  }
  const otherActiveAdmins = db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin' AND is_active = 1 AND id != ?").get(id) as { count: number };
  if (target.role === 'admin' && target.is_active === 1 && (!willBeAdmin || !willBeActive) && otherActiveAdmins.count === 0) {
    res.status(400).json({ error: 'Debe permanecer al menos una cuenta administradora activa.' });
    return;
  }
  db.prepare('UPDATE users SET role = ?, is_active = ? WHERE id = ?').run(willBeAdmin ? 'admin' : 'user', willBeActive ? 1 : 0, id);
  if (!willBeActive) db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRecord;
  res.json({ user: toPublicUser(updated) });
});
