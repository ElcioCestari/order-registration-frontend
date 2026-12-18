import { Component, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { UntypedFormBuilder, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { take } from 'rxjs';
import { PASSWORD_MAX, PASSWORD_MIN, USERNAME_MAX } from '../../../../core/api/limits';
import { toApiError } from '../../../../core/http/api-error';
import { Role } from '../../../../core/model/role';
import { SnackbarService } from '../../../../core/services/snackbar.service';
import { showFieldErrors } from '../../../../shared/server-errors';
import { maxBytes, noColon, notBlank } from '../../../../shared/validators';
import { UserService } from '../../../../core/api/user.service';

@Component({
  selector: 'app-user-create',
  templateUrl: './user-create.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class UserCreateComponent implements OnDestroy {
  readonly USERNAME_MAX = USERNAME_MAX;
  readonly PASSWORD_MIN = PASSWORD_MIN;
  readonly PASSWORD_MAX = PASSWORD_MAX;

  readonly form = this.fb.group({
    username: ['', [Validators.required, notBlank, noColon, Validators.maxLength(USERNAME_MAX)]],
    password: ['', [Validators.required, Validators.minLength(PASSWORD_MIN), maxBytes(PASSWORD_MAX)]],
    // the checkboxes are a string array; an empty one counts as missing for "required"
    authorities: [[Role.CUSTOMER], Validators.required]
  });
  showPassword = false;
  /** True from "salvar" until the request fails (on success the page is left). */
  saving = false;
  /**
   * The page was left with the save still on its way (the sidebar stays clickable). The save goes on, as
   * cancelling would not undo it on the server, and its message still shows; only the navigation is off.
   */
  private left = false;

  constructor(
    private readonly fb: UntypedFormBuilder,
    private readonly service: UserService,
    private readonly snackBar: SnackbarService,
    private readonly router: Router
  ) {}

  ngOnDestroy(): void {
    this.left = true;
  }

  cancel(): void {
    this.router.navigate(['/admin/users']);
  }

  save(): void {
    // a second request would get 409 and say "already exists" about the user the first one just created
    if (this.saving) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving = true;
    const { username, password, authorities } = this.form.value;
    this.service
      .save({ username: username.trim(), password, authorities })
      .pipe(take(1))
      .subscribe({
        next: () => {
          this.snackBar.show('Usuário criado!');
          if (!this.left) {
            this.router.navigate(['/admin/users']);
          }
        },
        error: err => {
          this.saving = false;
          const { status, fieldErrors } = toApiError(err);
          if (status === 409 && !this.left) {
            // the API rejects duplicate usernames: said on the field that needs changing
            const field = this.form.get('username');
            field?.setErrors({ ...field.errors, taken: true });
            field?.markAsTouched();
            return;
          }
          showFieldErrors(this.form, fieldErrors);
          this.snackBar.showError('Não foi possível criar o usuário', err, {
            // only when the page was left: there is no field to say it on
            409: 'Já existe um usuário com esse nome.'
          });
        }
      });
  }
}
