import nodemailer from 'nodemailer';

const smtpHost = process.env.SMTP_HOST;
const smtpPort = Number(process.env.SMTP_PORT ?? 587);
const smtpUser = process.env.SMTP_USER;
const smtpPassword = process.env.SMTP_PASSWORD;
const from = process.env.MAIL_FROM;
const appUrl = process.env.APP_URL;

const mailSettings = [smtpHost, smtpUser, smtpPassword, from, appUrl];
const smtpConfigured = mailSettings.every(Boolean);
if (mailSettings.some(Boolean) && !smtpConfigured) {
  throw new Error('Configura SMTP_HOST, SMTP_USER, SMTP_PASSWORD, MAIL_FROM y APP_URL juntos para habilitar recuperación.');
}
if (smtpConfigured && (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535)) {
  throw new Error('SMTP_PORT debe ser un puerto válido.');
}
if (appUrl) {
  const parsedAppUrl = new URL(appUrl);
  if (!['http:', 'https:'].includes(parsedAppUrl.protocol) || (process.env.NODE_ENV === 'production' && parsedAppUrl.protocol !== 'https:')) {
    throw new Error('APP_URL debe ser HTTPS en producción y HTTP/HTTPS en desarrollo.');
  }
}

const transporter = smtpConfigured
  ? nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      requireTLS: smtpPort !== 465,
      auth: { user: smtpUser, pass: smtpPassword },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    })
  : null;

export function isMailConfigured(): boolean {
  return transporter !== null;
}

export async function sendPasswordResetEmail(email: string, token: string): Promise<void> {
  if (!transporter || !from || !appUrl) throw new Error('El correo SMTP no está configurado.');
  const resetUrl = new URL('/reset-password', appUrl);
  resetUrl.hash = new URLSearchParams({ token }).toString();
  const safeUrl = resetUrl.toString();
  await transporter.sendMail({
    from,
    to: email,
    subject: 'Restablece tu contraseña del portal',
    text: `Recibimos una solicitud para cambiar la contraseña de tu cuenta. Abre este enlace antes de 30 minutos:\n\n${safeUrl}\n\nSi no solicitaste este cambio, ignora este mensaje.`,
    html: `<p>Recibimos una solicitud para cambiar la contraseña de tu cuenta.</p><p><a href="${safeUrl}">Restablecer contraseña</a></p><p>El enlace vence en 30 minutos. Si no solicitaste este cambio, ignora este mensaje.</p>`,
  });
}
