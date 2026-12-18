import { Component, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, take, takeUntil } from 'rxjs';
import { errorMessage, errorReason, toApiError } from '../../../core/http/api-error';
import { AuthService } from '../../../core/services/auth.service';
import { UserService } from '../../../core/api/user.service';

@Component({
  selector: 'app-user-login',
  templateUrl: './user-login.component.html',
  styleUrls: ['../auth-form.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class UserLoginComponent implements OnDestroy {
  username = '';
  password = '';
  showPassword = false;
  /** True from "Entrar" until the request fails (on success the page is left). */
  loggingIn = false;
  /** Why the last attempt failed, shown on the card next to the fields. */
  error?: string;
  /**
   * Already signed in when the page opened (B19): offer to continue or to switch accounts, instead of a
   * form that would keep the old session until the new login worked.
   */
  signedInAs: string | null;
  private readonly destroyed = new Subject<void>();

  constructor(
    private readonly service: UserService,
    private readonly router: Router,
    private readonly route: ActivatedRoute,
    private readonly auth: AuthService
  ) {
    this.signedInAs = auth.session?.username ?? null;
  }

  ngOnDestroy(): void {
    this.destroyed.next();
    this.destroyed.complete();
  }

  login(): void {
    if (this.loggingIn) {
      return;
    }
    this.loggingIn = true;
    this.error = undefined;
    this.service
      .login({ username: this.username.trim(), password: this.password })
      // leaving the page gives the login up; unlike a save, a login that is dropped changes nothing
      .pipe(take(1), takeUntil(this.destroyed))
      .subscribe({
        next: () => this.goBack(),
        error: err => {
          this.loggingIn = false;
          this.error = messageFor(err);
        }
      });
  }

  continueSignedIn(): void {
    this.goBack();
  }

  switchAccount(): void {
    this.auth.end();
    this.signedInAs = null;
  }

  /** Back to the page that required the login, if any. */
  private goBack(): void {
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    this.router.navigateByUrl(returnUrl || '/');
  }
}

function messageFor(error: unknown): string {
  switch (toApiError(error).status) {
    case 401:
      return 'Usuário ou senha incorretos.';
    case 0:
      return errorReason(error);
    default:
      return errorMessage('Não foi possível entrar', error);
  }
}
