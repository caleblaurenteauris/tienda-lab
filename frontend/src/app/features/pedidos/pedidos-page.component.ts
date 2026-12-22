import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ToastService } from '../../core/toast.service';
import { Pedido, PedidosService } from './pedidos.service';

@Component({
  selector: 'app-pedidos-page',
  imports: [RouterLink, DatePipe],
  templateUrl: './pedidos-page.component.html',
  styleUrl: './pedidos-page.component.css',
})
export class PedidosPageComponent implements OnInit {
  private readonly pedidosService = inject(PedidosService);
  private readonly toast = inject(ToastService);

  protected readonly pedidos = signal<Pedido[]>([]);
  protected readonly abiertoId = signal<number | null>(null);
  protected readonly confirmandoId = signal<number | null>(null);
  protected readonly cargando = signal(false);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    this.error.set(null);

    this.pedidosService.listar().subscribe({
      next: (lista) => {
        this.pedidos.set(lista);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set('No se pudieron cargar tus pedidos.');
        this.cargando.set(false);
      },
    });
  }

  toggleDetalle(pedidoId: number): void {
    this.abiertoId.update((actual) => (actual === pedidoId ? null : pedidoId));
  }

  pedirConfirmacion(pedidoId: number | null): void {
    this.confirmandoId.set(pedidoId);
  }

  cancelar(pedido: Pedido): void {
    this.pedidosService.eliminar(pedido.id).subscribe({
      next: () => {
        this.pedidos.update((lista) =>
          lista.filter((item) => item.id !== pedido.id),
        );
        this.confirmandoId.set(null);
        this.toast.success(
          `Pedido #${pedido.id} cancelado y stock restaurado`,
        );
      },
      error: (err: HttpErrorResponse) => {
        this.confirmandoId.set(null);
        const msg = err.error?.message;
        this.toast.error(
          typeof msg === 'string' ? msg : 'No se pudo cancelar el pedido.',
        );
      },
    });
  }
}
