import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';

export interface Usuario {
  id: number;
  nombre: string;
  email: string;
  rol: 'cliente' | 'admin';
  creadoEn: string;
}

export interface AuthResponse {
  accessToken: string;
  usuario: Usuario;
}

const TOKEN_KEY = 'tienda_lab_token';
const USER_KEY = 'tienda_lab_user';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/auth`;

  readonly usuario = signal<Usuario | null>(this.leerUsuarioGuardado());
  readonly isAuthenticated = computed(() => this.usuario() !== null);
  readonly isAdmin = computed(() => this.usuario()?.rol === 'admin');
  readonly inicial = computed(() => {
    const n = this.usuario()?.nombre?.trim();
    return n ? n.charAt(0).toUpperCase() : '?';
  });

  getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  register(payload: {
    nombre: string;
    email: string;
    password: string;
  }): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.baseUrl}/register`, payload)
      .pipe(tap((res) => this.guardarSesion(res)));
  }

  login(payload: { email: string; password: string }): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.baseUrl}/login`, payload)
      .pipe(tap((res) => this.guardarSesion(res)));
  }

  cargarPerfil(): Observable<Usuario> {
    return this.http.get<Usuario>(`${this.baseUrl}/me`).pipe(
      tap((user) => {
        localStorage.setItem(USER_KEY, JSON.stringify(user));
        this.usuario.set(user);
      }),
    );
  }

  /** Revalida el token guardado al abrir la app para sincronizar rol o detectar tokens expirados. */
  verificarSesionAlInicio(): void {
    if (!this.getToken()) return;
    this.cargarPerfil().subscribe({
      error: () => this.logout(),
    });
  }

  logout(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this.usuario.set(null);
  }

  private guardarSesion(res: AuthResponse): void {
    localStorage.setItem(TOKEN_KEY, res.accessToken);
    localStorage.setItem(USER_KEY, JSON.stringify(res.usuario));
    this.usuario.set(res.usuario);
  }

  private leerUsuarioGuardado(): Usuario | null {
    const raw = localStorage.getItem(USER_KEY);
    const token = localStorage.getItem(TOKEN_KEY);
    if (!raw || !token) return null;
    try {
      return JSON.parse(raw) as Usuario;
    } catch {
      return null;
    }
  }
}
