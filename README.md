# Tienda Lab — Full Stack (Angular + NestJS + MySQL)

Aplicación full stack de catálogo, favoritos y pedidos construida siguiendo **El Plano de 5 pasos** antes de programar:

1. **Mockups** → [`docs/02-MOCKUPS.html`](./docs/02-MOCKUPS.html) *(wireframes simples de las 4 pantallas)*
2. **Frontend** → `./frontend` (**Angular 22**, standalone components, Signals, AuthGuard, interceptor JWT)
3. **Backend** → `./backend` (**NestJS 12**, TypeORM, ValidationPipe, JWT + RBAC, Swagger)
4. **Base de datos** → [`database/schema.sql`](./database/schema.sql) (**MySQL / MariaDB**, 5 tablas relacionales)
5. **Lógica de negocio** → CRUD protegido por rol (`admin` / `cliente`), favoritos por usuario y pedidos con transacciones SQL atómicas

---

## Características implementadas

* **Autenticación y roles (JWT + RBAC):**
  * Contraseñas cifradas con `bcryptjs` (`password_hash` con `select: false` para no filtrarse nunca).
  * Protección contra enumeración de correos por tiempo y manejo de duplicados (`409`).
  * `JwtAuthGuard` + `RolesGuard` (`@Roles('admin')`).
  * Revalidación automática de sesión en Angular (`GET /auth/me`) y cierre automático en `401`.
* **Catálogo (`/productos`):**
  * 9 productos de ejemplo con **imágenes de estudio**, banner hero oscuro, **filtros** (`Todos`, `Disponibles`, `★ Favoritos`), **orden** por precio y búsqueda instantánea.
  * **Vista rápida** al hacer clic en un producto (foto grande, stock, selector de cantidad y subtotal).
  * Crear, editar (`PATCH`) y eliminar productos **solo para rol `admin`**, con **subida de imagen desde PC** (`POST /productos/upload`, máx. 5 MB, servida en `/uploads/`) o mediante **URL / ruta**, vista previa en vivo y confirmación en línea.
* **Carrito multi-producto (panel lateral):**
  * Permite agregar varios productos, ajustar cantidades según stock real, ver progreso hacia envío gratis y confirmar **un solo pedido** contra `POST /pedidos`.
* **Notificaciones flotantes (Toasts):**
  * Avisos automáticos tipo toast que desaparecen solos tras unos segundos.
* **Favoritos (`/favoritos`):**
  * Protegido con JWT y aislado por usuario, con miniaturas reales y acción directa para añadir al carrito.
* **Pedidos (`/pedidos`):**
  * Transacción SQL en NestJS: toma el precio real desde MySQL, descuenta stock de forma atómica, muestra miniaturas en el detalle y restaura stock al cancelar pedidos pendientes.
* **Animaciones y diseño contrastado:**
  * Barra superior y banners oscuros sobre fondo pizarra suave, tarjetas con elevación, entrada escalonada, modal animado y respeto por `prefers-reduced-motion`.
* **Asistente de compras y gestión (JWT + acciones confirmables):**
  * Widget flotante integrado en Angular que responde usando datos reales de catálogo, favoritos y pedidos del usuario autenticado (y resumen agregado de stock/pedidos para `admin`), vía `Angular → NestJS → Webhook privado n8n → Google Gemini API`.
  * Nunca modifica el carrito, favoritos ni productos de forma automática: propone acciones validadas por el backend que el usuario confirma con un clic (para `admin`, prellena el modal de nuevo producto sin guardar automáticamente).
  * Workflows importables y guía local (`D:\n8n-data`) en [`automation/README.md`](./automation/README.md).
* **Documentación interactiva (Swagger):**
  * Disponible en `http://localhost:3000/api` cuando el backend está corriendo. Permite inspeccionar y probar cada endpoint (incluido `Authorize` con JWT Bearer).

---

## Estructura del repositorio

```text
angular-nestjs-mysql/
├── docs/
│   ├── 01-EL-PLANO.md      # Arquitectura, tablas, endpoints y comparativa de Auth
│   └── 02-MOCKUPS.html     # Bocetos visuales de las 4 pantallas
├── database/
│   └── schema.sql          # Tablas MySQL + productos de prueba
├── backend/                # API REST con NestJS 12 + TypeORM + Swagger
├── frontend/               # SPA con Angular 22 + Signals + diseño minimalista
├── automation/             # Workflows importables de n8n y guía local (D:\n8n-data)
├── scripts/
│   └── dev.mjs             # Lanzador multiplataforma (API + WEB en una terminal)
├── package.json            # Scripts raíz: npm run dev / npm run build
└── .gitignore
```

---

## Puesta en marcha local

### 1. Base de datos (MySQL / MariaDB)
1. Inicia **MySQL** (por ejemplo desde **XAMPP Control Panel**).
2. Importa [`database/schema.sql`](./database/schema.sql) en `http://localhost/phpmyadmin` (crea la BD `tienda_lab` con sus 5 tablas y 9 productos de ejemplo).
   * *Si ya habías importado la versión anterior de 3 productos, ejecuta [`database/seed-extra.sql`](./database/seed-extra.sql) para añadir los 6 nuevos sin duplicar.*

### 2. Variables de entorno del backend
Copia [`backend/.env.example`](./backend/.env.example) a `backend/.env` y reemplaza `JWT_SECRET` por una clave aleatoria de al menos 32 caracteres:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

### 3. Instalar dependencias (primera vez)
```bash
npm --prefix backend install
npm --prefix frontend install
```

### 4. Ejecutar todo en una sola terminal
Funciona en Windows, macOS y Linux:

```bash
npm run dev
```

* **Frontend (Angular):** `http://localhost:4200`
* **Backend (NestJS):** `http://localhost:3000`
* **Swagger (API Docs):** `http://localhost:3000/api`

---

## Cómo probar el rol `admin`

Todas las cuentas creadas desde `/auth` nacen por seguridad con rol **`cliente`**. Para otorgar permisos de **`admin`** a tu cuenta local, ejecuta en phpMyAdmin (pestaña **SQL** de `tienda_lab`):

```sql
UPDATE usuarios
SET rol = 'admin'
WHERE email = 'tu-correo@ejemplo.com';
```

Luego recarga `http://localhost:4200` (o vuelve a iniciar sesión): aparecerá el badge **`ADMIN`** en la barra superior junto con **`+ Nuevo producto`**, **`Editar`** y **`Eliminar`**.

---

## Próximas mejoras (Roadmap)
* [ ] Verificación de correo electrónico.
* [ ] Inicio de sesión con Google (OAuth 2.0) sobre la misma tabla `usuarios`.
* [ ] Almacenamiento en la nube para imágenes subidas (ej. S3 / Cloudinary) al desplegar.
* [ ] Despliegue en nube (frontend estático + API + MySQL administrado).
