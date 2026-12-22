import { DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { PedidosService } from '../features/pedidos/pedidos.service';
import { AuthService } from './auth.service';
import { CartService } from './cart.service';
import { ToastService } from './toast.service';

@Component({
  selector: 'app-cart-drawer',
  imports: [DecimalPipe],
  template: `
    @if (cart.abierto()) {
      <div class="drawer-backdrop" (click)="cart.cerrar()">
        <aside
          class="drawer"
          (click)="$event.stopPropagation()"
          role="dialog"
          aria-modal="true"
          aria-label="Carrito de compras"
        >
          <header class="drawer-head">
            <div>
              <h2>Tu carrito</h2>
              <p>{{ cart.totalItems() }} artículo(s)</p>
            </div>
            <button
              type="button"
              class="btn-close"
              (click)="cart.cerrar()"
              aria-label="Cerrar carrito"
            >
              ✕
            </button>
          </header>

          @if (cart.items().length === 0) {
            <div class="drawer-empty">
              <div class="empty-ico" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="8" cy="21" r="1" />
                  <circle cx="19" cy="21" r="1" />
                  <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
                </svg>
              </div>
              <h3>El carrito está vacío</h3>
              <p>Explora el catálogo y agrega los productos que quieras pedir.</p>
              <button type="button" class="btn btn-primary" (click)="cart.cerrar()">
                Explorar catálogo
              </button>
            </div>
          } @else {
            <div class="shipping-box">
              @if (cart.faltaEnvioGratis() > 0) {
                <p>
                  Agrega <strong>S/ {{ cart.faltaEnvioGratis() | number: '1.2-2' }}</strong> más para envío gratis
                </p>
              } @else {
                <p class="free-ok">¡Tienes envío gratis incluido!</p>
              }
              <div class="bar">
                <div class="fill" [style.width.%]="cart.progresoEnvio()"></div>
              </div>
            </div>

            <div class="drawer-body">
              @for (item of cart.items(); track item.producto.id) {
                <div class="cart-row">
                  <div class="cart-thumb">
                    @if (item.producto.imagenUrl) {
                      <img [src]="item.producto.imagenUrl" [alt]="item.producto.nombre" />
                    } @else {
                      <span aria-hidden="true">□</span>
                    }
                  </div>
                  <div class="cart-info">
                    <strong>{{ item.producto.nombre }}</strong>
                    <span class="unit">S/ {{ item.producto.precio }} c/u</span>
                    <div class="stepper-row">
                      <div class="stepper">
                        <button
                          type="button"
                          (click)="cart.cambiarCantidad(item.producto.id, -1)"
                          aria-label="Restar"
                        >
                          −
                        </button>
                        <span>{{ item.cantidad }}</span>
                        <button
                          type="button"
                          [disabled]="item.cantidad >= item.producto.stock"
                          (click)="cart.cambiarCantidad(item.producto.id, 1)"
                          aria-label="Sumar"
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        class="remove-link"
                        (click)="cart.quitarProducto(item.producto.id)"
                      >
                        Quitar
                      </button>
                    </div>
                  </div>
                  <strong class="row-total">
                    S/ {{ (+item.producto.precio * item.cantidad) | number: '1.2-2' }}
                  </strong>
                </div>
              }
            </div>

            <footer class="drawer-foot">
              <div class="summary-line">
                <span>Envío</span>
                <span>{{ cart.faltaEnvioGratis() === 0 ? 'Gratis' : 'S/ 15.00' }}</span>
              </div>
              <div class="summary-total">
                <span>Total estimado</span>
                <strong>
                  S/ {{ (cart.subtotal() + (cart.faltaEnvioGratis() === 0 ? 0 : 15)) | number: '1.2-2' }}
                </strong>
              </div>
              <button
                type="button"
                class="btn btn-accent confirm-btn"
                [disabled]="enviando()"
                (click)="confirmarPedido()"
              >
                {{ enviando() ? 'Procesando pedido...' : 'Confirmar pedido' }}
              </button>
              <button
                type="button"
                class="btn btn-ghost clear-btn"
                [disabled]="enviando()"
                (click)="cart.vaciar()"
              >
                Vaciar carrito
              </button>
            </footer>
          }
        </aside>
      </div>
    }
  `,
  styles: `
    .drawer-backdrop {
      position: fixed;
      inset: 0;
      z-index: 60;
      background: rgba(11, 14, 22, 0.55);
      backdrop-filter: blur(5px);
      display: flex;
      justify-content: flex-end;
      animation: fadeIn 0.2s ease both;
    }

    .drawer {
      width: min(420px, 100%);
      height: 100%;
      background: #131722;
      color: #f1f5f9;
      border-left: 1px solid rgba(255, 255, 255, 0.08);
      display: flex;
      flex-direction: column;
      box-shadow: -20px 0 60px rgba(0, 0, 0, 0.4);
      animation: slideIn 0.28s cubic-bezier(0.22, 1, 0.36, 1) both;
    }

    @keyframes slideIn {
      from { transform: translateX(100%); }
      to { transform: translateX(0); }
    }

    .drawer-head {
      padding: 1.25rem 1.35rem;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .drawer-head h2 {
      margin: 0;
      font-size: 1.15rem;
      letter-spacing: -0.02em;
    }

    .drawer-head p {
      margin: 0.15rem 0 0;
      font-size: 0.8rem;
      color: #94a3b8;
    }

    .btn-close {
      width: 34px;
      height: 34px;
      border-radius: 9px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: rgba(255, 255, 255, 0.05);
      color: #e2e8f0;
      cursor: pointer;
    }

    .btn-close:hover {
      background: rgba(255, 255, 255, 0.12);
    }

    .shipping-box {
      padding: 0.85rem 1.35rem;
      background: rgba(99, 102, 241, 0.09);
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
      font-size: 0.8rem;
      color: #cbd5e1;
    }

    .shipping-box p {
      margin: 0 0 0.45rem;
    }

    .shipping-box .free-ok {
      color: #6ee7b7;
      font-weight: 600;
    }

    .bar {
      height: 6px;
      background: rgba(255, 255, 255, 0.1);
      border-radius: 999px;
      overflow: hidden;
    }

    .fill {
      height: 100%;
      background: linear-gradient(90deg, #6366f1, #10b981);
      border-radius: 999px;
      transition: width 0.3s ease;
    }

    .drawer-body {
      flex: 1;
      overflow-y: auto;
      padding: 1rem 1.35rem;
      display: flex;
      flex-direction: column;
      gap: 0.9rem;
    }

    .cart-row {
      display: flex;
      gap: 0.85rem;
      align-items: center;
      padding: 0.75rem;
      border-radius: 12px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.07);
    }

    .cart-thumb {
      width: 64px;
      height: 52px;
      border-radius: 8px;
      overflow: hidden;
      background: #1e2433;
      flex-shrink: 0;
      display: grid;
      place-items: center;
      color: #64748b;
    }

    .cart-thumb img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .cart-info {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
    }

    .cart-info strong {
      font-size: 0.88rem;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .unit {
      font-size: 0.75rem;
      color: #94a3b8;
    }

    .stepper-row {
      display: flex;
      align-items: center;
      gap: 0.7rem;
      margin-top: 0.25rem;
    }

    .stepper {
      display: inline-flex;
      align-items: center;
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: 7px;
      overflow: hidden;
    }

    .stepper button {
      width: 24px;
      height: 24px;
      border: 0;
      background: rgba(255, 255, 255, 0.06);
      color: #f8fafc;
      cursor: pointer;
      font-weight: 600;
    }

    .stepper button:disabled {
      opacity: 0.35;
      cursor: not-allowed;
    }

    .stepper span {
      min-width: 24px;
      text-align: center;
      font-size: 0.78rem;
      font-variant-numeric: tabular-nums;
    }

    .remove-link {
      border: 0;
      background: transparent;
      color: #f87171;
      font-size: 0.74rem;
      cursor: pointer;
      padding: 0;
    }

    .row-total {
      font-size: 0.86rem;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .drawer-foot {
      padding: 1.15rem 1.35rem 1.35rem;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
      background: #0f121b;
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
    }

    .summary-line {
      display: flex;
      justify-content: space-between;
      font-size: 0.85rem;
      color: #94a3b8;
    }

    .summary-total {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      font-size: 0.95rem;
      margin-bottom: 0.25rem;
    }

    .summary-total strong {
      font-size: 1.25rem;
      font-variant-numeric: tabular-nums;
      color: #fff;
    }

    .confirm-btn {
      width: 100%;
      padding: 0.72rem;
    }

    .clear-btn {
      width: 100%;
      color: #94a3b8;
      border-color: rgba(255, 255, 255, 0.12);
    }

    .clear-btn:hover:not(:disabled) {
      background: rgba(255, 255, 255, 0.06);
      color: #fff;
    }

    .drawer-empty {
      flex: 1;
      padding: 2.5rem 1.75rem;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      gap: 0.6rem;
    }

    .empty-ico {
      width: 68px;
      height: 68px;
      border-radius: 18px;
      background: rgba(99, 102, 241, 0.12);
      color: #818cf8;
      display: grid;
      place-items: center;
      margin-bottom: 0.4rem;
    }

    .drawer-empty h3 {
      margin: 0;
      font-size: 1.05rem;
    }

    .drawer-empty p {
      margin: 0 0 0.6rem;
      font-size: 0.85rem;
      color: #94a3b8;
    }
  `,
})
export class CartDrawerComponent {
  protected readonly cart = inject(CartService);
  private readonly auth = inject(AuthService);
  private readonly pedidosService = inject(PedidosService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly enviando = signal(false);

  confirmarPedido(): void {
    if (!this.auth.isAuthenticated()) {
      this.cart.cerrar();
      this.toast.info('Inicia sesión para confirmar tu pedido.');
      void this.router.navigate(['/auth']);
      return;
    }

    const items = this.cart.items().map((i) => ({
      productoId: i.producto.id,
      cantidad: i.cantidad,
    }));

    this.enviando.set(true);
    this.pedidosService.crear(items).subscribe({
      next: (pedido) => {
        this.enviando.set(false);
        this.cart.vaciar();
        this.cart.cerrar();
        this.toast.success(
          `Pedido #${pedido.id} confirmado por S/ ${pedido.total}`,
        );
        void this.router.navigate(['/pedidos']);
      },
      error: (err: HttpErrorResponse) => {
        this.enviando.set(false);
        const msg = err.error?.message;
        this.toast.error(
          typeof msg === 'string'
            ? msg
            : 'No se pudo completar tu pedido. Revisa el stock disponible.',
        );
      },
    });
  }
}
