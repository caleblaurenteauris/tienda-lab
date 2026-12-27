import { HTTP_CODE_METADATA } from '@nestjs/common/constants.js';
import { Test } from '@nestjs/testing';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { Usuario } from '../usuarios/usuario.entity.js';
import { AsistenteController } from './asistente.controller.js';
import { AsistenteService } from './asistente.service.js';

const mockUser: Usuario = {
  id: 3,
  nombre: 'Ana',
  email: 'ana@ejemplo.com',
  passwordHash: 'hash',
  rol: 'cliente',
  creadoEn: new Date('2026-01-01T00:00:00Z'),
};

describe('AsistenteController', () => {
  let controller: AsistenteController;
  let service: {
    estaDisponible: ReturnType<typeof vi.fn>;
    responder: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    service = {
      estaDisponible: vi.fn().mockReturnValue({ disponible: true }),
      responder: vi.fn().mockResolvedValue({
        reply: 'Hola Ana',
        actions: [],
        suggestions: [],
      }),
    };

    const moduleRef = await Test.createTestingModule({
      controllers: [AsistenteController],
      providers: [{ provide: AsistenteService, useValue: service }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = moduleRef.get(AsistenteController);
  });

  it('usa HTTP 200 en POST /asistente/mensaje', () => {
    const descriptor = Object.getOwnPropertyDescriptor(
      AsistenteController.prototype,
      'enviarMensaje',
    );
    const statusCode = Reflect.getMetadata(
      HTTP_CODE_METADATA,
      descriptor?.value as object,
    ) as number;
    expect(statusCode).toBe(200);
  });

  it('devuelve el estado de disponibilidad del asistente', () => {
    expect(controller.estado()).toEqual({ disponible: true });
    expect(service.estaDisponible).toHaveBeenCalledTimes(1);
  });

  it('delega enviarMensaje con el usuario autenticado y el DTO', async () => {
    const dto = { mensaje: '¿Qué tienes con stock?' };
    const result = await controller.enviarMensaje(mockUser, dto);

    expect(service.responder).toHaveBeenCalledWith(mockUser, dto);
    expect(result.reply).toBe('Hola Ana');
  });
});
