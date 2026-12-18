import { Component, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { UntypedFormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { take } from 'rxjs';
import { EMAIL_MAX, NAME_MAX, PASSWORD_MAX, PASSWORD_MIN, USERNAME_MAX } from '../../../core/api/limits';
import { Credentials, SignUpRequest } from '../../../core/api/user-api';
import { UserService } from '../../../core/api/user.service';
import { errorMessage, toApiError } from '../../../core/http/api-error';
import { SnackbarService } from '../../../core/services/snackbar.service';
import { showFieldErrors } from '../../../shared/server-errors';
import { maxBytes, noColon, notBlank } from '../../../shared/validators';

/**
 * Creates a customer account and signs in with it: two requests, and the second can fail with the account
 * already there. From then on the form must not be sent again, as it would answer "already in use" about
 * the account just created; the login page takes over.
 */
@Component({
  selector: 'app-sign-up',
  templateUrl: './sign-up.component.html',
  styleUrls: ['../auth-form.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class SignUpComponent implements OnDestroy {
  readonly PASSWORD_MIN = PASSWORD_MIN;
  readonly PASSWORD_MAX = PASSWORD_MAX;
  readonly USERNAME_MAX = USERNAME_MAX;
  readonly NAME_MAX = NAME_MAX;

  // the rules of CustomerSignUpRequestDTO; see core/api/limits.ts
  readonly form = this.fb.group({
    name: ['', [Validators.required, notBlank, Validators.maxLength(NAME_MAX)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(EMAIL_MAX)]],
    username: ['', [Validators.required, notBlank, noColon, Validators.maxLength(USERNAME_MAX)]],
    password: ['', [Validators.required, notBlank, Validators.minLength(PASSWORD_MIN), maxBytes(PASSWORD_MAX)]]
  });
  showPassword = false;
  /** True from "Criar conta" until the account is refused (otherwise the page is left). */
  saving = false;
  /** Why the last attempt failed, shown on the card. */
  error?: string;
  /** The page was left with the sign-up on its way; see created. */
  private left = false;

  constructor(
    private readonly fb: UntypedFormBuilder,
    private readonly users: UserService,
    private readonly snackBar: SnackbarService,
    private readonly router: Router,
    private readonly route: ActivatedRoute
  ) {}

  ngOnDestroy(): void {
    this.left = true;
  }

  save(): void {
    if (this.saving) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving = true;
    this.error = undefined;
    const { name, email, username, password } = this.form.value;
    // trimmed as the API does, so the login below uses the username it stored; a password keeps its spaces
    const request: SignUpRequest = {
      name: name.trim(),
      email: email.trim(),
      username: username.trim(),
      password
    };
    this.users
      .signUp(request)
      .pipe(take(1))
      .subscribe({
        next: () => this.created(request),
        error: err => this.refused(err)
      });
  }

  private created(credentials: Credentials): void {
    if (this.left) {
      // the account exists, but whoever walked away is not signed in behind their back
      this.snackBar.show('Conta criada! Entre com o seu usuário e a sua senha.');
      return;
    }
    this.users
      .login(credentials)
      .pipe(take(1))
      .subscribe({
        next: () => {
          this.snackBar.show('Conta criada! Boas compras.');
          if (!this.left) {
            this.router.navigateByUrl(this.route.snapshot.queryParamMap.get('returnUrl') || '/');
          }
        },
        error: () => {
          this.snackBar.show('Conta criada! Entre com o seu usuário e a sua senha.');
          if (!this.left) {
            this.router.navigate(['/login'], { queryParamsHandling: 'preserve' });
          }
        }
      });
  }

  private refused(err: unknown): void {
    this.saving = false;
    showFieldErrors(this.form, toApiError(err).fieldErrors);
    this.error = errorMessage('Não foi possível criar a conta', err, {
      // The API does not say which of the two, so nobody can find out who has an account here. It is also
      // the answer to a second try when the first one worked but its answer got lost
      409: 'Este usuário ou e-mail já está em uso. Se a conta é sua, entre com ela.'
    });
  }
}
