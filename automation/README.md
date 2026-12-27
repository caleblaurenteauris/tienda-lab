# Automatización Local — Asistente de Tienda Lab (n8n + Google Gemini)

Esta carpeta contiene workflows **importables** de n8n listos para conectar el asistente de **Tienda Lab** usando esta arquitectura segura:

```text
Angular (JWT) → NestJS (/asistente/mensaje + MySQL) → Webhook privado n8n → Google Gemini API
```

> **Seguridad:** No guardes ninguna API key (`AIza...`), token de webhook ni credenciales dentro del frontend, de estos JSON ni en GitHub. La clave de Google Gemini vive **únicamente** en las credenciales cifradas de tu instancia local de n8n (`D:\n8n-data`), y la URL/token del webhook solo en `backend/.env`.

---

## Workflows incluidos

| Archivo | Propósito | Endpoint (Production URL) |
| --- | --- | --- |
| [`tienda-lab-asistente.workflow.json`](./tienda-lab-asistente.workflow.json) | Asistente conversacional de compras (cliente) y gestión (admin), con validación de token, `ping` sin consumo de tokens y salida JSON normalizada. | `POST /webhook/tienda-lab-asistente` |
| [`tienda-lab-stock-alertas.workflow.json`](./tienda-lab-stock-alertas.workflow.json) | Flujo complementario de alertas de inventario (sin stock / stock bajo) con resumen ejecutivo opcional. | `POST /webhook/tienda-lab-stock-alertas` |

---

## 1. Requisitos previos en Windows

- **Node.js `20.19` a `24.x`** (compatible con n8n sin Docker).
- Una API key de **Google Gemini** creada en Google AI Studio.
- Carpeta de datos dedicada fuera del repositorio y fuera de `C:`: **`D:\n8n-data`**.

---

## 2. Iniciar n8n guardando sus datos en `D:\n8n-data`

### PowerShell
```powershell
New-Item -ItemType Directory -Force -Path "D:\n8n-data" | Out-Null
$env:N8N_USER_FOLDER = "D:\n8n-data"
# Opcional recomendado: protege el webhook con el mismo token que pondrás en backend/.env
# $env:N8N_WEBHOOK_TOKEN = "reemplaza-por-un-token-aleatorio-largo"
# $env:N8N_BLOCK_ENV_ACCESS_IN_NODE = "false"
npx --yes n8n
```

### CMD (Símbolo del sistema)
```cmd
mkdir D:\n8n-data 2>nul
set N8N_USER_FOLDER=D:\n8n-data
rem Opcional recomendado:
rem set N8N_WEBHOOK_TOKEN=reemplaza-por-un-token-aleatorio-largo
rem set N8N_BLOCK_ENV_ACCESS_IN_NODE=false
npx --yes n8n
```

Abre `http://localhost:5678` y crea tu cuenta local de n8n (todo se guarda en `D:\n8n-data`).

---

## 3. Importar los workflows y conectar Google Gemini

1. En n8n, haz clic en **Workflows → Import from File**.
2. Importa [`tienda-lab-asistente.workflow.json`](./tienda-lab-asistente.workflow.json) (y opcionalmente [`tienda-lab-stock-alertas.workflow.json`](./tienda-lab-stock-alertas.workflow.json)).
3. Abre el nodo **Modelo Gemini** (`models/gemini-3.5-flash-lite`) y selecciona o crea tu credencial **Google Gemini (PaLM) API** con tu clave personal.
   - Si tu cuenta usa un modelo distinto, puedes cambiar `modelName` directamente en ese nodo (por ejemplo, si Google actualiza el modelo recomendado).
4. Guarda el workflow y activa el interruptor **Active** / pulsa **Publish** (arriba a la derecha en n8n 2.x).
5. Abre el nodo **Webhook Backend** y copia la **Production URL**:
   ```text
   http://localhost:5678/webhook/tienda-lab-asistente
   ```
   *(Usa siempre `/webhook/...` con el workflow en **Active**, no `/webhook-test/...`.)*

---

## 4. Configurar `backend/.env`

Añade estas variables en tu `backend/.env` local (ignorado por Git):

```env
N8N_WEBHOOK_URL=http://localhost:5678/webhook/tienda-lab-asistente
N8N_WEBHOOK_TOKEN=reemplaza-por-un-token-aleatorio-largo
N8N_WEBHOOK_TIMEOUT_MS=20000
```

> Si no defines `N8N_WEBHOOK_TOKEN` ni en n8n ni en `backend/.env`, el webhook local aceptará peticiones sin header; para activarlo en n8n 2.x, recuerda definir también `N8N_BLOCK_ENV_ACCESS_IN_NODE=false` en la misma terminal donde arranques n8n para que el nodo **Code** pueda leer `$env.N8N_WEBHOOK_TOKEN`. Genera un token largo con:
> ```bash
> node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
> ```

Reinicia el backend (`npm run dev`). El botón del asistente en Angular consultará `GET /asistente/estado` y se habilitará automáticamente al detectar una URL válida.

---

## 5. Verificar sin gastar cuota (`event: "ping"`)

En PowerShell, con el workflow **Active**:

```powershell
$headers = @{ "Content-Type" = "application/json" }
# Si configuraste N8N_WEBHOOK_TOKEN, descomenta la siguiente línea:
# $headers["X-Webhook-Token"] = "reemplaza-por-un-token-aleatorio-largo"

Invoke-RestMethod -Method Post `
  -Uri "http://localhost:5678/webhook/tienda-lab-asistente" `
  -Headers $headers `
  -Body '{"event":"ping"}'
```

Respuesta esperada:

```json
{ "ok": true, "service": "tienda-lab-asistente" }
```

Si recibes `401 Unauthorized`, revisa que `N8N_WEBHOOK_TOKEN` coincida exactamente entre la terminal donde corre n8n y `backend/.env`.

### Probar también el workflow de alertas de stock

```powershell
Invoke-RestMethod -Method Post `
  -Uri "http://localhost:5678/webhook/tienda-lab-stock-alertas" `
  -Headers $headers `
  -Body '{"event":"ping"}'
```

---

## 6. Notas de seguridad y producción

- **Acciones confirmables:** el modelo nunca escribe en MySQL ni modifica carrito, favoritos o productos por su cuenta. NestJS valida cada acción sugerida (`productoId`, stock real, precio real de MySQL, rutas permitidas y rol `admin` para borradores de producto) y Angular pide confirmación explícita con un clic.
- **Datos acotados:** el backend solo envía al webhook un resumen mínimo del catálogo, favoritos y pedidos del usuario autenticado — nunca `password_hash`, `email` ni pedidos de otros usuarios.
- **Producción:** usa siempre `HTTPS` para `N8N_WEBHOOK_URL` (el backend rechaza `http://` hacia hosts remotos cuando `NODE_ENV=production`) y define `N8N_WEBHOOK_TOKEN` obligatorio.
- **Respaldo de `D:\n8n-data`:** nunca subas esa carpeta a GitHub porque contiene la base SQLite interna y la clave de cifrado de tus credenciales.
