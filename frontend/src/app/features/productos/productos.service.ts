import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CreateProductoPayload, Producto } from './producto.model';

@Injectable({
  providedIn: 'root',
})
export class ProductosService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/productos`;

  listar(): Observable<Producto[]> {
    return this.http.get<Producto[]>(this.baseUrl);
  }

  obtener(id: number): Observable<Producto> {
    return this.http.get<Producto>(`${this.baseUrl}/${id}`);
  }

  subirImagen(file: File): Observable<{ imagenUrl: string }> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<{ imagenUrl: string }>(
      `${this.baseUrl}/upload`,
      formData,
    );
  }

  crear(payload: CreateProductoPayload): Observable<Producto> {
    return this.http.post<Producto>(this.baseUrl, payload);
  }

  actualizar(
    id: number,
    payload: Partial<CreateProductoPayload>,
  ): Observable<Producto> {
    return this.http.patch<Producto>(`${this.baseUrl}/${id}`, payload);
  }

  eliminar(id: number): Observable<{ eliminado: boolean; id: number }> {
    return this.http.delete<{ eliminado: boolean; id: number }>(
      `${this.baseUrl}/${id}`,
    );
  }
}
