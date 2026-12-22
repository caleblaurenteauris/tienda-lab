import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const token = authService.getToken();

  const esApi = req.url.startsWith(environment.apiUrl);
  const esAuthPublico =
    req.url.includes('/auth/login') || req.url.includes('/auth/register');

  const request =
    token && esApi
      ? req.clone({
          setHeaders: {
            Authorization: `Bearer ${token}`,
          },
        })
      : req;

  return next(request).pipe(
    catchError((err: unknown) => {
      if (
        err instanceof HttpErrorResponse &&
        err.status === 401 &&
        esApi &&
        !esAuthPublico &&
        authService.isAuthenticated()
      ) {
        authService.logout();
        void router.navigate(['/auth']);
      }
      return throwError(() => err);
    }),
  );
};
