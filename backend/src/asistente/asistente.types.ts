import type { UsuarioRol } from '../usuarios/usuario.entity.js';

export interface ProductoSnapshot {
  id: number;
  nombre: string;
  descripcion: string | null;
  precio: string;
  stock: number;
}

export interface FavoritoSnapshot {
  productoId: number;
  nombre: string;
  precio: string;
  stock: number;
}

export interface PedidoItemSnapshot {
  productoId: number;
  nombre: string;
  cantidad: number;
  precioUnitario: string;
}

export interface PedidoSnapshot {
  id: number;
  estado: 'pendiente' | 'completado' | 'cancelado';
  total: string;
  creadoEn: string;
  items: PedidoItemSnapshot[];
}

export interface ResumenTiendaSnapshot {
  totalProductos: number;
  sinStock: number;
  stockBajo: Array<{ id: number; nombre: string; stock: number }>;
  pedidosPorEstado: Array<{ estado: string; cantidad: number; total: string }>;
}

export interface ValidacionContexto {
  rol: UsuarioRol;
  productos: ProductoSnapshot[];
  favoritoIds: number[];
}

export type AsistenteRutaPermitida = '/productos' | '/favoritos' | '/pedidos';

export type AsistenteAccion =
  | {
      tipo: 'agregar_carrito';
      productoId: number;
      nombre: string;
      cantidad: number;
      precio: string;
    }
  | {
      tipo: 'agregar_favorito';
      productoId: number;
      nombre: string;
    }
  | {
      tipo: 'quitar_favorito';
      productoId: number;
      nombre: string;
    }
  | {
      tipo: 'ir_a_ruta';
      ruta: AsistenteRutaPermitida;
      etiqueta: string;
    }
  | {
      tipo: 'abrir_carrito';
      etiqueta: string;
    }
  | {
      tipo: 'crear_producto_borrador';
      nombre: string;
      descripcion: string | null;
      precio: number;
      stock: number;
    };

export interface ChatAsistenteResponse {
  reply: string;
  actions: AsistenteAccion[];
  suggestions: string[];
}

export interface EstadoAsistenteResponse {
  disponible: boolean;
}
