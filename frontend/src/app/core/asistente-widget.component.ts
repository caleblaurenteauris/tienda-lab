import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { FavoritosService } from '../features/favoritos/favoritos.service';
import { ProductosService } from '../features/productos/productos.service';
import {
  AsistenteAccion,
  AsistenteHistorialItem,
  MensajeChat,
} from './asistente.model';
import { AsistenteService } from './asistente.service';
import { AuthService } from './auth.service';
import { CartService } from './cart.service';
import { ToastService } from './toast.service';

@Component({
  selector: 'app-asistente-widget',
  imports: [FormsModule, RouterLink],
  templateUrl: './asistente-widget.component.html',
  styleUrl: './asistente-widget.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AsistenteWidgetComponent {
  protected readonly asistente = inject(AsistenteService);
  protected readonly auth = inject(AuthService);
  private readonly cart = inject(CartService);
  private readonly productosService = inject(ProductosService);
  private readonly favoritosService = inject(FavoritosService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  private readonly scrollContainer =
    viewChild<ElementRef<HTMLDivElement>>('scrollContainer');

  private nextId = 1;
  private ultimoUsuarioId: number | null = null;

  protected readonly disponible = signal<boolean | null>(null);
  protected readonly verificandoEstado = signal(false);
  protected readonly enviando = signal(false);
  protected readonly accionEnCurso = signal<string | null>(null);
  protected readonly mensajes = signal<MensajeChat[]>([]);
  protected borradorMensaje = '';

  protected readonly ultimoIdAsistente = computed(() => {
    const lista = this.mensajes();
    for (let i = lista.length - 1; i >= 0; i -= 1) {
      if (lista[i].rol === 'asistente' && !lista[i].error) {
        return lista[i].id;
      }
    }
    return null;
  });

  constructor() {
    effect(() => {
      const user = this.auth.usuario();
      const userId = user?.id ?? null;
      if (userId !== this.ultimoUsuarioId) {
        this.ultimoUsuarioId = userId;
        this.disponible.set(null);
        this.mensajes.set([]);
        this.borradorMensaje = '';
        if (user && this.asistente.abierto()) {
          this.inicializarSiHaceFalta();
        }
      }
    });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.asistente.abierto()) {
      this.cerrarPanel();
    }
  }

  togglePanel(): void {
    if (this.asistente.abierto()) {
      this.cerrarPanel();
      return;
    }
    this.asistente.abrir();
    this.inicializarSiHaceFalta();
  }

  cerrarPanel(): void {
    this.asistente.cerrar();
  }

  reintentarEstado(): void {
    this.disponible.set(null);
    this.inicializarSiHaceFalta();
  }

  reiniciarConversacion(): void {
    this.mensajes.set([this.crearMensajeBienvenida()]);
    this.desplazarAlFinal();
  }

  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.enviar();
    }
  }

  enviarSugerencia(texto: string): void {
    if (this.enviando()) return;
    this.borradorMensaje = texto;
    this.enviar();
  }

  enviar(): void {
    const texto = this.borradorMensaje.trim();
    if (!texto || this.enviando() || !this.auth.isAuthenticated()) return;

    const historialPrevio: AsistenteHistorialItem[] = this.mensajes()
      .filter((m) => !m.error && m.id > 1)
      .slice(-8)
      .map((m) => ({ rol: m.rol, texto: m.texto }));

    const msgUsuario: MensajeChat = {
      id: this.nextId++,
      rol: 'usuario',
      texto,
      acciones: [],
      accionesAplicadas: [],
      sugerencias: [],
    };

    this.mensajes.update((lista) => [...lista, msgUsuario]);
    this.borradorMensaje = '';
    this.enviando.set(true);
    this.desplazarAlFinal();

    this.asistente.enviarMensaje(texto, historialPrevio).subscribe({
      next: (res) => {
        const msgBot: MensajeChat = {
          id: this.nextId++,
          rol: 'asistente',
          texto: res.reply,
          acciones: res.actions ?? [],
          accionesAplicadas: [],
          sugerencias: res.suggestions ?? [],
        };
        this.mensajes.update((lista) => [...lista, msgBot]);
        this.enviando.set(false);
        this.desplazarAlFinal();
      },
      error: (err: unknown) => {
        const msgError: MensajeChat = {
          id: this.nextId++,
          rol: 'asistente',
          texto: this.asistente.obtenerMensajeError(err),
          acciones: [],
          accionesAplicadas: [],
          sugerencias: [],
          error: true,
        };
        this.mensajes.update((lista) => [...lista, msgError]);
        this.enviando.set(false);
        this.desplazarAlFinal();
      },
    });
  }

  esAccionAplicada(msg: MensajeChat, index: number): boolean {
    return msg.accionesAplicadas.includes(index);
  }

  etiquetaAccion(accion: AsistenteAccion): string {
    switch (accion.tipo) {
      case 'agregar_carrito':
        return `Añadir ${accion.cantidad}× ${accion.nombre} (S/ ${accion.precio})`;
      case 'agregar_favorito':
        return `Guardar ${accion.nombre} en favoritos`;
      case 'quitar_favorito':
        return `Quitar ${accion.nombre} de favoritos`;
      case 'ir_a_ruta':
        return accion.etiqueta;
      case 'abrir_carrito':
        return accion.etiqueta;
      case 'crear_producto_borrador':
        return `Preparar borrador: ${accion.nombre}`;
    }
  }

  ejecutarAccion(
    mensajeId: number,
    accionIndex: number,
    accion: AsistenteAccion,
  ): void {
    const key = `${mensajeId}-${accionIndex}`;
    if (this.accionEnCurso()) return;

    switch (accion.tipo) {
      case 'abrir_carrito':
        this.cerrarPanel();
        this.cart.abrir();
        this.marcarAccionAplicada(mensajeId, accionIndex);
        return;

      case 'ir_a_ruta':
        this.marcarAccionAplicada(mensajeId, accionIndex);
        this.cerrarPanel();
        void this.router.navigate([accion.ruta]);
        return;

      case 'crear_producto_borrador':
        if (!this.auth.isAdmin()) return;
        this.asistente.proponerBorradorProducto({
          nombre: accion.nombre,
          descripcion: accion.descripcion,
          precio: accion.precio,
          stock: accion.stock,
        });
        this.marcarAccionAplicada(mensajeId, accionIndex);
        this.cerrarPanel();
        void this.router.navigate(['/productos']);
        this.toast.info('Revisa los datos sugeridos y confirma para guardar.');
        return;

      case 'agregar_carrito':
        this.accionEnCurso.set(key);
        this.productosService.obtener(accion.productoId).subscribe({
          next: (producto) => {
            this.accionEnCurso.set(null);
            const ok = this.cart.agregar(producto, accion.cantidad);
            if (!ok) {
              this.toast.error(
                `No hay suficiente stock disponible para "${producto.nombre}".`,
              );
              return;
            }
            this.marcarAccionAplicada(mensajeId, accionIndex);
            this.toast.success(
              `${accion.cantidad}× ${producto.nombre} agregado al carrito`,
            );
          },
          error: () => {
            this.accionEnCurso.set(null);
            this.toast.error('No se pudo verificar el stock del producto.');
          },
        });
        return;

      case 'agregar_favorito':
        this.accionEnCurso.set(key);
        this.favoritosService.agregar(accion.productoId).subscribe({
          next: () => {
            this.accionEnCurso.set(null);
            this.marcarAccionAplicada(mensajeId, accionIndex);
            this.toast.success(`"${accion.nombre}" añadido a favoritos`);
          },
          error: () => {
            this.accionEnCurso.set(null);
            this.toast.error('No se pudo añadir a favoritos.');
          },
        });
        return;

      case 'quitar_favorito':
        this.accionEnCurso.set(key);
        this.favoritosService.quitar(accion.productoId).subscribe({
          next: () => {
            this.accionEnCurso.set(null);
            this.marcarAccionAplicada(mensajeId, accionIndex);
            this.toast.success(`"${accion.nombre}" quitado de favoritos`);
          },
          error: () => {
            this.accionEnCurso.set(null);
            this.toast.error('No se pudo quitar de favoritos.');
          },
        });
        return;
    }
  }

  private inicializarSiHaceFalta(): void {
    if (!this.auth.isAuthenticated()) return;
    if (this.verificandoEstado()) return;

    if (this.disponible() === null) {
      this.verificandoEstado.set(true);
      this.asistente.consultarEstado().subscribe((ok) => {
        this.disponible.set(ok);
        this.verificandoEstado.set(false);
        if (ok && this.mensajes().length === 0) {
          this.mensajes.set([this.crearMensajeBienvenida()]);
        }
      });
      return;
    }

    if (this.disponible() && this.mensajes().length === 0) {
      this.mensajes.set([this.crearMensajeBienvenida()]);
    }
  }

  private crearMensajeBienvenida(): MensajeChat {
    const nombre = this.auth.usuario()?.nombre?.split(' ')[0] ?? '';
    const saludo = nombre ? `Hola, ${nombre}.` : 'Hola.';
    const esAdmin = this.auth.isAdmin();

    return {
      id: this.nextId++,
      rol: 'asistente',
      texto: esAdmin
        ? `${saludo} Puedo ayudarte a revisar el stock bajo, resumir pedidos o preparar el borrador de un nuevo producto.`
        : `${saludo} Puedo recomendarte accesorios según stock real, revisar tus favoritos y resumir tus pedidos.`,
      acciones: [],
      accionesAplicadas: [],
      sugerencias: esAdmin
        ? [
            '¿Qué productos tienen stock bajo?',
            'Resume el estado de los pedidos',
            'Sugiere un nuevo producto',
          ]
        : [
            '¿Qué me recomiendas para mi escritorio?',
            '¿Cuáles son mis favoritos con stock?',
            'Resume mis pedidos recientes',
          ],
    };
  }

  private marcarAccionAplicada(mensajeId: number, accionIndex: number): void {
    this.mensajes.update((lista) =>
      lista.map((m) =>
        m.id === mensajeId && !m.accionesAplicadas.includes(accionIndex)
          ? { ...m, accionesAplicadas: [...m.accionesAplicadas, accionIndex] }
          : m,
      ),
    );
  }

  private desplazarAlFinal(): void {
    setTimeout(() => {
      const el = this.scrollContainer()?.nativeElement;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    }, 0);
  }
}
