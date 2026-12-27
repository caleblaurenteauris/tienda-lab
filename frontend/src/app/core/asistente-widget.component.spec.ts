import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../environments/environment';
import { AsistenteWidgetComponent } from './asistente-widget.component';
import { AuthService, type Usuario } from './auth.service';
import { CartService } from './cart.service';

function createAuthStub(initialUser: Usuario | null) {
  const usuario = signal<Usuario | null>(initialUser);
  return {
    usuario,
    isAuthenticated: () => usuario() !== null,
    isAdmin: () => usuario()?.rol === 'admin',
  };
}

describe('AsistenteWidgetComponent', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('muestra invitación a iniciar sesión sin consultar la API cuando no hay sesión', async () => {
    await TestBed.configureTestingModule({
      imports: [AsistenteWidgetComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: createAuthStub(null) },
      ],
    }).compileComponents();

    const httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AsistenteWidgetComponent);
    fixture.detectChanges();

    const fab = fixture.nativeElement.querySelector(
      '.assistant-fab',
    ) as HTMLButtonElement;
    fab.click();
    fixture.detectChanges();

    httpMock.expectNone(`${environment.apiUrl}/asistente/estado`);
    const text = (fixture.nativeElement.textContent ?? '').toLowerCase();
    expect(text).toContain('inicia sesión');
    expect(text).not.toContain('n8n');
    expect(text).not.toContain('gemini');
    expect(text).not.toContain('demo local');
    httpMock.verify();
  });

  it('renderiza respuestas como texto seguro y exige clic para aplicar acciones al carrito', async () => {
    const cliente: Usuario = {
      id: 7,
      nombre: 'Caleb Pérez',
      email: 'caleb@ejemplo.com',
      rol: 'cliente',
      creadoEn: '2026-01-01T00:00:00Z',
    };

    await TestBed.configureTestingModule({
      imports: [AsistenteWidgetComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: createAuthStub(cliente) },
      ],
    }).compileComponents();

    const httpMock = TestBed.inject(HttpTestingController);
    const cart = TestBed.inject(CartService);
    cart.vaciar();

    const fixture = TestBed.createComponent(AsistenteWidgetComponent);
    fixture.detectChanges();

    (
      fixture.nativeElement.querySelector('.assistant-fab') as HTMLButtonElement
    ).click();
    fixture.detectChanges();

    const statusReq = httpMock.expectOne(
      `${environment.apiUrl}/asistente/estado`,
    );
    statusReq.flush({ disponible: true });
    fixture.detectChanges();

    const suggestionBtn = fixture.nativeElement.querySelector(
      '.suggestion-btn',
    ) as HTMLButtonElement;
    suggestionBtn.click();
    fixture.detectChanges();

    const chatReq = httpMock.expectOne(
      `${environment.apiUrl}/asistente/mensaje`,
    );
    chatReq.flush({
      reply: '<img src=x onerror="window.__xss=1"> Te sugiero este teclado.',
      actions: [
        {
          tipo: 'agregar_carrito',
          productoId: 1,
          nombre: 'Teclado Mecánico',
          cantidad: 2,
          precio: '180.00',
        },
      ],
      suggestions: [],
    });
    fixture.detectChanges();

    // Sin ejecutar HTML inyectado
    expect(fixture.nativeElement.querySelector('img')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('<img src=x');

    // No se muta el carrito automáticamente antes de confirmar
    expect(cart.totalItems()).toBe(0);

    // Al confirmar explícitamente la acción sugerida, consulta stock real y agrega al carrito
    const actionBtn = fixture.nativeElement.querySelector(
      '.action-chip',
    ) as HTMLButtonElement;
    actionBtn.click();

    const productReq = httpMock.expectOne(`${environment.apiUrl}/productos/1`);
    productReq.flush({
      id: 1,
      nombre: 'Teclado Mecánico',
      descripcion: 'Compacto',
      precio: '180.00',
      stock: 5,
      imagenUrl: '/images/teclado-mecanico.jpg',
      creadoEn: '2026-01-01T00:00:00Z',
    });
    fixture.detectChanges();

    expect(cart.totalItems()).toBe(2);
    expect(actionBtn.textContent).toContain('Listo');
    const lowerText = (fixture.nativeElement.textContent ?? '').toLowerCase();
    expect(lowerText).not.toContain('n8n');
    expect(lowerText).not.toContain('gemini');
    expect(lowerText).not.toContain('demo local');
    httpMock.verify();
  });
});
