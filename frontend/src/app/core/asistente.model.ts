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

export interface BorradorProducto {
  nombre: string;
  descripcion: string | null;
  precio: number;
  stock: number;
}

export interface AsistenteHistorialItem {
  rol: 'usuario' | 'asistente';
  texto: string;
}

export interface ChatAsistenteResponse {
  reply: string;
  actions: AsistenteAccion[];
  suggestions: string[];
}

export interface EstadoAsistenteResponse {
  disponible: boolean;
}

export interface MensajeChat {
  id: number;
  rol: 'usuario' | 'asistente';
  texto: string;
  acciones: AsistenteAccion[];
  accionesAplicadas: number[];
  sugerencias: string[];
  error?: boolean;
}
