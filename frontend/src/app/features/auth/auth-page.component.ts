import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-auth-page',
  imports: [FormsModule],
  templateUrl: './auth-page.component.html',
  styleUrl: './auth-page.component.css',
})
export class AuthPageComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly modo = signal<'login' | 'register'>('login');
  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected nombre = '';
  protected email = '';
  protected password = '';

  cambiarModo(nuevo: 'login' | 'register'): void {
    this.modo.set(nuevo);
    this.error.set(null);
  }

  enviar(): void {
    this.error.set(null);
    this.enviando.set(true);

    const request$ =
      this.modo() === 'login'
        ? this.authService.login({
            email: this.email.trim(),
            password: this.password,
          })
        : this.authService.register({
            nombre: this.nombre.trim(),
            email: this.email.trim(),
            password: this.password,
          });

    request$.subscribe({
      next: () => {
        this.enviando.set(false);
        void this.router.navigate(['/productos']);
      },
      error: (err: HttpErrorResponse) => {
        this.enviando.set(false);
        const msg = err.error?.message;
        this.error.set(
          Array.isArray(msg)
            ? msg.join('. ')
            : typeof msg === 'string'
              ? msg
              : 'No se pudo completar la operación. Verifica que NestJS esté corriendo.',
        );
      },
    });
  }
}
