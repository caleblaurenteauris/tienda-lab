import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';
import { AuthPageComponent } from './features/auth/auth-page.component';
import { FavoritosPageComponent } from './features/favoritos/favoritos-page.component';
import { PedidosPageComponent } from './features/pedidos/pedidos-page.component';
import { ProductosPageComponent } from './features/productos/productos-page.component';

export const routes: Routes = [
  { path: '', redirectTo: 'productos', pathMatch: 'full' },
  { path: 'productos', component: ProductosPageComponent },
  {
    path: 'favoritos',
    component: FavoritosPageComponent,
    canActivate: [authGuard],
  },
  {
    path: 'pedidos',
    component: PedidosPageComponent,
    canActivate: [authGuard],
  },
  { path: 'auth', component: AuthPageComponent },
  { path: '**', redirectTo: 'productos' },
];
