import {
  GatewayTimeoutException,
  HttpException,
  HttpStatus,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Favorito } from '../favoritos/favorito.entity.js';
import { Pedido } from '../pedidos/pedido.entity.js';
import { Producto } from '../productos/producto.entity.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { AsistenteService } from './asistente.service.js';

function createMockUsuario(overrides: Partial<Usuario> = {}): Usuario {
  return Object.assign(new Usuario(), {
    id: 7,
    nombre: 'Caleb',
    email: 'caleb@ejemplo.com',
    passwordHash: 'secret-hash',
    rol: 'cliente',
    creadoEn: new Date('2026-01-01T00:00:00Z'),
    ...overrides,
  });
}

const mockCliente: Usuario = createMockUsuario();
const mockAdmin: Usuario = createMockUsuario({ id: 1, rol: 'admin' });

const sampleProducto: Producto = {
  id: 1,
  nombre: 'Teclado Mecánico',
  descripcion: 'Switches táctiles',
  precio: '180.00',
  stock: 8,
  imagenUrl: '/images/teclado-mecanico.jpg',
  creadoEn: new Date('2026-01-01T00:00:00Z'),
};

function createRepos() {
  const pedidosQb = {
    select: vi.fn().mockReturnThis(),
    addSelect: vi.fn().mockReturnThis(),
    groupBy: vi.fn().mockReturnThis(),
    getRawMany: vi.fn().mockResolvedValue([
      { estado: 'pendiente', cantidad: '2', total: '360.00' },
      { estado: 'completado', cantidad: '1', total: '749.00' },
    ]),
  };

  const productosResumenQb = {
    select: vi.fn().mockReturnThis(),
    addSelect: vi.fn().mockReturnThis(),
    getRawOne: vi.fn().mockResolvedValue({
      totalProductos: '45',
      sinStock: '3',
    }),
    where: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    addOrderBy: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    getRawMany: vi
      .fn()
      .mockResolvedValue([{ id: 9, nombre: 'Mouse Pro', stock: 2 }]),
  };

  return {
    productosRepo: {
      find: vi.fn().mockResolvedValue([sampleProducto]),
      createQueryBuilder: vi.fn().mockReturnValue(productosResumenQb),
    },
    favoritosRepo: {
      find: vi.fn().mockResolvedValue([
        {
          id: 10,
          usuarioId: 7,
          productoId: 1,
          creadoEn: new Date('2026-01-02T00:00:00Z'),
          producto: sampleProducto,
        },
      ]),
    },
    pedidosRepo: {
      find: vi.fn().mockResolvedValue([
        {
          id: 55,
          usuarioId: 7,
          total: '180.00',
          estado: 'pendiente',
          creadoEn: new Date('2026-01-03T00:00:00Z'),
          items: [
            {
              id: 100,
              pedidoId: 55,
              productoId: 1,
              cantidad: 1,
              precioUnitario: '180.00',
              producto: sampleProducto,
            },
          ],
        },
      ]),
      createQueryBuilder: vi.fn().mockReturnValue(pedidosQb),
    },
    pedidosQb,
    productosResumenQb,
  };
}

async function buildService(env: Record<string, string | undefined>) {
  const repos = createRepos();
  const configService = {
    get: vi.fn((key: string, defaultValue?: string) => {
      return env[key] ?? defaultValue;
    }),
  };

  const moduleRef = await Test.createTestingModule({
    providers: [
      AsistenteService,
      { provide: ConfigService, useValue: configService },
      { provide: getRepositoryToken(Producto), useValue: repos.productosRepo },
      { provide: getRepositoryToken(Favorito), useValue: repos.favoritosRepo },
      { provide: getRepositoryToken(Pedido), useValue: repos.pedidosRepo },
    ],
  }).compile();

  return {
    service: moduleRef.get(AsistenteService),
    repos,
  };
}

describe('AsistenteService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('reporta disponible: false si no hay URL válida configurada', async () => {
    const { service } = await buildService({});
    expect(service.estaDisponible()).toEqual({ disponible: false });
  });

  it('lanza 503 con mensaje natural si el servicio no está configurado', async () => {
    const { service } = await buildService({});

    await expect(
      service.responder(mockCliente, { mensaje: 'Hola' }),
    ).rejects.toThrow(ServiceUnavailableException);

    try {
      await service.responder(mockCliente, { mensaje: 'Hola' });
    } catch (err) {
      const msg = (err as Error).message.toLowerCase();
      expect(msg).not.toContain('n8n');
      expect(msg).not.toContain('gemini');
      expect(msg).not.toContain('webhook');
    }
  });

  it('envía token privado y contexto real acotado sin datos sensibles (cliente)', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          reply: 'Te sugiero añadir el teclado mecánico.',
          actions: [{ tipo: 'agregar_carrito', productoId: 1, cantidad: 2 }],
          suggestions: ['Ver mis pedidos'],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const { service, repos } = await buildService({
      N8N_WEBHOOK_URL: 'http://127.0.0.1:5678/webhook/tienda-lab-asistente',
      N8N_WEBHOOK_TOKEN: 'mi-token-secreto',
    });

    const result = await service.responder(mockCliente, {
      mensaje: 'Recomiéndame un teclado',
      historial: [{ rol: 'usuario', texto: 'Hola' }],
    });

    expect(result.reply).toBe('Te sugiero añadir el teclado mecánico.');
    expect(result.actions).toEqual([
      {
        tipo: 'agregar_carrito',
        productoId: 1,
        nombre: 'Teclado Mecánico',
        cantidad: 2,
        precio: '180.00',
      },
    ]);
    expect(repos.pedidosRepo.createQueryBuilder).not.toHaveBeenCalled();

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe('http://127.0.0.1:5678/webhook/tienda-lab-asistente');
    const headers = (init?.headers ?? {}) as Record<string, string>;
    expect(headers['X-Webhook-Token']).toBe('mi-token-secreto');

    const bodyRaw = typeof init?.body === 'string' ? init.body : '';
    const sentBody = JSON.parse(bodyRaw) as Record<string, unknown>;
    const rawSent = JSON.stringify(sentBody);
    expect(rawSent).not.toContain('secret-hash');
    expect(rawSent).not.toContain('caleb@ejemplo.com');
    expect(sentBody.resumenTienda).toBeUndefined();
    expect(sentBody.usuario).toEqual({ id: 7, nombre: 'Caleb', rol: 'cliente' });
  });

  it('incluye resumenTienda agregado únicamente para admin', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          reply: 'Tienes 2 pedidos pendientes.',
          actions: [],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const { service, repos } = await buildService({
      N8N_WEBHOOK_URL: 'http://localhost:5678/webhook/tienda-lab-asistente',
    });

    await service.responder(mockAdmin, { mensaje: 'Dame un resumen' });

    expect(repos.pedidosRepo.createQueryBuilder).toHaveBeenCalledTimes(1);
    expect(repos.productosRepo.createQueryBuilder).toHaveBeenCalledTimes(2);
    const rawBody = fetchSpy.mock.calls[0]?.[1]?.body;
    const sentBody = JSON.parse(
      typeof rawBody === 'string' ? rawBody : '',
    ) as Record<string, unknown>;
    expect(sentBody.resumenTienda).toEqual({
      totalProductos: 45,
      sinStock: 3,
      stockBajo: [{ id: 9, nombre: 'Mouse Pro', stock: 2 }],
      pedidosPorEstado: [
        { estado: 'pendiente', cantidad: 2, total: '360.00' },
        { estado: 'completado', cantidad: 1, total: '749.00' },
      ],
    });
  });

  it('convierte timeout (AbortError) en 504 GatewayTimeoutException sin filtrar detalles', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      Object.assign(new Error('aborted'), { name: 'AbortError' }),
    );

    const { service } = await buildService({
      N8N_WEBHOOK_URL: 'http://localhost:5678/webhook/tienda-lab-asistente',
      N8N_WEBHOOK_TIMEOUT_MS: '2000',
    });

    await expect(
      service.responder(mockCliente, { mensaje: 'Hola' }),
    ).rejects.toThrow(GatewayTimeoutException);
  });

  it('convierte error HTTP del servicio externo en 503 sin filtrar el cuerpo interno', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('internal n8n gemini trace', { status: 500 }),
    );

    const { service } = await buildService({
      N8N_WEBHOOK_URL: 'http://localhost:5678/webhook/tienda-lab-asistente',
    });

    try {
      await service.responder(mockCliente, { mensaje: 'Hola' });
      expect.fail('Debió lanzar excepción');
    } catch (err) {
      expect(err).toBeInstanceOf(ServiceUnavailableException);
      expect((err as Error).message.toLowerCase()).not.toContain('n8n');
      expect((err as Error).message.toLowerCase()).not.toContain('gemini');
    }
  });

  it('aplica límite de solicitudes por usuario y responde 429', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      return new Response(JSON.stringify({ reply: 'ok', actions: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const { service } = await buildService({
      N8N_WEBHOOK_URL: 'http://localhost:5678/webhook/tienda-lab-asistente',
    });

    for (let i = 0; i < 15; i += 1) {
      await service.responder(mockCliente, { mensaje: `msg ${i}` });
    }

    try {
      await service.responder(mockCliente, { mensaje: 'msg extra' });
      expect.fail('Debió lanzar 429');
    } catch (err) {
      expect(err).toBeInstanceOf(HttpException);
      expect((err as HttpException).getStatus()).toBe(
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  });
});
