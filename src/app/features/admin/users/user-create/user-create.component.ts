import { Component } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { take } from 'rxjs';
import { PASSWORD_MAX, PASSWORD_MIN, USERNAME_MAX } from '../../../../core/api/limits';
import { toApiError } from '../../../../core/http/api-error';
import { Role } from '../../../../core/model/role';
import { SnackbarService } from '../../../../core/services/snackbar.service';
import { showFieldErrors } from '../../../../shared/server-errors';
import { notBlank } from '../../../../shared/validators';
import { UserService } from '../../../../core/api/user.service';

@Component({
  selector: 'app-user-create',
  templateUrl: './user-create.component.html'
})
export class UserCreateComponent {
  readonly USERNAME_MAX = USERNAME_MAX;
  readonly PASSWORD_MIN = PASSWORD_MIN;
  readonly PASSWORD_MAX = PASSWORD_MAX;

  readonly form = this.fb.group({
    username: ['', [Validators.required, notBlank, Validators.maxLength(USERNAME_MAX)]],
    password: ['', [Validators.required, Validators.minLength(PASSWORD_MIN), Validators.maxLength(PASSWORD_MAX)]],
    // the checkboxes are a string array; an empty one counts as missing for "required"
    authorities: [[Role.CUSTOMER], Validators.required]
  });
  showPassword = false;
  /** True from "salvar" until the request fails (on success the page is left). */
  saving = false;

  constructor(
    private readonly fb: FormBuilder,
    private readonly service: UserService,
    private readonly snackBar: SnackbarService,
    private readonly router: Router
  ) {}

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
          this.router.navigate(['/admin/users']);
        },
        error: err => {
          this.saving = false;
          const { status, fieldErrors } = toApiError(err);
          if (status === 409) {
            // the API rejects duplicate usernames: said on the field that needs changing
            const field = this.form.get('username');
            field?.setErrors({ ...field.errors, taken: true });
            field?.markAsTouched();
            return;
          }
          showFieldErrors(this.form, fieldErrors);
          this.snackBar.showError('Não foi possível criar o usuário', err);
        }
      });
  }
}
