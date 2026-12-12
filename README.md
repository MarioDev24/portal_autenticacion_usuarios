# Portal de admisión: cuentas y acceso

Portal web full-stack para crear y administrar cuentas de acceso. No recibe, procesa ni almacena postulaciones o datos de programas. El registro público siempre crea usuarios estándar; los permisos administrativos se asignan únicamente mediante un bootstrap local.

## Características

- Registro, inicio y cierre de sesión y perfil autenticado.
- Recuperación de contraseña por correo SMTP, con enlaces de un solo uso que vencen en 30 minutos.
- Panel personal y consola administrativa con búsqueda de cuentas.
- Cambio de rol y activación o pausa de cuentas.
- Protección contra la eliminación accidental del último administrador activo.
- Interfaz adaptable a móvil, en español, con foco visible y soporte para movimiento reducido.
- API REST y persistencia SQLite.

## Tecnologías

- Frontend: React 18, TypeScript estricto, Vite, Tailwind CSS y PostCSS.
- Backend: Node.js, Express, TypeScript, `better-sqlite3`, `bcryptjs` y `dotenv`.
- Producción: Nginx como servidor estático y proxy inverso; `systemd` como supervisor sugerido.

## Seguridad

- Contraseñas hasheadas con bcrypt (12 rondas); no se almacenan ni serializan en texto plano.
- Sesiones aleatorias en cookies `HttpOnly`, `SameSite=Strict` y `Secure` en producción. SQLite guarda el hash del token de sesión.
- Protección CSRF y validación de origen para operaciones mutables.
- Límites de intentos para login, registro y recuperación; Helmet/CSP, límite de tamaño JSON y consultas parametrizadas.
- Los registros públicos no pueden asignarse el rol de administrador.
- No se incluyen credenciales reales. Los secretos se configuran fuera del código y del repositorio.
- SQLite exige un directorio de datos dedicado y privado. El archivo de base usa permisos `0600`; directorios existentes accesibles por otros usuarios se rechazan.
- Express escucha solo en `127.0.0.1`; no expongas directamente el puerto de Node a Internet.

## Requisitos

- Node.js 20 o superior y npm.
- Nginx para producción.
- Toolchain de compilación compatible con `better-sqlite3` si el sistema no tiene un binario precompilado.

## Desarrollo local

Instala dependencias:

```bash
cd backend && npm install
cd ../frontend && npm install
```

Crea el archivo de entorno privado y edítalo para sustituir el correo de ejemplo y el marcador de contraseña:

```bash
cp backend/.env.example backend/.env
chmod 600 backend/.env
```

Genera una contraseña fuerte fuera del código, por ejemplo con `openssl rand -base64 32`. No copies el secreto a este README, no lo pongas en scripts o historial de comandos y no compartas ni subas `backend/.env`.

Crea o actualiza el administrador inicial usando la configuración de `backend/.env`:

```bash
cd backend
npm run admin:create
```

Inicia cada servicio en una terminal distinta:

```bash
cd backend && npm run dev
```

```bash
cd frontend && npm run dev
```

Abre la URL de Vite que indique la terminal. El proxy de desarrollo reenvía `/api` a `127.0.0.1:3000`.

## API

| Método | Ruta | Acceso | Propósito |
|---|---|---|---|
| `POST` | `/api/auth/register` | Público | Crear cuenta estándar e iniciar sesión |
| `POST` | `/api/auth/login` | Público | Iniciar sesión |
| `POST` | `/api/auth/logout` | Sesión + CSRF | Cerrar sesión |
| `GET` | `/api/auth/me` | Sesión | Consultar perfil actual |
| `GET` | `/api/auth/csrf` | Sesión | Obtener token CSRF |
| `GET` | `/api/users` | Administrador | Listar cuentas sin hashes |
| `PATCH` | `/api/users/:id` | Admin + CSRF | Cambiar rol o estado |
| `GET` | `/api/health` | Público | Comprobar API |
| `POST` | `/api/auth/password-reset/request` | Público | Solicitar enlace de recuperación |
| `POST` | `/api/auth/password-reset/confirm` | Público | Cambiar contraseña con token válido |

La solicitud de recuperación siempre responde con un mensaje genérico para no revelar si el correo está registrado. Los tokens aleatorios se guardan como hash, expiran a los 30 minutos y su uso invalida todos los tokens anteriores y sesiones de esa cuenta. Ambos endpoints tienen límites de solicitudes. Los errores se responden como JSON con la propiedad `error`; las contraseñas nunca se incluyen en las respuestas.

## Configuración de correo para recuperación

Configura todas las variables SMTP en `backend/.env` para habilitar la recuperación. `SMTP_PORT=587` usa STARTTLS; el puerto `465` usa TLS implícito. En producción establece `APP_URL` con la URL HTTPS pública exacta, por ejemplo `https://portal.ejemplo.org`. Si SMTP no está configurado, la API devuelve `503` para solicitudes de recuperación en vez de simular el envío.

| Variable | Descripción |
|---|---|
| `SMTP_HOST` | Servidor SMTP del proveedor |
| `SMTP_PORT` | Puerto SMTP (587 STARTTLS o 465 TLS) |
| `SMTP_USER` | Usuario SMTP |
| `SMTP_PASSWORD` | Contraseña o secreto SMTP; mantener fuera de Git |
| `MAIL_FROM` | Remitente verificado, por ejemplo `Portal <cuentas@ejemplo.org>` |
| `APP_URL` | URL base del frontend para construir el enlace |

## Pruebas y compilación

```bash
cd backend
npm run typecheck
npm test
mkdir -p data && chmod 700 data
DATABASE_PATH="$(pwd)/data/build.db" npm run build
```

```bash
cd frontend
npm run typecheck
npm run build
```

`npm test` ejecuta pruebas de validación de correo y contraseña. En backend, `npm start` ejecuta `dist/src/index.js` y requiere `DATABASE_PATH`.

## Despliegue en Linux con Nginx y systemd

Esta guía describe una instalación de referencia; adapta rutas, dominio, usuario y certificados a tu servidor. Construye en un sistema compatible con la arquitectura de producción, especialmente por `better-sqlite3`.

### 1. Preparar servidor y datos

Instala Node.js 20+, npm, Nginx y las herramientas de compilación necesarias si `better-sqlite3` no dispone de binario precompilado. Coloca el proyecto, por ejemplo, en `/srv/admission`. Crea un usuario de servicio sin acceso interactivo y un directorio privado para SQLite:

```bash
sudo useradd --system --home /srv/admission --shell /usr/sbin/nologin admission
sudo install -d -o admission -g admission -m 700 /var/lib/admission
```

El código debe ser legible y el backend debe poder escribir donde se almacenan sus dependencias compiladas. El directorio de datos debe pertenecer al usuario del servicio y estar fuera del directorio estático de Nginx.

### 2. Configurar variables y bootstrap

Crea `backend/.env` a partir de `backend/.env.example`. Configura valores reales para este servidor, especialmente:

```dotenv
NODE_ENV=production
PORT=3000
DATABASE_PATH=/var/lib/admission/users.db
ADMIN_NAME=Administración
ADMIN_EMAIL=CAMBIAR_POR_EL_CORREO_ADMINISTRATIVO
ADMIN_PASSWORD=CAMBIAR_POR_UN_SECRETO_GENERADO
SMTP_HOST=smtp.proveedor.example
SMTP_PORT=587
SMTP_USER=USUARIO_SMTP
SMTP_PASSWORD=CAMBIAR_POR_EL_SECRETO_SMTP
MAIL_FROM=Portal de admisión <cuentas@tu-dominio.example>
APP_URL=https://portal.tu-dominio.example
```

Los valores de correo, contraseñas, SMTP y dominio son marcadores de ejemplo, no credenciales válidas. Sustitúyelos por los valores de tu proveedor y dominio usando un gestor de secretos o un método seguro; no incluyas secretos en comandos guardados, documentación, logs ni Git. Protege el archivo para que solo administración del servidor y el servicio puedan leerlo (por ejemplo, propietario `root`, grupo `admission`, modo `0640`). `DATABASE_PATH` debe ser una ruta absoluta dentro del directorio dedicado y privado.

Instala dependencias y compila backend y frontend. Ejecuta los comandos de backend desde su carpeta para que `.env` se cargue desde la ubicación esperada:

```bash
cd /srv/admission/backend
npm ci
npm run build
npm run admin:create
cd /srv/admission/frontend
npm ci
npm run build
```

El comando `admin:create` crea o actualiza la cuenta indicada por las variables de entorno. Para compilar TypeScript se necesitan las dependencias de desarrollo; si decides podarlas después, hazlo solo tras el build y el bootstrap inicial. La ejecución normal requiere las dependencias de producción.

### 3. Ejecutar el backend con systemd

Crea `/etc/systemd/system/admission.service` y ajusta usuario, rutas y ubicación de Node (`command -v node`):

```ini
[Unit]
Description=Portal de admisión API
After=network.target

[Service]
Type=simple
User=admission
Group=admission
WorkingDirectory=/srv/admission/backend
EnvironmentFile=/srv/admission/backend/.env
ExecStart=/usr/bin/node /srv/admission/backend/dist/src/index.js
Restart=on-failure
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/var/lib/admission

[Install]
WantedBy=multi-user.target
```

Habilita el servicio y revisa su estado:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now admission
sudo systemctl status admission
sudo journalctl -u admission -n 100 --no-pager
```

Express enlaza a `127.0.0.1`; permite el acceso público solo a través de Nginx.

### 4. Publicar con Nginx y HTTPS

Copia el build de `frontend/dist` a la raíz estática configurada en Nginx o ajusta `root` en `nginx/admission.conf`. Cambia `server_name` al dominio real y verifica que `/api/` proxyee a `127.0.0.1:3000`. Instala el bloque en la configuración de sitios de Nginx, prueba y recarga:

```bash
sudo nginx -t
sudo systemctl reload nginx
```

El archivo `/home/dev_yunko/Escritorio/Cursos/Devops/Nginx/pruebas/nginx/admission.conf` es una plantilla HTTP para adaptar y validar; **no la publiques en Internet sin TLS**. Configura un certificado válido, redirección HTTP→HTTPS y las directivas `listen 443 ssl`, `ssl_certificate` y `ssl_certificate_key` adecuadas. Cuando TLS esté activo, añade `upgrade-insecure-requests` a la CSP de Nginx. En `NODE_ENV=production`, las cookies incluyen `Secure`. No abras el puerto `3000` en el firewall.

Después del despliegue comprueba `/api/health`, crea una cuenta estándar, inicia sesión y valida el acceso administrativo. Mantén Nginx y TLS actualizados y haz copias de seguridad protegidas del directorio de datos SQLite.

## Variables de entorno

| Variable | Cuándo se usa | Descripción |
|---|---|---|
| `NODE_ENV` | Ejecución | Usa `production` en despliegue; activa cookies `Secure` |
| `PORT` | Opcional | Puerto local de Express; predeterminado `3000` |
| `DATABASE_PATH` | Obligatoria | Archivo SQLite dentro de un directorio privado dedicado |
| `ADMIN_NAME` | Bootstrap | Nombre de la cuenta administradora |
| `ADMIN_EMAIL` | Bootstrap | Correo que recibirá permisos administrativos |
| `ADMIN_PASSWORD` | Bootstrap | Secreto fuerte: mínimo 12 caracteres con mayúscula, minúscula y número |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | Recuperación | Credenciales del servidor SMTP; configurar todas juntas |
| `MAIL_FROM` | Recuperación | Remitente verificado para los correos |
| `APP_URL` | Recuperación | URL pública del frontend; debe ser HTTPS en producción |

La aplicación usa sesiones opacas guardadas en SQLite, no JWT; no requiere ni configura `JWT_SECRET`.

