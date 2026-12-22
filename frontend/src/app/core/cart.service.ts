import { Injectable, computed, signal } from '@angular/core';
import { Producto } from '../features/productos/producto.model';

export interface CartItem {
  producto: Producto;
  cantidad: number;
}

const CART_KEY = 'tienda_lab_cart';

@Injectable({
  providedIn: 'root',
})
export class CartService {
  readonly items = signal<CartItem[]>(this.leerGuardado());
  readonly abierto = signal(false);

  readonly totalItems = computed(() =>
    this.items().reduce((acc, item) => acc + item.cantidad, 0),
  );

  readonly subtotal = computed(() =>
    this.items().reduce(
      (acc, item) => acc + Number(item.producto.precio) * item.cantidad,
      0,
    ),
  );

  readonly envioGratisUmbral = 300;
  readonly faltaEnvioGratis = computed(() =>
    Math.max(0, this.envioGratisUmbral - this.subtotal()),
  );
  readonly progresoEnvio = computed(() =>
    Math.min(100, (this.subtotal() / this.envioGratisUmbral) * 100),
  );

  abrir(): void {
    this.abierto.set(true);
  }

  cerrar(): void {
    this.abierto.set(false);
  }

  agregar(producto: Producto, cantidad = 1): boolean {
    if (producto.stock < 1) return false;
    const actual = this.items();
    const existente = actual.find((i) => i.producto.id === producto.id);
    const nuevaCantidad = (existente?.cantidad ?? 0) + cantidad;

    if (nuevaCantidad > producto.stock) {
      return false;
    }

    const updated = existente
      ? actual.map((i) =>
          i.producto.id === producto.id
            ? { ...i, producto, cantidad: nuevaCantidad }
            : i,
        )
      : [...actual, { producto, cantidad }];

    this.guardar(updated);
    return true;
  }

  cambiarCantidad(productoId: number, delta: number): void {
    const updated = this.items()
      .map((item) => {
        if (item.producto.id !== productoId) return item;
        const next = Math.min(item.producto.stock, item.cantidad + delta);
        return next > 0 ? { ...item, cantidad: next } : null;
      })
      .filter((item): item is CartItem => item !== null);
    this.guardar(updated);
  }

  sincronizarProducto(producto: Producto): void {
    const updated = this.items()
      .map((item) => {
        if (item.producto.id !== producto.id) return item;
        if (producto.stock < 1) return null;
        return {
          producto,
          cantidad: Math.min(item.cantidad, producto.stock),
        };
      })
      .filter((item): item is CartItem => item !== null);
    this.guardar(updated);
  }

  quitarProducto(productoId: number): void {
    this.guardar(this.items().filter((i) => i.producto.id !== productoId));
  }

  vaciar(): void {
    this.guardar([]);
  }

  private guardar(lista: CartItem[]): void {
    this.items.set(lista);
    localStorage.setItem(CART_KEY, JSON.stringify(lista));
  }

  private leerGuardado(): CartItem[] {
    const raw = localStorage.getItem(CART_KEY);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
}
