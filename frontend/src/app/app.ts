import { Component, OnInit, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AsistenteWidgetComponent } from './core/asistente-widget.component';
import { AuthService } from './core/auth.service';
import { CartDrawerComponent } from './core/cart-drawer.component';
import { CartService } from './core/cart.service';
import { ToastContainerComponent } from './core/toast-container.component';

@Component({
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    ToastContainerComponent,
    CartDrawerComponent,
    AsistenteWidgetComponent,
  ],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly cart = inject(CartService);
  private readonly router = inject(Router);

  ngOnInit(): void {
    this.auth.verificarSesionAlInicio();
  }

  cerrarSesion(): void {
    this.auth.logout();
    void this.router.navigate(['/productos']);
  }
}
