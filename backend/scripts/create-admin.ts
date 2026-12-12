import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { db, type UserRecord } from '../src/db/database.js';
import { normalizeEmail, validPassword } from '../src/middleware/validate-input.js';

const email = normalizeEmail(process.env.ADMIN_EMAIL);
const password = process.env.ADMIN_PASSWORD;
if (!email || !validPassword(password)) {
  throw new Error('Define ADMIN_EMAIL y ADMIN_PASSWORD (12+ caracteres, mayúscula, minúscula y número) en el entorno antes del bootstrap.');
}
const name = process.env.ADMIN_NAME?.trim().replace(/\s+/g, ' ') || 'Administración';
if (name.length < 2 || name.length > 100) throw new Error('ADMIN_NAME debe tener entre 2 y 100 caracteres.');

const existing = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as UserRecord | undefined;
const passwordHash = await bcrypt.hash(password, 12);
if (existing) {
  db.prepare("UPDATE users SET name = ?, password_hash = ?, role = 'admin', is_active = 1 WHERE id = ?").run(name, passwordHash, existing.id);
  console.info('La cuenta administradora existente se actualizó.');
} else {
  db.prepare("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'admin')").run(name, email, passwordHash);
  console.info('Cuenta administradora creada.');
}
