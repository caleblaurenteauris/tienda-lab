export interface Producto {
  id: number;
  nombre: string;
  descripcion: string | null;
  precio: string; // MySQL DECIMAL llega como string para no perder precisión
  stock: number;
  imagenUrl: string | null;
  creadoEn: string;
}

export interface CreateProductoPayload {
  nombre: string;
  descripcion?: string | null;
  precio: number;
  stock: number;
  imagenUrl?: string | null;
}
