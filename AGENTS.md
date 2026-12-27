# AGENTS.md

Guía breve y siempre activa para **Tienda Lab**. Mantén este archivo corto (< 5 KB). No borres ni reemplaces [`backend/AGENTS.md`](./backend/AGENTS.md): consulta ese archivo y las skills oficiales en `backend/.agents/skills/` antes de modificar el backend.

## Stack y arquitectura

- **Frontend (`frontend/`):** Angular 22.3 (standalone components, Signals, control flow `@if`/`@for`/`@switch`, interceptor JWT, functional guards) + Vitest 5 (`@angular/build:unit-test`).
- **Backend (`backend/`):** NestJS 12 ESM (`"type": "module"`, `@nestjs/core` 12.x), TypeORM 1.1 (`synchronize: false`), `ValidationPipe` global, JWT (`@nestjs/jwt` + `bcryptjs`) con RBAC (`cliente` / `admin`), Swagger (`/api`), `oxlint` + Vitest 4 + Supertest.
- **Base de datos (`database/`):** MySQL 8+ / MariaDB 10.4+ (XAMPP), esquema `tienda_lab` con 5 tablas (`usuarios`, `productos`, `favoritos`, `pedidos`, `pedido_items`).
- **Automatización IA (`automation/`):** Workflows importables de n8n + Google Gemini API, consumidos exclusivamente desde el backend vía webhook privado (`Angular → NestJS (JWT + MySQL) → Webhook n8n → Gemini`).

## Estructura principal

```text
angular-nestjs-mysql/
├── frontend/src/app/
│   ├── core/          # AuthService, guard, interceptor, CartService, ToastService, Asistente
│   └── features/      # auth/, productos/, favoritos/, pedidos/
├── backend/src/
│   ├── auth/          # Register/Login/Me, JwtAuthGuard, RolesGuard, decoradores
│   ├── usuarios/      # Entidad y servicio de usuarios (password_hash select: false)
│   ├── productos/     # CRUD admin + subida de imágenes (/uploads/)
│   ├── favoritos/     # Favoritos aislados por usuario
│   ├── pedidos/       # Pedidos con transacciones SQL y descuento atómico de stock
│   └── asistente/     # Endpoint JWT, contexto MySQL acotado, validación y proxy a webhook IA
├── database/          # schema.sql y seed-extra.sql
├── automation/        # Workflows JSON importables y README.md de uso local (D:\n8n-data)
├── docs/              # 01-EL-PLANO.md y 02-MOCKUPS.html
└── scripts/dev.mjs    # Lanzador unificado de backend + frontend
```

## Comandos principales

- **Desarrollo (API + Web):** `npm run dev`
- **Build raíz (backend + frontend):** `npm run build`
- **Backend:**
  - Desarrollo: `npm --prefix backend run start:dev`
  - Lint: `npm --prefix backend run lint`
  - Pruebas unitarias: `npm --prefix backend test`
  - Pruebas e2e: `npm --prefix backend run test:e2e`
  - Build: `npm --prefix backend run build`
- **Frontend:**
  - Desarrollo: `npm --prefix frontend start`
  - Pruebas unitarias: `npm --prefix frontend test -- --watch=false`
  - Build: `npm --prefix frontend run build`

## Convenciones clave del repositorio

- **Backend ESM:** en `backend/` usa extensiones `.js` en imports relativos, `import.meta.dirname` (no `__dirname`), `vi.fn()` en tests y nunca `import type` para clases inyectadas por DI.
- **DTOs y validación:** `ValidationPipe` global con `whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`. Para campos opcionales que no deben aceptar `null`, usa `@ValidateIf((_, v) => v !== undefined)`.
- **Seguridad y secretos:** nunca commitear `.env`, API keys (`AIza...`), tokens de webhook, `D:\n8n-data` ni archivos de `backend/uploads/`. Las claves del LLM viven únicamente en n8n; la URL/token del webhook solo en `backend/.env`.
- **Base de datos:** mantener `synchronize: false`, consultas parametrizadas, `DECIMAL(10, 2)` para dinero y precios siempre desde MySQL (nunca desde el frontend ni del modelo IA).
- **UI del asistente:** mantener el chat, header y footer naturales y agnósticos a la implementación interna; no mencionar `n8n`, `Gemini`, `Demo local` ni rutas de archivos internos en la interfaz Angular. No usar `[innerHTML]` ni `bypassSecurityTrust*`.
- **Acciones confirmables:** el asistente nunca muta productos, favoritos ni pedidos de forma automática; solo propone acciones validadas que el usuario confirma en la interfaz.
- **Skills oficiales de NestJS:** respetar `backend/AGENTS.md` y `backend/.agents/skills/` (ignorados en Git).

## Skills activas del proyecto

Las skills de stack se configuran en `.agents/skills.json` apuntando a `~/skills-library/<categoria>` (`angular-modern`, `ui-design-figma`, `nestjs-api`, `ai-agent-n8n`, `mysql-mariadb-sql`), junto con las skills transversales (`spec-and-plan`, `tdd-and-verification`, `security-and-code-review`, `git-workflow`).
