# AGENTS.md — Registro de Usuarios (Nginx + React + Node.js)

## Descripción del proyecto

Aplicación web de registro e inicio de sesión de usuarios. El `index.html` actual es una prueba estática servida por Nginx. El objetivo es convertirla en una aplicación full-stack funcional con persistencia real de datos de usuario.

**Formulario existente** (`index.html`):
- Nombre completo
- Correo electrónico
- Contraseña

## Stack tecnológico

| Capa | Tecnología |
|------|-----------|
| Frontend | React 18 + TypeScript + Vite |
| Estilos | Tailwind CSS (CDN → PostCSS en Vite) |
| Backend | Node.js + Express |
| Base de datos | SQLite (módulo nativo `better-sqlite3`) |
| Servidor web | Nginx (proxy inverso + archivos estáticos) |

---

## Estructura de carpetas objetivo

```
pruebas/
├── index.html              # Página estática original (referencia de diseño)
├── AGENTS.md
├── skills/
│   └── frontend-design/    # Skill instalado
├── frontend/               # App React + TypeScript + Vite
│   ├── src/
│   │   ├── components/
│   │   │   ├── RegisterForm.tsx
│   │   │   └── LoginForm.tsx
│   │   ├── pages/
│   │   │   ├── Register.tsx
│   │   │   └── Login.tsx
│   │   ├── api/
│   │   │   └── auth.ts     # fetch hacia el backend
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── index.html
│   ├── vite.config.ts
│   └── tsconfig.json
└── backend/                # API REST Node.js + Express
    ├── src/
    │   ├── db/
    │   │   ├── database.ts  # Inicialización SQLite
    │   │   └── schema.sql   # DDL de tablas
    │   ├── routes/
    │   │   └── auth.ts      # POST /register, POST /login
    │   ├── middleware/
    │   │   └── validate.ts  # Validación de inputs
    │   └── index.ts         # Punto de entrada Express
    ├── data/
    │   └── users.db         # Archivo SQLite (gitignore)
    └── package.json
```

---

## Base de datos — SQLite nativo

### Tabla `users`

```sql
CREATE TABLE IF NOT EXISTS users (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  name      TEXT    NOT NULL,
  email     TEXT    NOT NULL UNIQUE,
  password  TEXT    NOT NULL,          -- hash bcrypt
  created_at TEXT   DEFAULT (datetime('now'))
);
```

### Reglas de datos

- El campo `password` **nunca** se almacena en texto plano. Usar `bcryptjs` con salt rounds ≥ 12.
- El campo `email` debe validarse con una expresión regular estándar antes de insertar.
- Usar `better-sqlite3` (síncrono) para interacción con SQLite.

---

## API REST — Endpoints

### `POST /api/register`

**Body JSON:**
```json
{ "name": "string", "email": "string", "password": "string" }
```

**Respuestas:**
- `201` → Usuario creado. Devuelve `{ id, name, email, created_at }`.
- `400` → Validación fallida (campos vacíos, email inválido, contraseña débil).
- `409` → Email ya registrado.

---

### `POST /api/login`

**Body JSON:**
```json
{ "email": "string", "password": "string" }
```

**Respuestas:**
- `200` → Credenciales válidas. Devuelve `{ id, name, email }` + cookie de sesión o JWT.
- `401` → Email o contraseña incorrectos.
- `400` → Campos faltantes.

---

### `GET /api/users` *(solo desarrollo / debug)*

Devuelve la lista de usuarios registrados **sin** el campo `password`.

---

## Frontend — Componentes React

### `RegisterForm.tsx`

Replica visualmente el diseño del `index.html` (Inter, Tailwind, gradiente slate-indigo):
- Inputs: nombre, email, contraseña (con toggle mostrar/ocultar).
- Validación en cliente antes de enviar.
- Muestra el `successMessage` verde al recibir 201.
- Muestra errores inline (email duplicado, contraseña débil, etc.).

### `LoginForm.tsx`

Mismo sistema de diseño que `RegisterForm.tsx`:
- Inputs: email, contraseña.
- Redirige al dashboard o muestra error 401.

### `api/auth.ts`

```ts
export async function register(data: { name: string; email: string; password: string }) { ... }
export async function login(data: { email: string; password: string }) { ... }
```

Todas las llamadas usan `fetch` hacia `/api/*` (el proxy de Vite o Nginx redirige al backend).

---

## Skills activos

### `frontend-design`

Instalado en `skills/frontend-design/`. **Activar cuando:**

- Se construya o modifique cualquier componente visual (`RegisterForm`, `LoginForm`, páginas).
- Se elijan tipografías, colores o layouts nuevos.
- El diseño parezca genérico o no diferenciado.

**Referencia del diseño base** (extraída del `index.html`):
- Fondo: `bg-slate-100` con gradientes suaves `indigo-100` / `blue-100`.
- Tarjeta: `bg-white`, `rounded-2xl`, `shadow-xl`, animación `fade-in-up`.
- Tipografía: **Inter** (pesos 400, 500, 600, 700).
- Acento principal: `indigo-600`.
- Mantener coherencia visual entre la página estática y los nuevos componentes React.

---

## Convenciones de código

- **TypeScript estricto**: `"strict": true` en `tsconfig.json`.
- **Sin `any`**: tipar explícitamente los datos de usuario y las respuestas de la API.
- **Variables de entorno**: usar `.env` para `PORT`, `JWT_SECRET` y la ruta de la base de datos. Nunca hardcodear secretos.
- **Errores HTTP**: devolver siempre `{ error: string }` como JSON, nunca stack traces en producción.
- **Contraseñas**: hashear con `bcryptjs`, nunca loguear ni serializar.
- **Migraciones**: el script `db/database.ts` debe ejecutar el `schema.sql` al arrancar si las tablas no existen.

---

## Configuración de Nginx

```nginx
server {
    listen 80;

    # Archivos estáticos del build de Vite
    location / {
        root /var/www/pruebas/frontend/dist;
        try_files $uri $uri/ /index.html;
    }

    # Proxy hacia el backend Express
    location /api/ {
        proxy_pass http://localhost:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

---

## Checklist de implementación

## Estado para el alcance acordado: portal de cuentas y administración de usuarios

El portal no gestiona postulaciones ni almacena datos de programas. Las cuentas públicas reciben rol estándar; la administración se crea mediante bootstrap local.

- [x] Crear frontend React 18 + TypeScript + Vite y estilos Tailwind compilados con PostCSS
- [x] Crear backend Express + SQLite (`better-sqlite3`) + `bcryptjs` + `dotenv`
- [x] Crear esquema e inicialización segura con índices y expiración de sesiones
- [x] Implementar registro, inicio/cierre de sesión y perfil actual
- [x] Añadir consola de administración, cambio de rol y activación/desactivación de usuarios
- [x] Proteger cookies/sesiones, endpoints mutables con CSRF, login con rate limit y acceso de administración
- [x] Configurar proxy de desarrollo, Nginx de ejemplo y excluir DB/secretos de git
- [x] Instalar dependencias y validar compilación, tipos y pruebas automatizadas
- [ ] Validar despliegue nginx en un entorno con permisos de servicio y TLS configurado

