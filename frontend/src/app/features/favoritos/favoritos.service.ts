import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Producto } from '../productos/producto.model';

export interface Favorito {
  id: number;
  usuarioId: number;
  productoId: number;
  creadoEn: string;
  producto: Producto;
}

@Injectable({
  providedIn: 'root',
})
export class FavoritosService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/favoritos`;

  listar(): Observable<Favorito[]> {
    return this.http.get<Favorito[]>(this.baseUrl);
  }

  agregar(productoId: number): Observable<Favorito> {
    return this.http.post<Favorito>(`${this.baseUrl}/${productoId}`, {});
  }

  quitar(
    productoId: number,
  ): Observable<{ eliminado: boolean; productoId: number }> {
    return this.http.delete<{ eliminado: boolean; productoId: number }>(
      `${this.baseUrl}/${productoId}`,
    );
  }
}
