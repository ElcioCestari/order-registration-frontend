import { UntypedFormBuilder } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { Role } from '../../../../core/model/role';
import { User } from '../../../../core/model/user';
import { SnackbarService } from '../../../../core/services/snackbar.service';
import { UserService } from '../../../../core/api/user.service';
import { UserCreateComponent } from './user-create.component';

describe('UserCreateComponent', () => {
  let saved: Subject<User>;
  let users: jasmine.SpyObj<UserService>;
  let snackBar: jasmine.SpyObj<SnackbarService>;
  let router: jasmine.SpyObj<Router>;
  let component: UserCreateComponent;

  beforeEach(() => {
    saved = new Subject<User>();
    users = jasmine.createSpyObj<UserService>('UserService', { save: saved });
    snackBar = jasmine.createSpyObj<SnackbarService>('SnackbarService', ['show', 'showError']);
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    component = new UserCreateComponent(new UntypedFormBuilder(), users, snackBar, router);
  });

  const fill = (values: Record<string, unknown> = {}) =>
    component.form.patchValue({ username: 'ana', password: 'segredo123', ...values });
  const errorsOf = (field: string) => component.form.get(field)?.errors;

  describe('validations (B7: one rule with the public sign-up)', () => {
    it('starts as a customer, the usual case', () => {
      expect(component.form.value.authorities).toEqual([Role.CUSTOMER]);
    });

    it('takes a filled-in user', () => {
      fill();

      expect(component.form.valid).toBeTrue();
    });

    it('wants a password of 8 to 72 characters', () => {
      fill({ password: '1234567' });
      expect(errorsOf('password')).toEqual(jasmine.objectContaining({ minlength: jasmine.anything() }));

      fill({ password: 'x'.repeat(73) });
      expect(errorsOf('password')).toEqual({ maxBytes: { max: 72 } });
    });

    it('wants a username of at most 50 characters, not only spaces', () => {
      fill({ username: 'x'.repeat(51) });
      expect(errorsOf('username')).toEqual(jasmine.objectContaining({ maxlength: jasmine.anything() }));

      fill({ username: '   ' });
      expect(errorsOf('username')).toEqual({ blank: true });
    });

    it('refuses ":" in the username: that account could never sign in', () => {
      fill({ username: 'ana:maria' });

      expect(errorsOf('username')).toEqual({ colon: true });
    });

    it('wants at least one role', () => {
      fill({ authorities: [] });

      expect(errorsOf('authorities')).toEqual({ required: true });
    });
  });

  describe('saving', () => {
    it('sends the trimmed username, the password and the roles', () => {
      fill({ username: ' ana ', authorities: [Role.ADMIN] });

      component.save();

      expect(users.save).toHaveBeenCalledOnceWith({
        username: 'ana',
        password: 'segredo123',
        authorities: [Role.ADMIN]
      });
    });

    it('sends nothing for an invalid form, and shows every error', () => {
      component.save();

      expect(users.save).not.toHaveBeenCalled();
      expect(component.form.get('password')?.touched).toBeTrue();
    });

    it('sends one request on a double click, so the second never answers 409 "already exists"', () => {
      fill();

      component.save();
      component.save();

      expect(users.save).toHaveBeenCalledTimes(1);
    });

    it('marks the username as taken on a 409, next to the field instead of a snackbar', () => {
      fill();
      component.save();

      saved.error({ status: 409 });

      expect(errorsOf('username')).toEqual(jasmine.objectContaining({ taken: true }));
      expect(component.saving).toBeFalse();
      expect(snackBar.showError).not.toHaveBeenCalled();
    });

    it('shows on the field what the API refused (B8)', () => {
      fill();
      component.save();

      saved.error({ status: 400, error: { errorList: [{ field: 'password', message: 'senha recusada' }] } });

      expect(errorsOf('password')).toEqual({ server: 'senha recusada' });
    });

    it('allows a new attempt after another failure', () => {
      fill();
      component.save();
      saved.error({ status: 500 });

      component.save();

      expect(users.save).toHaveBeenCalledTimes(2);
    });

    it('does not pull the user back to the list when they left while it saved', () => {
      fill();
      component.save();
      component.ngOnDestroy();
      saved.next({ username: 'ana', authorities: [Role.CUSTOMER] });

      expect(snackBar.show).toHaveBeenCalledOnceWith('Usuário criado!');
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('says the username is taken in a message when the page with the field was left', () => {
      fill();
      component.save();
      component.ngOnDestroy();
      saved.error({ status: 409 });

      expect(snackBar.showError).toHaveBeenCalledTimes(1);
    });

    it('goes back to the list once created', () => {
      fill();
      component.save();
      saved.next({ username: 'ana', authorities: [Role.CUSTOMER] });

      expect(router.navigate).toHaveBeenCalledOnceWith(['/admin/users']);
    });
  });
});
