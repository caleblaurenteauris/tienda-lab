import { Injectable, signal } from '@angular/core';

export type ToastKind = 'success' | 'error' | 'info';

export interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
  duration: number;
}

@Injectable({
  providedIn: 'root',
})
export class ToastService {
  private nextId = 1;
  readonly toasts = signal<ToastItem[]>([]);

  success(message: string, duration = 3200): void {
    this.show('success', message, duration);
  }

  error(message: string, duration = 4500): void {
    this.show('error', message, duration);
  }

  info(message: string, duration = 3200): void {
    this.show('info', message, duration);
  }

  dismiss(id: number): void {
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }

  private show(kind: ToastKind, message: string, duration: number): void {
    const id = this.nextId++;
    this.toasts.update((list) => [...list.slice(-3), { id, kind, message, duration }]);
    setTimeout(() => this.dismiss(id), duration);
  }
}
