import type { UsuarioRol } from '../usuarios/usuario.entity.js';
import type {
  AsistenteAccion,
  AsistenteRutaPermitida,
  ChatAsistenteResponse,
  ProductoSnapshot,
  ValidacionContexto,
} from './asistente.types.js';

const DEFAULT_TIMEOUT_MS = 20_000;
const MIN_TIMEOUT_MS = 2_000;
const MAX_TIMEOUT_MS = 60_000;
const MAX_REPLY_CHARS = 2_500;
const MAX_ACTIONS = 5;
const MAX_SUGGESTIONS = 4;
const MAX_SUGGESTION_CHARS = 70;
const MAX_CART_QTY_PER_ACTION = 20;

const RUTAS_PERMITIDAS = new Map<AsistenteRutaPermitida, string>([
  ['/productos', 'Ir al catálogo'],
  ['/favoritos', 'Ir a favoritos'],
  ['/pedidos', 'Ver mis pedidos'],
]);

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

export function validarWebhookUrl(
  rawUrl: string | undefined,
  options: { isProduction: boolean },
): string | null {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }
  if (parsed.username || parsed.password) {
    return null;
  }
  if (
    options.isProduction &&
    parsed.protocol !== 'https:' &&
    !LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase())
  ) {
    return null;
  }

  return parsed.toString();
}

export function normalizarTimeoutMs(raw: string | undefined): number {
  if (!raw) return DEFAULT_TIMEOUT_MS;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return DEFAULT_TIMEOUT_MS;
  return Math.min(MAX_TIMEOUT_MS, Math.max(MIN_TIMEOUT_MS, Math.round(parsed)));
}

export function sugerenciasPorDefecto(rol: UsuarioRol): string[] {
  if (rol === 'admin') {
    return [
      '¿Qué productos tienen stock bajo?',
      'Resume el estado de los pedidos',
      'Sugiere un nuevo producto',
    ];
  }
  return [
    '¿Qué me recomiendas para mi escritorio?',
    '¿Cuáles son mis favoritos con stock?',
    'Resume mis pedidos recientes',
  ];
}

export function limpiarBloquesMarkdown(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1].trim() : trimmed;
}

function limpiarTextoPlano(value: string, maxLength: number): string {
  // Eliminamos caracteres de control no imprimibles conservando saltos de línea y tabulaciones
  let limpio = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (
      code === 9 ||
      code === 10 ||
      code === 13 ||
      (code >= 32 && code !== 127)
    ) {
      limpio += value[i];
    }
  }
  return limpio.trim().slice(0, maxLength);
}

function esObjeto(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function extraerEstructuraCruda(rawPayload: unknown): {
  reply: string;
  actions: unknown[];
  suggestions: unknown[];
} {
  if (typeof rawPayload === 'string') {
    return intentarParsearTextoOJson(rawPayload);
  }

  if (!esObjeto(rawPayload)) {
    return { reply: '', actions: [], suggestions: [] };
  }

  // Respuesta directa con contrato { reply, actions?, suggestions? }
  if (typeof rawPayload.reply === 'string') {
    return {
      reply: limpiarTextoPlano(rawPayload.reply, MAX_REPLY_CHARS),
      actions: Array.isArray(rawPayload.actions) ? rawPayload.actions : [],
      suggestions: Array.isArray(rawPayload.suggestions)
        ? rawPayload.suggestions
        : [],
    };
  }

  // Contenedores habituales de LangChain / n8n AI Agent
  const textoAnidado =
    typeof rawPayload.output === 'string'
      ? rawPayload.output
      : typeof rawPayload.text === 'string'
        ? rawPayload.text
        : null;

  if (textoAnidado !== null) {
    return intentarParsearTextoOJson(textoAnidado);
  }

  if (esObjeto(rawPayload.json)) {
    return extraerEstructuraCruda(rawPayload.json);
  }

  return { reply: '', actions: [], suggestions: [] };
}

function intentarParsearTextoOJson(raw: string): {
  reply: string;
  actions: unknown[];
  suggestions: unknown[];
} {
  const limpio = limpiarBloquesMarkdown(raw);
  if (!limpio) {
    return { reply: '', actions: [], suggestions: [] };
  }

  try {
    const parsed: unknown = JSON.parse(limpio);
    if (esObjeto(parsed) && typeof parsed.reply === 'string') {
      return {
        reply: limpiarTextoPlano(parsed.reply, MAX_REPLY_CHARS),
        actions: Array.isArray(parsed.actions) ? parsed.actions : [],
        suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions : [],
      };
    }
  } catch {
    // Fallback intencional a texto plano seguro si el modelo no respetó JSON estricto
  }

  return {
    reply: limpiarTextoPlano(limpio, MAX_REPLY_CHARS),
    actions: [],
    suggestions: [],
  };
}

function sanitizarAccion(
  raw: unknown,
  productosMap: Map<number, ProductoSnapshot>,
  favoritoIds: Set<number>,
  rol: UsuarioRol,
): AsistenteAccion | null {
  if (!esObjeto(raw) || typeof raw.tipo !== 'string') return null;

  switch (raw.tipo) {
    case 'agregar_carrito': {
      const productoId = Number(raw.productoId);
      if (!Number.isInteger(productoId) || productoId < 1) return null;
      const producto = productosMap.get(productoId);
      if (!producto || producto.stock < 1) return null;

      const rawCantidad = Number(raw.cantidad ?? 1);
      const cantidadBase = Number.isFinite(rawCantidad)
        ? Math.floor(rawCantidad)
        : 1;
      const maxPermitido = Math.min(producto.stock, MAX_CART_QTY_PER_ACTION);
      const cantidad = Math.min(maxPermitido, Math.max(1, cantidadBase));

      return {
        tipo: 'agregar_carrito',
        productoId: producto.id,
        nombre: producto.nombre,
        cantidad,
        precio: producto.precio,
      };
    }

    case 'agregar_favorito': {
      const productoId = Number(raw.productoId);
      if (!Number.isInteger(productoId) || productoId < 1) return null;
      if (favoritoIds.has(productoId)) return null;
      const producto = productosMap.get(productoId);
      if (!producto) return null;

      return {
        tipo: 'agregar_favorito',
        productoId: producto.id,
        nombre: producto.nombre,
      };
    }

    case 'quitar_favorito': {
      const productoId = Number(raw.productoId);
      if (!Number.isInteger(productoId) || productoId < 1) return null;
      if (!favoritoIds.has(productoId)) return null;
      const producto = productosMap.get(productoId);
      if (!producto) return null;

      return {
        tipo: 'quitar_favorito',
        productoId: producto.id,
        nombre: producto.nombre,
      };
    }

    case 'ir_a_ruta': {
      if (typeof raw.ruta !== 'string') return null;
      const ruta = raw.ruta as AsistenteRutaPermitida;
      const etiquetaPorDefecto = RUTAS_PERMITIDAS.get(ruta);
      if (!etiquetaPorDefecto) return null;
      const etiqueta =
        typeof raw.etiqueta === 'string' && limpiarTextoPlano(raw.etiqueta, 60)
          ? limpiarTextoPlano(raw.etiqueta, 60)
          : etiquetaPorDefecto;

      return {
        tipo: 'ir_a_ruta',
        ruta,
        etiqueta,
      };
    }

    case 'abrir_carrito': {
      const etiqueta =
        typeof raw.etiqueta === 'string' && limpiarTextoPlano(raw.etiqueta, 60)
          ? limpiarTextoPlano(raw.etiqueta, 60)
          : 'Abrir carrito';

      return {
        tipo: 'abrir_carrito',
        etiqueta,
      };
    }

    case 'crear_producto_borrador': {
      if (rol !== 'admin') return null;
      const nombre =
        typeof raw.nombre === 'string' ? limpiarTextoPlano(raw.nombre, 150) : '';
      if (!nombre) return null;

      const precioNum = Number(raw.precio);
      if (!Number.isFinite(precioNum) || precioNum < 0 || precioNum > 999_999.99) {
        return null;
      }

      const stockNum = Number(raw.stock ?? 0);
      if (
        !Number.isFinite(stockNum) ||
        !Number.isInteger(stockNum) ||
        stockNum < 0 ||
        stockNum > 100_000
      ) {
        return null;
      }

      const descripcion =
        typeof raw.descripcion === 'string' &&
        limpiarTextoPlano(raw.descripcion, 500)
          ? limpiarTextoPlano(raw.descripcion, 500)
          : null;

      return {
        tipo: 'crear_producto_borrador',
        nombre,
        descripcion,
        precio: Math.round(precioNum * 100) / 100,
        stock: stockNum,
      };
    }

    default:
      return null;
  }
}

export function parsearYValidarRespuesta(
  rawPayload: unknown,
  contexto: ValidacionContexto,
): ChatAsistenteResponse {
  const crudo = extraerEstructuraCruda(rawPayload);
  const productosMap = new Map<number, ProductoSnapshot>(
    contexto.productos.map((p) => [p.id, p]),
  );
  const favoritoIds = new Set<number>(contexto.favoritoIds);

  const actions: AsistenteAccion[] = [];
  for (const candidate of crudo.actions) {
    if (actions.length >= MAX_ACTIONS) break;
    const valid = sanitizarAccion(
      candidate,
      productosMap,
      favoritoIds,
      contexto.rol,
    );
    if (valid) actions.push(valid);
  }

  const suggestions: string[] = [];
  for (const item of crudo.suggestions) {
    if (suggestions.length >= MAX_SUGGESTIONS) break;
    if (typeof item !== 'string') continue;
    const clean = limpiarTextoPlano(item, MAX_SUGGESTION_CHARS);
    if (clean && !suggestions.includes(clean)) {
      suggestions.push(clean);
    }
  }

  return {
    reply: crudo.reply,
    actions,
    suggestions:
      suggestions.length > 0 ? suggestions : sugerenciasPorDefecto(contexto.rol),
  };
}
