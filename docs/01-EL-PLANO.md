# El Plano — 5 pasos antes de programar

Basado en el esquema: **Mockups → Frontend (Angular) → Backend (NestJS) → Base de datos (MySQL) → Lógica del backend (CRUD + Auth con token)**.

Este proyecto usa un dominio clásico y fácil de entender: **Mini Catálogo de Productos con Favoritos y Pedidos simples** *(sin pasarela de pagos real, para no complicar el aprendizaje con facturación externa).*

---

## 1. Mockups (pantallas y botones = "promesas" del backend)

Abre [`02-MOCKUPS.html`](./02-MOCKUPS.html) en tu navegador para ver el boceto visual de cada pantalla:

| # | Pantalla | Elementos / Botones | Tabla(s) involucrada(s) |
|---|---|---|---|
| 1 | **Login / Registro** | Campos email, contraseña; botón `Entrar`, enlace `Crear cuenta` | `usuarios` |
| 2 | **Productos** | Buscador, lista de tarjetas, botón `★ Favorito`, botón `Pedir`, y `(Admin)` crear/editar/borrar producto | `productos`, `favoritos`, `pedidos` |
| 3 | **Favoritos** | Lista de productos guardados por el usuario, botón `Quitar ★`, botón `Pedir` | `favoritos`, `productos` |
| 4 | **Mis Pedidos** | Historial de pedidos del usuario, botón `Cancelar pedido` (si está pendiente), `Ver detalle` | `pedidos`, `pedido_items`, `productos` |

> **Regla de oro:** si mañana decides agregar una pantalla o botón nuevo (por ejemplo *Reseñas* o *Categorías*), primero lo dibujamos aquí, luego definimos la tabla y el endpoint, y al final se programa.

---

## 2. Frontend — Angular

* Ubicación: `D:\Proyectos\angular-nestjs-mysql\frontend`
* Rol: **solo interfaz de usuario**. Nunca se conecta directo a MySQL; siempre pide datos al backend mediante HTTP (`HttpClient`).
* Organización sugerida (espejo del backend):
  * `src/app/core/` → servicios globales (ej. `auth.service.ts`, interceptor del token JWT, guards de rutas).
  * `src/app/features/` → pantallas por módulo (`auth`, `productos`, `favoritos`, `pedidos`).

---

## 3. Backend — NestJS

* Ubicación: `D:\Proyectos\angular-nestjs-mysql\backend`
* Rol: **servidor API REST** escrito en TypeScript. Recibe peticiones de Angular, valida datos, verifica el token, habla con MySQL y devuelve JSON.
* Por qué encaja con Angular: ambos usan **módulos, servicios y decoradores en TypeScript**.
  * **Controller** (`@Controller`) → recibe la ruta HTTP (`GET`, `POST`, `PATCH`, `DELETE`).
  * **Service** (`@Injectable`) → contiene la lógica de negocio y consultas a MySQL.
  * **Module** (`@Module`) → agrupa controller + service de cada tema (`AuthModule`, `ProductosModule`, etc.).

---

## 4. Base de datos — MySQL

Script listo en [`../database/schema.sql`](../database/schema.sql).

Las tablas nacen directamente de los mockups:
1. `usuarios` (`id`, `nombre`, `email`, `password_hash`, `rol`, `creado_en`)
2. `productos` (`id`, `nombre`, `descripcion`, `precio`, `stock`, `imagen_url`, `creado_en`)
3. `favoritos` (`id`, `usuario_id`, `producto_id`, `creado_en`) — único por `(usuario_id, producto_id)`
4. `pedidos` (`id`, `usuario_id`, `total`, `estado`, `creado_en`)
5. `pedido_items` (`id`, `pedido_id`, `producto_id`, `cantidad`, `precio_unitario`)

*(No hay tabla de `pagos` ni `facturas` porque a propósito no pusimos un botón real de "Pagar con tarjeta".)*

---

## 5. Lógica del backend (CRUD + Autenticación)

### Endpoints previstos
| Módulo | Método | Ruta | ¿Requiere token? | Qué hace |
|---|---|---|---|---|
| Auth | `POST` | `/auth/register` | No | Crea usuario (contraseña cifrada con `bcrypt`) |
| Auth | `POST` | `/auth/login` | No | Verifica credenciales y devuelve token **JWT** |
| Auth | `GET` | `/auth/me` | Sí | Devuelve datos del usuario logueado |
| Productos | `GET` | `/productos` | No | Lista productos (Leer) |
| Productos | `GET` | `/productos/:id` | No | Detalle de un producto (Leer) |
| Productos | `POST` | `/productos/upload` | Sí (admin) | Sube imagen (máx. 5 MB) a `/uploads/` |
| Productos | `POST` | `/productos` | Sí (admin) | Crea producto (Crear) |
| Productos | `PATCH` | `/productos/:id` | Sí (admin) | Edita producto (Actualizar) |
| Productos | `DELETE` | `/productos/:id` | Sí (admin) | Elimina producto (Borrar) |
| Favoritos | `GET` | `/favoritos` | Sí | Lista favoritos del usuario |
| Favoritos | `POST` | `/favoritos/:productoId` | Sí | Marca/agrega favorito |
| Favoritos | `DELETE` | `/favoritos/:productoId` | Sí | Quita favorito |
| Pedidos | `GET` | `/pedidos` | Sí | Lista mis pedidos |
| Pedidos | `POST` | `/pedidos` | Sí | Crea un pedido |
| Pedidos | `DELETE` | `/pedidos/:id` | Sí | Cancela/elimina pedido pendiente |

### ¿Autenticación propia (JWT) o tipo Firebase / Google?

| Opción | Cómo funciona | Cuándo conviene |
|---|---|---|
| **Email + contraseña + JWT en NestJS** *(recomendado para empezar)* | Tú guardas el usuario en MySQL (contraseña hasheada con `bcrypt`), validas en `/auth/login` y NestJS firma un token JWT que Angular envía en cada petición (`Authorization: Bearer <token>`). | **La mejor para aprender de verdad** cómo funciona la autenticación por dentro sin depender de servicios externos. |
| **Google Login (OAuth 2.0) en NestJS** | Después del JWT base, agregas un botón "Continuar con Google" (`passport-google-oauth20` o verificando el ID token de Google) que busca/crea al usuario en tu misma tabla `usuarios` de MySQL y también te devuelve **tu** JWT. | Ideal como **segundo paso** cuando ya entiendas el login con JWT. |
| **Firebase Auth** | Firebase gestiona usuarios y tokens en sus servidores; tu backend solo verifica el token de Firebase. | Cómodo para prototipos rápidos, pero **te oculta** la parte de aprender usuarios, contraseñas y sesiones en SQL. |

**Recomendación:** empezamos con **JWT propio en NestJS + MySQL**, y cuando funcione, si te interesa, le sumamos **"Iniciar sesión con Google"** encima.
