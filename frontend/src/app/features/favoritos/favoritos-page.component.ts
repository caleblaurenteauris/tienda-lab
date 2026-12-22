import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CartService } from '../../core/cart.service';
import { ToastService } from '../../core/toast.service';
import { Favorito, FavoritosService } from './favoritos.service';

@Component({
  selector: 'app-favoritos-page',
  imports: [RouterLink],
  templateUrl: './favoritos-page.component.html',
  styleUrl: './favoritos-page.component.css',
})
export class FavoritosPageComponent implements OnInit {
  private readonly favoritosService = inject(FavoritosService);
  private readonly cart = inject(CartService);
  private readonly toast = inject(ToastService);

  protected readonly favoritos = signal<Favorito[]>([]);
  protected readonly cargando = signal(false);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    this.error.set(null);

    this.favoritosService.listar().subscribe({
      next: (lista) => {
        this.favoritos.set(lista);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set('No se pudieron cargar tus favoritos.');
        this.cargando.set(false);
      },
    });
  }

  quitar(fav: Favorito): void {
    this.favoritosService.quitar(fav.productoId).subscribe({
      next: () => {
        this.favoritos.update((lista) =>
          lista.filter((item) => item.productoId !== fav.productoId),
        );
        this.toast.success(`"${fav.producto.nombre}" quitado de favoritos`);
      },
      error: () => {
        this.toast.error('No se pudo quitar de favoritos.');
      },
    });
  }

  agregarAlCarrito(fav: Favorito): void {
    const ok = this.cart.agregar(fav.producto, 1);
    if (!ok) {
      this.toast.error(`Stock máximo alcanzado para "${fav.producto.nombre}".`);
      return;
    }
    this.toast.success(`"${fav.producto.nombre}" añadido al carrito`);
    this.cart.abrir();
  }
}
