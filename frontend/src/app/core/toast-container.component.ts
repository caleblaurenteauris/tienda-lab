import { Component, inject } from '@angular/core';
import { ToastService } from './toast.service';

@Component({
  selector: 'app-toast-container',
  template: `
    <div class="toast-stack" aria-live="polite" aria-atomic="true">
      @for (toast of toastService.toasts(); track toast.id) {
        <div
          class="toast"
          [class]="toast.kind"
          role="status"
          (click)="toastService.dismiss(toast.id)"
        >
          <span class="toast-icon" aria-hidden="true">
            @switch (toast.kind) {
              @case ('success') {
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              }
              @case ('error') {
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 8v4" />
                  <path d="M12 16h.01" />
                </svg>
              }
              @default {
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 16v-4" />
                  <path d="M12 8h.01" />
                </svg>
              }
            }
          </span>
          <span class="toast-msg">{{ toast.message }}</span>
          <span
            class="toast-progress"
            [style.animation-duration.ms]="toast.duration"
          ></span>
        </div>
      }
    </div>
  `,
  styles: `
    .toast-stack {
      position: fixed;
      right: 1.25rem;
      bottom: 1.25rem;
      z-index: 100;
      display: flex;
      flex-direction: column;
      gap: 0.6rem;
      max-width: min(360px, calc(100vw - 2rem));
      pointer-events: none;
    }

    .toast {
      position: relative;
      overflow: hidden;
      pointer-events: auto;
      display: flex;
      align-items: center;
      gap: 0.65rem;
      padding: 0.78rem 1rem 0.9rem;
      border-radius: 12px;
      background: #141720;
      color: #f8fafc;
      font-size: 0.86rem;
      font-weight: 500;
      box-shadow: 0 14px 36px rgba(17, 19, 24, 0.24);
      border: 1px solid rgba(255, 255, 255, 0.08);
      cursor: pointer;
      animation: toastIn 0.28s cubic-bezier(0.22, 1, 0.36, 1) both;
    }

    .toast-icon {
      width: 24px;
      height: 24px;
      border-radius: 999px;
      display: grid;
      place-items: center;
      flex-shrink: 0;
    }

    .toast.success .toast-icon {
      background: rgba(16, 185, 129, 0.18);
      color: #34d399;
    }

    .toast.error .toast-icon {
      background: rgba(239, 68, 68, 0.2);
      color: #f87171;
    }

    .toast.info .toast-icon {
      background: rgba(99, 102, 241, 0.22);
      color: #a5b4fc;
    }

    .toast-msg {
      line-height: 1.35;
    }

    .toast-progress {
      position: absolute;
      left: 0;
      bottom: 0;
      height: 3px;
      width: 100%;
      transform-origin: left;
      animation: toastBar linear forwards;
    }

    .toast.success .toast-progress {
      background: #10b981;
    }

    .toast.error .toast-progress {
      background: #ef4444;
    }

    .toast.info .toast-progress {
      background: #6366f1;
    }

    @keyframes toastIn {
      from {
        opacity: 0;
        transform: translateY(14px) scale(0.96);
      }
      to {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }

    @keyframes toastBar {
      from {
        transform: scaleX(1);
      }
      to {
        transform: scaleX(0);
      }
    }
  `,
})
export class ToastContainerComponent {
  protected readonly toastService = inject(ToastService);
}
