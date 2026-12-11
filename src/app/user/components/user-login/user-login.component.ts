import { Component } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { take } from 'rxjs';
import { Role } from '../../../core/model/role';
import { AuthService } from '../../../core/services/auth.service';
import { UserService } from '../../service/user.service';

@Component({
  selector: 'app-user-login',
  templateUrl: './user-login.component.html',
  styleUrls: ['./user-login.component.css']
})
export class UserLoginComponent {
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

  constructor(
    private readonly service: UserService,
    private readonly router: Router,
    private readonly route: ActivatedRoute,
    private readonly auth: AuthService
  ) {
    this.signedInAs = auth.session?.username ?? null;
  }

  login(): void {
    if (this.loggingIn) {
      return;
    }
    this.loggingIn = true;
    this.error = undefined;
    this.service
      .login({ username: this.username.trim(), password: this.password, authorities: [Role.CUSTOMER] })
      .pipe(take(1))
      .subscribe({
        next: () => this.goBack(),
        error: err => {
          this.loggingIn = false;
          this.error = messageFor(err?.status);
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

function messageFor(status: number | undefined): string {
  switch (status) {
    case 401:
      return 'Usuário ou senha incorretos.';
    // the browser could not reach the API at all: down, offline or blocked by CORS (B17)
    case 0:
      return 'Sem conexão com o servidor. Tente novamente em instantes.';
    default:
      return 'Não foi possível entrar. Tente novamente.';
  }
}
