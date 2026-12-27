import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, timeout } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  AsistenteHistorialItem,
  BorradorProducto,
  ChatAsistenteResponse,
  EstadoAsistenteResponse,
} from './asistente.model';

const REQUEST_TIMEOUT_MS = 25_000;
const MAX_HISTORIAL = 8;

@Injectable({
  providedIn: 'root',
})
export class AsistenteService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/asistente`;

  readonly abierto = signal(false);
  readonly borradorProducto = signal<BorradorProducto | null>(null);

  abrir(): void {
    this.abierto.set(true);
  }

  cerrar(): void {
    this.abierto.set(false);
  }

  toggle(): void {
    this.abierto.update((actual) => !actual);
  }

  proponerBorradorProducto(borrador: BorradorProducto): void {
    this.borradorProducto.set(borrador);
  }

  consumirBorradorProducto(): BorradorProducto | null {
    const actual = this.borradorProducto();
    if (!actual) return null;
    this.borradorProducto.set(null);
    return actual;
  }

  consultarEstado(): Observable<boolean> {
    return this.http.get<EstadoAsistenteResponse>(`${this.baseUrl}/estado`).pipe(
      timeout(8_000),
      map((res) => Boolean(res.disponible)),
      catchError(() => of(false)),
    );
  }

  enviarMensaje(
    mensaje: string,
    historial: AsistenteHistorialItem[],
  ): Observable<ChatAsistenteResponse> {
    const historialAcotado = historial
      .slice(-MAX_HISTORIAL)
      .map((item) => ({
        rol: item.rol,
        texto: item.texto.trim().slice(0, 1000),
      }))
      .filter((item) => item.texto.length > 0);

    return this.http
      .post<ChatAsistenteResponse>(`${this.baseUrl}/mensaje`, {
        mensaje: mensaje.trim().slice(0, 800),
        historial: historialAcotado,
      })
      .pipe(timeout(REQUEST_TIMEOUT_MS));
  }

  obtenerMensajeError(err: unknown): string {
    if (err instanceof Error && err.name === 'TimeoutError') {
      return 'La respuesta está tardando más de lo normal. Inténtalo de nuevo en un momento.';
    }

    if (err instanceof HttpErrorResponse) {
      if (err.status === 0) {
        return 'No pudimos conectar con el servicio. Verifica tu conexión e inténtalo otra vez.';
      }
      if (err.status === 401) {
        return 'Tu sesión ha expirado. Vuelve a iniciar sesión para continuar.';
      }
      if (err.status === 429) {
        return 'Enviaste demasiados mensajes seguidos. Espera unos segundos antes de escribir.';
      }
      if (err.status === 504) {
        return 'La respuesta tardó demasiado. Inténtalo nuevamente.';
      }
      const msg = err.error?.message;
      if (typeof msg === 'string' && msg.trim()) {
        return msg.trim();
      }
    }

    return 'No pudimos responder en este momento. Inténtalo nuevamente.';
  }
}
