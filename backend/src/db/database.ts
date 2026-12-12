import 'dotenv/config';
import Database from 'better-sqlite3';
import { chmodSync, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const databasePath = process.env.DATABASE_PATH;
if (!databasePath) throw new Error('DATABASE_PATH es obligatorio.');

const absolutePath = resolve(databasePath);
const directory = dirname(absolutePath);
if (directory === resolve(process.cwd())) throw new Error('DATABASE_PATH debe estar dentro de un directorio de datos dedicado.');
const directoryExisted = existsSync(directory);
mkdirSync(directory, { recursive: true, mode: 0o700 });
const directoryMode = statSync(directory).mode & 0o777;
if (directoryExisted && (directoryMode & 0o077) !== 0) {
  throw new Error('El directorio DATABASE_PATH permite acceso a otros usuarios; restringe sus permisos antes de iniciar.');
}
if (!directoryExisted) chmodSync(directory, 0o700);

export const db = new Database(absolutePath);
chmodSync(absolutePath, 0o600);
db.pragma('foreign_keys = ON');
db.pragma('journal_mode = WAL');
db.pragma('busy_timeout = 5000');
db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
db.prepare("DELETE FROM sessions WHERE expires_at <= datetime('now')").run();
db.prepare("DELETE FROM password_reset_tokens WHERE expires_at <= datetime('now')").run();

export interface UserRecord {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: 'user' | 'admin';
  is_active: number;
  created_at: string;
}

export interface PublicUser {
  id: number;
  name: string;
  email: string;
  role: 'user' | 'admin';
  isActive: boolean;
  createdAt: string;
}

export function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.is_active === 1,
    createdAt: user.created_at,
  };
}
