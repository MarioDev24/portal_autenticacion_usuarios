import 'dotenv/config';
import express, { type ErrorRequestHandler } from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import { authRouter } from './routes/auth.js';
import { usersRouter } from './routes/users.js';
import { requireSameOrigin } from './middleware/validate.js';
import './db/database.js';

const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT debe ser un puerto válido.');
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', process.env.NODE_ENV === 'production' ? 'loopback' : false);
app.use(helmet({ contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"], baseUri: ["'none'"], formAction: ["'self'"], styleSrc: ["'self'", 'https://fonts.googleapis.com'], scriptSrc: ["'self'"], connectSrc: ["'self'"], fontSrc: ["'self'", 'https://fonts.gstatic.com'], objectSrc: ["'none'"], upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null } } }));
app.use(express.json({ limit: '10kb', strict: true }));
app.use(cookieParser());
app.use('/api/auth/login', rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Demasiados intentos. Espera 15 minutos y vuelve a intentarlo.' } }));
app.use('/api/auth/register', rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Se alcanzó el límite de registros. Inténtalo más tarde.' } }));
app.use('/api/auth/password-reset/request', rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Se alcanzó el límite de solicitudes. Inténtalo más tarde.' } }));
app.use('/api/auth/password-reset/confirm', rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Se alcanzó el límite de intentos. Inténtalo más tarde.' } }));
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/api', requireSameOrigin);
app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api', (_req, res) => res.status(404).json({ error: 'No se encontró este recurso.' }));

const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  if (error instanceof SyntaxError) {
    res.status(400).json({ error: 'El contenido de la solicitud no es JSON válido.' });
    return;
  }
  const status = typeof error === 'object' && error !== null && 'status' in error && typeof error.status === 'number' ? error.status : 500;
  if (status >= 500) console.error('Error interno de la API');
  res.status(status).json({ error: status >= 500 ? 'Ocurrió un error interno. Inténtalo más tarde.' : 'La solicitud no es válida.' });
};
app.use(errorHandler);

app.listen(port, '127.0.0.1', () => {
  console.info(`API de admisión disponible en 127.0.0.1:${port}`);
});
