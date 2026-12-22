import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Producto } from '../productos/producto.model';

export interface PedidoItem {
  id: number;
  pedidoId: number;
  productoId: number;
  cantidad: number;
  precioUnitario: string;
  producto: Producto;
}

export interface Pedido {
  id: number;
  usuarioId: number;
  total: string;
  estado: 'pendiente' | 'completado' | 'cancelado';
  creadoEn: string;
  items: PedidoItem[];
}

export interface CreatePedidoItem {
  productoId: number;
  cantidad: number;
}

@Injectable({
  providedIn: 'root',
})
export class PedidosService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/pedidos`;

  listar(): Observable<Pedido[]> {
    return this.http.get<Pedido[]>(this.baseUrl);
  }

  crear(items: CreatePedidoItem[]): Observable<Pedido> {
    return this.http.post<Pedido>(this.baseUrl, { items });
  }

  eliminar(id: number): Observable<{ eliminado: boolean; id: number }> {
    return this.http.delete<{ eliminado: boolean; id: number }>(
      `${this.baseUrl}/${id}`,
    );
  }
}
