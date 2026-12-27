import { DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AsistenteService } from '../../core/asistente.service';
import { AuthService } from '../../core/auth.service';
import { CartService } from '../../core/cart.service';
import { ToastService } from '../../core/toast.service';
import { FavoritosService } from '../favoritos/favoritos.service';
import { CreateProductoPayload, Producto } from './producto.model';
import { ProductosService } from './productos.service';

type FiltroProductos = 'todos' | 'stock' | 'favoritos';
type OrdenProductos = 'recientes' | 'precio-asc' | 'precio-desc';

@Component({
  selector: 'app-productos-page',
  imports: [FormsModule, DecimalPipe],
  templateUrl: './productos-page.component.html',
  styleUrl: './productos-page.component.css',
})
export class ProductosPageComponent implements OnInit {
  private readonly productosService = inject(ProductosService);
  private readonly favoritosService = inject(FavoritosService);
  private readonly cart = inject(CartService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly asistente = inject(AsistenteService);
  protected readonly auth = inject(AuthService);

  constructor() {
    effect(() => {
      const borrador = this.asistente.borradorProducto();
      if (!borrador || !this.auth.isAdmin()) return;
      const consumido = this.asistente.consumirBorradorProducto();
      if (!consumido) return;
      this.editandoId.set(null);
      this.nombre = consumido.nombre;
      this.descripcion = consumido.descripcion ?? '';
      this.precio = consumido.precio;
      this.stock = consumido.stock;
      this.imagenUrl = '';
      this.modalAbierto.set(true);
    });
  }

  protected readonly productos = signal<Producto[]>([]);
  protected readonly favoritoIds = signal<Set<number>>(new Set());
  protected readonly cargando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly busqueda = signal('');
  protected readonly filtro = signal<FiltroProductos>('todos');
  protected readonly orden = signal<OrdenProductos>('recientes');

  // Vista rápida (detalle de producto)
  protected readonly detalleProducto = signal<Producto | null>(null);
  protected readonly detalleCantidad = signal(1);

  // Modal de administración (crear / editar)
  protected readonly modalAbierto = signal(false);
  protected readonly editandoId = signal<number | null>(null);
  protected readonly confirmandoEliminarId = signal<number | null>(null);
  protected readonly guardando = signal(false);
  protected readonly subiendoImagen = signal(false);

  protected nombre = '';
  protected descripcion = '';
  protected precio = 0;
  protected stock = 1;
  protected imagenUrl = '';

  protected readonly totalStock = computed(() =>
    this.productos().reduce((acc, p) => acc + p.stock, 0),
  );

  protected readonly totalFavoritos = computed(() => this.favoritoIds().size);

  protected readonly productosFiltrados = computed(() => {
    const q = this.busqueda().trim().toLowerCase();
    const f = this.filtro();
    const o = this.orden();
    const favs = this.favoritoIds();

    let lista = this.productos().filter((p) => {
      if (f === 'stock' && p.stock < 1) return false;
      if (f === 'favoritos' && !favs.has(p.id)) return false;
      if (!q) return true;
      return (
        p.nombre.toLowerCase().includes(q) ||
        (p.descripcion ?? '').toLowerCase().includes(q)
      );
    });

    if (o === 'precio-asc') {
      lista = [...lista].sort((a, b) => Number(a.precio) - Number(b.precio));
    } else if (o === 'precio-desc') {
      lista = [...lista].sort((a, b) => Number(b.precio) - Number(a.precio));
    } else {
      lista = [...lista].sort((a, b) => a.id - b.id);
    }

    return lista;
  });

  ngOnInit(): void {
    this.cargarProductos();
    if (this.auth.isAuthenticated()) {
      this.cargarFavoritos();
    }
  }

  cargarProductos(): void {
    this.cargando.set(true);
    this.error.set(null);

    this.productosService.listar().subscribe({
      next: (lista) => {
        this.productos.set(lista);
        lista.forEach((p) => this.cart.sincronizarProducto(p));
        this.cargando.set(false);
      },
      error: () => {
        this.error.set(
          'No se pudo cargar el catálogo en este momento. Verifica que el servicio esté activo.',
        );
        this.cargando.set(false);
      },
    });
  }

  cargarFavoritos(): void {
    this.favoritosService.listar().subscribe({
      next: (lista) => {
        this.favoritoIds.set(new Set(lista.map((f) => f.productoId)));
      },
      error: () => {
        this.favoritoIds.set(new Set());
      },
    });
  }

  esFavorito(productoId: number): boolean {
    return this.favoritoIds().has(productoId);
  }

  toggleFavorito(producto: Producto): void {
    if (!this.auth.isAuthenticated()) {
      this.toast.info('Inicia sesión para guardar favoritos.');
      void this.router.navigate(['/auth']);
      return;
    }

    const yaEs = this.esFavorito(producto.id);
    const onSuccess = () => {
      this.favoritoIds.update((actual) => {
        const copia = new Set(actual);
        if (yaEs) {
          copia.delete(producto.id);
        } else {
          copia.add(producto.id);
        }
        return copia;
      });
      this.toast.success(
        yaEs
          ? `"${producto.nombre}" quitado de favoritos`
          : `"${producto.nombre}" añadido a favoritos`,
      );
    };

    const onError = () => {
      this.toast.error('No se pudo actualizar favoritos.');
    };

    if (yaEs) {
      this.favoritosService
        .quitar(producto.id)
        .subscribe({ next: onSuccess, error: onError });
    } else {
      this.favoritosService
        .agregar(producto.id)
        .subscribe({ next: onSuccess, error: onError });
    }
  }

  agregarAlCarrito(producto: Producto, cantidad = 1, abrirCarrito = false): void {
    const ok = this.cart.agregar(producto, cantidad);
    if (!ok) {
      this.toast.error(`Stock máximo alcanzado para "${producto.nombre}".`);
      return;
    }
    this.toast.success(
      `${cantidad}× ${producto.nombre} agregado al carrito`,
    );
    if (abrirCarrito) {
      this.cart.abrir();
    }
  }

  abrirDetalle(producto: Producto): void {
    this.detalleProducto.set(producto);
    this.detalleCantidad.set(1);
  }

  cerrarDetalle(): void {
    this.detalleProducto.set(null);
  }

  cambiarDetalleCantidad(delta: number): void {
    const prod = this.detalleProducto();
    if (!prod) return;
    const next = this.detalleCantidad() + delta;
    if (next >= 1 && next <= prod.stock) {
      this.detalleCantidad.set(next);
    }
  }

  agregarDesdeDetalle(): void {
    const prod = this.detalleProducto();
    if (!prod) return;
    const ok = this.cart.agregar(prod, this.detalleCantidad());
    if (!ok) {
      this.toast.error(`No hay suficiente stock disponible para "${prod.nombre}".`);
      return;
    }
    this.toast.success(
      `${this.detalleCantidad()}× ${prod.nombre} agregado al carrito`,
    );
    this.cerrarDetalle();
    this.cart.abrir();
  }

  abrirCatalogo(): void {
    document
      .getElementById('catalogo-grid')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  abrirCrear(): void {
    this.editandoId.set(null);
    this.nombre = '';
    this.descripcion = '';
    this.precio = 0;
    this.stock = 1;
    this.imagenUrl = '';
    this.modalAbierto.set(true);
  }

  abrirEditar(producto: Producto): void {
    this.editandoId.set(producto.id);
    this.nombre = producto.nombre;
    this.descripcion = producto.descripcion ?? '';
    this.precio = Number(producto.precio);
    this.stock = producto.stock;
    this.imagenUrl = producto.imagenUrl ?? '';
    this.modalAbierto.set(true);
  }

  cerrarModal(): void {
    this.modalAbierto.set(false);
    this.editandoId.set(null);
  }

  onSeleccionarArchivo(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.subiendoImagen.set(true);
    this.productosService.subirImagen(file).subscribe({
      next: (res) => {
        this.imagenUrl = res.imagenUrl;
        this.subiendoImagen.set(false);
        this.toast.success('Imagen subida correctamente');
      },
      error: (err: HttpErrorResponse) => {
        this.subiendoImagen.set(false);
        const msg = err.error?.message;
        this.toast.error(
          typeof msg === 'string'
            ? msg
            : 'No se pudo subir la imagen (máx. 5 MB).',
        );
      },
    });
    input.value = '';
  }

  quitarImagen(): void {
    this.imagenUrl = '';
  }

  guardarProducto(): void {
    const nombreLimpio = this.nombre.trim();
    if (!nombreLimpio || this.precio < 0 || this.stock < 0) {
      this.toast.error('Completa un nombre válido, precio >= 0 y stock >= 0.');
      return;
    }

    const payload: CreateProductoPayload = {
      nombre: nombreLimpio,
      descripcion: this.descripcion.trim() || null,
      precio: Number(this.precio),
      stock: Math.floor(Number(this.stock)),
      imagenUrl: this.imagenUrl.trim() || null,
    };

    this.guardando.set(true);

    const id = this.editandoId();
    if (id !== null) {
      this.productosService.actualizar(id, payload).subscribe({
        next: (actualizado) => {
          this.productos.update((lista) =>
            lista.map((item) => (item.id === id ? actualizado : item)),
          );
          this.cart.sincronizarProducto(actualizado);
          this.guardando.set(false);
          this.cerrarModal();
          this.toast.success(`"${actualizado.nombre}" actualizado`);
        },
        error: (err: HttpErrorResponse) => {
          this.guardando.set(false);
          this.toast.error(
            err.status === 403
              ? 'Se requiere rol admin para editar productos.'
              : 'No se pudo actualizar el producto.',
          );
        },
      });
      return;
    }

    this.productosService.crear(payload).subscribe({
      next: (creado) => {
        this.productos.update((lista) => [...lista, creado]);
        this.guardando.set(false);
        this.cerrarModal();
        this.toast.success(`"${creado.nombre}" añadido al catálogo`);
      },
      error: (err: HttpErrorResponse) => {
        this.guardando.set(false);
        this.toast.error(
          err.status === 403
            ? 'Se requiere rol admin para crear productos.'
            : 'No se pudo crear el producto.',
        );
      },
    });
  }

  pedirConfirmacionEliminar(id: number | null): void {
    this.confirmandoEliminarId.set(id);
  }

  eliminarProducto(producto: Producto): void {
    this.productosService.eliminar(producto.id).subscribe({
      next: () => {
        this.productos.update((lista) =>
          lista.filter((item) => item.id !== producto.id),
        );
        this.favoritoIds.update((actual) => {
          const copia = new Set(actual);
          copia.delete(producto.id);
          return copia;
        });
        this.cart.quitarProducto(producto.id);
        this.confirmandoEliminarId.set(null);
        this.toast.success(`"${producto.nombre}" eliminado del catálogo`);
      },
      error: (err: HttpErrorResponse) => {
        this.confirmandoEliminarId.set(null);
        this.toast.error(
          err.status === 403
            ? 'Se requiere rol admin para eliminar productos.'
            : 'No se pudo eliminar (puede estar incluido en un pedido).',
        );
      },
    });
  }
}
