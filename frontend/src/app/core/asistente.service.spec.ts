import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { AsistenteService } from './asistente.service';

describe('AsistenteService', () => {
  let service: AsistenteService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AsistenteService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('consulta disponibilidad y devuelve false si falla el endpoint', async () => {
    const promiseOk = firstValueFrom(service.consultarEstado());
    const reqOk = httpMock.expectOne(`${environment.apiUrl}/asistente/estado`);
    expect(reqOk.request.method).toBe('GET');
    reqOk.flush({ disponible: true });
    expect(await promiseOk).toBe(true);

    const promiseErr = firstValueFrom(service.consultarEstado());
    const reqErr = httpMock.expectOne(`${environment.apiUrl}/asistente/estado`);
    reqErr.flush('error', { status: 503, statusText: 'Service Unavailable' });
    expect(await promiseErr).toBe(false);
  });

  it('envía mensaje recortado e historial acotado a los últimos 8 elementos', async () => {
    const historial = Array.from({ length: 12 }, (_, i) => ({
      rol: (i % 2 === 0 ? 'usuario' : 'asistente') as 'usuario' | 'asistente',
      texto: `  Mensaje ${i}  `,
    }));

    const promise = firstValueFrom(
      service.enviarMensaje('  ¿Qué me recomiendas?  ', historial),
    );

    const req = httpMock.expectOne(`${environment.apiUrl}/asistente/mensaje`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body.mensaje).toBe('¿Qué me recomiendas?');
    expect(req.request.body.historial).toHaveLength(8);
    expect(req.request.body.historial[0]).toEqual({
      rol: 'usuario',
      texto: 'Mensaje 4',
    });

    req.flush({
      reply: 'Te sugiero revisar el teclado mecánico.',
      actions: [],
      suggestions: ['Ver catálogo'],
    });

    const res = await promise;
    expect(res.reply).toBe('Te sugiero revisar el teclado mecánico.');
  });

  it('gestiona borradorProducto de un solo consumo', () => {
    const borrador = {
      nombre: 'Soporte Dual',
      descripcion: 'Brazo articulado',
      precio: 149.9,
      stock: 10,
    };

    service.proponerBorradorProducto(borrador);
    expect(service.consumirBorradorProducto()).toEqual(borrador);
    expect(service.consumirBorradorProducto()).toBeNull();
  });

  it('traduce errores HTTP y timeout a mensajes naturales sin términos internos', () => {
    const err429 = new HttpErrorResponse({ status: 429 });
    const err504 = new HttpErrorResponse({ status: 504 });
    const err0 = new HttpErrorResponse({ status: 0 });
    const timeoutErr = Object.assign(new Error('timeout'), {
      name: 'TimeoutError',
    });

    for (const err of [err429, err504, err0, timeoutErr]) {
      const msg = service.obtenerMensajeError(err).toLowerCase();
      expect(msg.length).toBeGreaterThan(10);
      expect(msg).not.toContain('n8n');
      expect(msg).not.toContain('gemini');
      expect(msg).not.toContain('webhook');
    }
  });
});
