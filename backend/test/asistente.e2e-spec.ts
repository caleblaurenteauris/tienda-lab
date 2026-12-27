import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AsistenteController } from '../src/asistente/asistente.controller.js';
import { AsistenteService } from '../src/asistente/asistente.service.js';
import { JwtAuthGuard } from '../src/auth/jwt-auth.guard.js';
import { Favorito } from '../src/favoritos/favorito.entity.js';
import { Pedido } from '../src/pedidos/pedido.entity.js';
import { Producto } from '../src/productos/producto.entity.js';
import type { Usuario } from '../src/usuarios/usuario.entity.js';
import { UsuariosService } from '../src/usuarios/usuarios.service.js';

const mockUser: Usuario = {
  id: 5,
  nombre: 'Lucía',
  email: 'lucia@ejemplo.com',
  passwordHash: 'hash',
  rol: 'cliente',
  creadoEn: new Date('2026-01-01T00:00:00Z'),
};

describe('AsistenteController (e2e)', () => {
  let app: INestApplication<App>;
  let validToken: string;

  beforeEach(async () => {
    const jwtService = new JwtService({
      secret: 'test-secret-with-more-than-thirty-two-chars-1234',
    });
    validToken = await jwtService.signAsync({
      sub: mockUser.id,
      email: mockUser.email,
    });

    const moduleRef = await Test.createTestingModule({
      controllers: [AsistenteController],
      providers: [
        AsistenteService,
        JwtAuthGuard,
        { provide: JwtService, useValue: jwtService },
        {
          provide: UsuariosService,
          useValue: {
            findById: vi.fn().mockResolvedValue(mockUser),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: vi.fn((key: string) => {
              if (key === 'N8N_WEBHOOK_URL') {
                return 'http://127.0.0.1:5678/webhook/tienda-lab-asistente';
              }
              return undefined;
            }),
          },
        },
        {
          provide: getRepositoryToken(Producto),
          useValue: {
            find: vi.fn().mockResolvedValue([
              {
                id: 1,
                nombre: 'Teclado Mecánico',
                descripcion: 'Compacto',
                precio: '180.00',
                stock: 5,
              },
            ]),
          },
        },
        {
          provide: getRepositoryToken(Favorito),
          useValue: { find: vi.fn().mockResolvedValue([]) },
        },
        {
          provide: getRepositoryToken(Pedido),
          useValue: { find: vi.fn().mockResolvedValue([]) },
        },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await app.close();
  });

  it('rechaza peticiones sin JWT con 401', () => {
    return request(app.getHttpServer())
      .post('/asistente/mensaje')
      .send({ mensaje: 'Hola' })
      .expect(401);
  });

  it('rechaza campos no permitidos o historial null con 400', async () => {
    await request(app.getHttpServer())
      .post('/asistente/mensaje')
      .set('Authorization', `Bearer ${validToken}`)
      .send({ mensaje: 'Hola', rol: 'admin' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/asistente/mensaje')
      .set('Authorization', `Bearer ${validToken}`)
      .send({ mensaje: 'Hola', historial: null })
      .expect(400);

    await request(app.getHttpServer())
      .post('/asistente/mensaje')
      .set('Authorization', `Bearer ${validToken}`)
      .send({ mensaje: '   ' })
      .expect(400);
  });

  it('responde 200 con respuesta validada y sin precios falsificados', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          reply: 'Te recomiendo este teclado.',
          actions: [
            {
              tipo: 'agregar_carrito',
              productoId: 1,
              cantidad: 2,
              precio: '0.01',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const res = await request(app.getHttpServer())
      .post('/asistente/mensaje')
      .set('Authorization', `Bearer ${validToken}`)
      .send({ mensaje: '¿Qué teclado me recomiendas?' })
      .expect(200);

    expect(res.body).toEqual({
      reply: 'Te recomiendo este teclado.',
      actions: [
        {
          tipo: 'agregar_carrito',
          productoId: 1,
          nombre: 'Teclado Mecánico',
          cantidad: 2,
          precio: '180.00',
        },
      ],
      suggestions: [
        '¿Qué me recomiendas para mi escritorio?',
        '¿Cuáles son mis favoritos con stock?',
        'Resume mis pedidos recientes',
      ],
    });
  });

  it('expone GET /asistente/estado protegido con JWT', async () => {
    await request(app.getHttpServer()).get('/asistente/estado').expect(401);

    const res = await request(app.getHttpServer())
      .get('/asistente/estado')
      .set('Authorization', `Bearer ${validToken}`)
      .expect(200);

    expect(res.body).toEqual({ disponible: true });
  });
});
