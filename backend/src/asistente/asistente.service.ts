import {
  GatewayTimeoutException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { Favorito } from '../favoritos/favorito.entity.js';
import { Pedido } from '../pedidos/pedido.entity.js';
import { Producto } from '../productos/producto.entity.js';
import type { Usuario } from '../usuarios/usuario.entity.js';
import {
  normalizarTimeoutMs,
  parsearYValidarRespuesta,
  validarWebhookUrl,
} from './asistente-parser.js';
import type {
  ChatAsistenteResponse,
  EstadoAsistenteResponse,
  FavoritoSnapshot,
  PedidoSnapshot,
  ProductoSnapshot,
  ResumenTiendaSnapshot,
} from './asistente.types.js';
import { ChatAsistenteDto } from './dto/chat-asistente.dto.js';

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 15;
const RATE_LIMIT_MAX_USERS = 10_000;
const MAX_PRODUCTOS_CONTEXTO = 40;
const MAX_FAVORITOS_CONTEXTO = 20;
const MAX_PEDIDOS_CONTEXTO = 10;
const MAX_ITEMS_POR_PEDIDO = 10;
const MAX_RESPONSE_CHARS = 100_000;
const STOCK_BAJO_UMBRAL = 5;

const MSG_NO_DISPONIBLE =
  'El asistente no está disponible en este momento. Inténtalo nuevamente en unos minutos.';
const MSG_TIMEOUT =
  'La respuesta está tardando más de lo esperado. Por favor, intenta de nuevo.';
const MSG_RATE_LIMIT =
  'Enviaste demasiados mensajes seguidos. Espera un momento antes de continuar.';

@Injectable()
export class AsistenteService {
  private readonly logger = new Logger(AsistenteService.name);
  private readonly solicitudesPorUsuario = new Map<number, number[]>();

  constructor(
    private readonly configService: ConfigService,
    @InjectRepository(Producto)
    private readonly productosRepo: Repository<Producto>,
    @InjectRepository(Favorito)
    private readonly favoritosRepo: Repository<Favorito>,
    @InjectRepository(Pedido)
    private readonly pedidosRepo: Repository<Pedido>,
  ) {}

  estaDisponible(): EstadoAsistenteResponse {
    return { disponible: this.obtenerWebhookUrl() !== null };
  }

  async responder(
    user: Usuario,
    dto: ChatAsistenteDto,
  ): Promise<ChatAsistenteResponse> {
    const webhookUrl = this.obtenerWebhookUrl();
    if (!webhookUrl) {
      throw new ServiceUnavailableException(MSG_NO_DISPONIBLE);
    }

    this.verificarLimiteSolicitudes(user.id);

    const [productos, favoritos, pedidos, resumenTienda] = await Promise.all([
      this.cargarProductos(),
      this.cargarFavoritos(user.id),
      this.cargarPedidos(user.id),
      user.rol === 'admin' ? this.cargarResumenAdmin() : Promise.resolve(undefined),
    ]);

    const payload: Record<string, unknown> = {
      event: 'chat',
      message: dto.mensaje,
      history: (dto.historial ?? []).slice(-8),
      usuario: {
        id: user.id,
        nombre: user.nombre,
        rol: user.rol,
      },
      catalogo: productos,
      favoritos,
      pedidos,
    };

    if (resumenTienda) {
      payload.resumenTienda = resumenTienda;
    }

    const rawResponse = await this.invocarServicioExterno(webhookUrl, payload);
    const parsed = parsearYValidarRespuesta(rawResponse, {
      rol: user.rol,
      productos,
      favoritoIds: favoritos.map((f) => f.productoId),
    });

    if (!parsed.reply) {
      this.logger.warn('El servicio de asistente devolvió una respuesta vacía');
      throw new ServiceUnavailableException(MSG_NO_DISPONIBLE);
    }

    return parsed;
  }

  private obtenerWebhookUrl(): string | null {
    const rawUrl = this.configService.get<string>('N8N_WEBHOOK_URL');
    const isProduction = this.configService.get<string>('NODE_ENV') === 'production';
    return validarWebhookUrl(rawUrl, { isProduction });
  }

  private verificarLimiteSolicitudes(usuarioId: number): void {
    const ahora = Date.now();
    const limite = ahora - RATE_LIMIT_WINDOW_MS;

    if (this.solicitudesPorUsuario.size > RATE_LIMIT_MAX_USERS) {
      for (const [key, marcas] of this.solicitudesPorUsuario.entries()) {
        const vigentes = marcas.filter((ts) => ts > limite);
        if (vigentes.length === 0) {
          this.solicitudesPorUsuario.delete(key);
        } else {
          this.solicitudesPorUsuario.set(key, vigentes);
        }
      }
    }

    const historial = (this.solicitudesPorUsuario.get(usuarioId) ?? []).filter(
      (ts) => ts > limite,
    );

    if (historial.length >= RATE_LIMIT_MAX_REQUESTS) {
      throw new HttpException(MSG_RATE_LIMIT, HttpStatus.TOO_MANY_REQUESTS);
    }

    historial.push(ahora);
    this.solicitudesPorUsuario.set(usuarioId, historial);
  }

  private async cargarProductos(): Promise<ProductoSnapshot[]> {
    const rows = await this.productosRepo.find({
      select: {
        id: true,
        nombre: true,
        descripcion: true,
        precio: true,
        stock: true,
      },
      order: { id: 'ASC' },
      take: MAX_PRODUCTOS_CONTEXTO,
    });

    return rows.map((p) => ({
      id: p.id,
      nombre: p.nombre,
      descripcion: p.descripcion ? p.descripcion.slice(0, 160) : null,
      precio: p.precio,
      stock: p.stock,
    }));
  }

  private async cargarFavoritos(usuarioId: number): Promise<FavoritoSnapshot[]> {
    const rows = await this.favoritosRepo.find({
      where: { usuarioId },
      relations: { producto: true },
      order: { creadoEn: 'DESC' },
      take: MAX_FAVORITOS_CONTEXTO,
    });

    return rows
      .filter((f) => Boolean(f.producto))
      .map((f) => ({
        productoId: f.productoId,
        nombre: f.producto.nombre,
        precio: f.producto.precio,
        stock: f.producto.stock,
      }));
  }

  private async cargarPedidos(usuarioId: number): Promise<PedidoSnapshot[]> {
    const rows = await this.pedidosRepo.find({
      where: { usuarioId },
      relations: { items: { producto: true } },
      order: { creadoEn: 'DESC' },
      take: MAX_PEDIDOS_CONTEXTO,
    });

    return rows.map((pedido) => ({
      id: pedido.id,
      estado: pedido.estado,
      total: pedido.total,
      creadoEn:
        pedido.creadoEn instanceof Date
          ? pedido.creadoEn.toISOString()
          : String(pedido.creadoEn),
      items: (pedido.items ?? []).slice(0, MAX_ITEMS_POR_PEDIDO).map((item) => ({
        productoId: item.productoId,
        nombre: item.producto?.nombre ?? `Producto #${item.productoId}`,
        cantidad: item.cantidad,
        precioUnitario: item.precioUnitario,
      })),
    }));
  }

  private async cargarResumenAdmin(): Promise<ResumenTiendaSnapshot> {
    const [rawEstados, rawInventario, stockBajoRows] = await Promise.all([
      this.pedidosRepo
        .createQueryBuilder('p')
        .select('p.estado', 'estado')
        .addSelect('COUNT(*)', 'cantidad')
        .addSelect('COALESCE(SUM(p.total), 0)', 'total')
        .groupBy('p.estado')
        .getRawMany<{ estado: string; cantidad: string; total: string }>(),
      this.productosRepo
        .createQueryBuilder('pr')
        .select('COUNT(*)', 'totalProductos')
        .addSelect(
          'COALESCE(SUM(CASE WHEN pr.stock = 0 THEN 1 ELSE 0 END), 0)',
          'sinStock',
        )
        .getRawOne<{ totalProductos: string; sinStock: string }>(),
      this.productosRepo
        .createQueryBuilder('pr')
        .select('pr.id', 'id')
        .addSelect('pr.nombre', 'nombre')
        .addSelect('pr.stock', 'stock')
        .where('pr.stock > 0 AND pr.stock <= :umbral', {
          umbral: STOCK_BAJO_UMBRAL,
        })
        .orderBy('pr.stock', 'ASC')
        .addOrderBy('pr.id', 'ASC')
        .limit(15)
        .getRawMany<{ id: string | number; nombre: string; stock: string | number }>(),
    ]);

    return {
      totalProductos: Number(rawInventario?.totalProductos ?? 0) || 0,
      sinStock: Number(rawInventario?.sinStock ?? 0) || 0,
      stockBajo: stockBajoRows.map((row) => ({
        id: Number(row.id),
        nombre: row.nombre,
        stock: Number(row.stock),
      })),
      pedidosPorEstado: rawEstados.map((row) => ({
        estado: row.estado,
        cantidad: Number(row.cantidad) || 0,
        total: Number(row.total || 0).toFixed(2),
      })),
    };
  }

  private async invocarServicioExterno(
    webhookUrl: string,
    payload: Record<string, unknown>,
  ): Promise<unknown> {
    const timeoutMs = normalizarTimeoutMs(
      this.configService.get<string>('N8N_WEBHOOK_TIMEOUT_MS'),
    );
    const token = this.configService.get<string>('N8N_WEBHOOK_TOKEN')?.trim();

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
    if (token) {
      headers['X-Webhook-Token'] = token;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (!response.ok) {
        this.logger.warn(
          `El servicio externo del asistente respondió HTTP ${response.status}`,
        );
        throw new ServiceUnavailableException(MSG_NO_DISPONIBLE);
      }

      const rawText = await response.text();
      if (!rawText.trim() || rawText.length > MAX_RESPONSE_CHARS) {
        this.logger.warn(
          'El servicio externo del asistente devolvió una respuesta inválida o demasiado grande',
        );
        throw new ServiceUnavailableException(MSG_NO_DISPONIBLE);
      }

      try {
        return JSON.parse(rawText) as unknown;
      } catch {
        return rawText;
      }
    } catch (error) {
      if (
        error instanceof ServiceUnavailableException ||
        error instanceof GatewayTimeoutException
      ) {
        throw error;
      }
      if (error instanceof Error && error.name === 'AbortError') {
        this.logger.warn(`Tiempo de espera agotado (${timeoutMs} ms)`);
        throw new GatewayTimeoutException(MSG_TIMEOUT);
      }
      this.logger.warn('No se pudo conectar con el servicio del asistente');
      throw new ServiceUnavailableException(MSG_NO_DISPONIBLE);
    } finally {
      clearTimeout(timer);
    }
  }
}
