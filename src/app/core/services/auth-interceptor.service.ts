import { Injectable } from '@angular/core';
import {
  HttpErrorResponse,
  HttpEvent,
  HttpHandler,
  HttpInterceptor,
  HttpRequest
} from '@angular/common/http';
import { Router } from '@angular/router';
import { catchError, Observable, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { isApiUrl } from './api-url';
import { AuthService } from './auth.service';
import { SnackbarService } from './snackbar.service';

@Injectable({
  providedIn: 'root'
})
export class AuthInterceptorService implements HttpInterceptor {
  constructor(
    private readonly auth: AuthService,
    private readonly router: Router,
    private readonly snackBar: SnackbarService
  ) {}

  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    // Credentials only go to our API, never to other hosts
    const toApi = isApiUrl(req.url, environment.apiUrl);
    const session = this.auth.session;
    if (toApi && session && !req.headers.has('Authorization')) {
      req = req.clone({ setHeaders: { Authorization: session.authHeader } });
    }
    return next.handle(req).pipe(
      catchError((error: unknown) => {
        if (toApi && error instanceof HttpErrorResponse) {
          this.handleAuthError(error, req);
        }
        return throwError(() => error);
      })
    );
  }

  private handleAuthError(error: HttpErrorResponse, req: HttpRequest<any>): void {
    if (error.status === 401 && !req.url.endsWith('/users/login')) {
      // Only if the refused credentials are still the session's (B16). When requests fail together, the
      // first 401 ends the session and the others find nothing to end: one message, one navigation. And a
      // late 401 for an old password cannot end the session opened since then.
      if (this.auth.session && req.headers.get('Authorization') === this.auth.session.authHeader) {
        this.endSession();
      }
    } else if (error.status === 403) {
      this.snackBar.show('Você não tem permissão para esta operação', false);
    }
  }

  /** The stored credentials are no longer valid: password changed, user removed... */
  private endSession(): void {
    this.auth.end();
    this.snackBar.show('Sua sessão não é mais válida, faça login novamente', false);
    const current = this.router.url;
    // already on the login page: it must not become its own returnUrl
    if (!current.startsWith('/user/sign')) {
      this.router.navigate(['user/sign'], { queryParams: { returnUrl: current } });
    }
  }
}
