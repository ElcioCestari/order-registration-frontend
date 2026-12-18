import { UntypedFormBuilder } from '@angular/forms';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { UserService } from '../../../core/api/user.service';
import { Role } from '../../../core/model/role';
import { User } from '../../../core/model/user';
import { SnackbarService } from '../../../core/services/snackbar.service';
import { SignUpComponent } from './sign-up.component';

describe('SignUpComponent', () => {
  const ana: User = { id: 'u1', username: 'ana', authorities: [Role.CUSTOMER] };
  let signedUp: Subject<User>;
  let loggedIn: Subject<User>;
  let users: jasmine.SpyObj<UserService>;
  let snackBar: jasmine.SpyObj<SnackbarService>;
  let router: jasmine.SpyObj<Router>;
  let component: SignUpComponent;

  function create(returnUrl?: string): SignUpComponent {
    const route = {
      snapshot: { queryParamMap: convertToParamMap(returnUrl ? { returnUrl } : {}) }
    } as unknown as ActivatedRoute;
    return new SignUpComponent(new UntypedFormBuilder(), users, snackBar, router, route);
  }

  beforeEach(() => {
    signedUp = new Subject<User>();
    loggedIn = new Subject<User>();
    users = jasmine.createSpyObj<UserService>('UserService', { signUp: signedUp, login: loggedIn });
    snackBar = jasmine.createSpyObj<SnackbarService>('SnackbarService', ['show']);
    router = jasmine.createSpyObj<Router>('Router', ['navigate', 'navigateByUrl']);
    component = create();
  });

  const fill = (values: Record<string, unknown> = {}) =>
    component.form.patchValue({
      name: 'Ana Souza',
      email: 'ana@exemplo.com',
      username: 'ana',
      password: 'segredo123',
      ...values
    });
  const errorsOf = (field: string) => component.form.get(field)?.errors;

  describe("validations, the API's own rules", () => {
    it('takes a filled-in form', () => {
      fill();

      expect(component.form.valid).toBeTrue();
    });

    it('needs every field, and shows it all at once', () => {
      component.save();

      expect(users.signUp).not.toHaveBeenCalled();
      ['name', 'email', 'username', 'password'].forEach(field => {
        expect(errorsOf(field))
          .withContext(field)
          .toEqual(jasmine.objectContaining({ required: true }));
        expect(component.form.get(field)?.touched).withContext(field).toBeTrue();
      });
    });

    it('refuses what the API would', () => {
      fill({ name: 'x'.repeat(101), email: 'ana', username: 'x'.repeat(51), password: '1234567' });

      expect(Object.keys(errorsOf('name') ?? {})).toEqual(['maxlength']);
      expect(Object.keys(errorsOf('email') ?? {})).toEqual(['email']);
      expect(Object.keys(errorsOf('username') ?? {})).toEqual(['maxlength']);
      expect(Object.keys(errorsOf('password') ?? {})).toEqual(['minlength']);
    });

    it('refuses what would create an account that cannot be used', () => {
      fill({ username: 'ana:souza', password: 'ç'.repeat(40) });

      expect(errorsOf('username')).toEqual({ colon: true });
      // 40 characters, 80 bytes: BCrypt takes 72
      expect(errorsOf('password')).toEqual({ maxBytes: { max: 72 } });
    });
  });

  describe('creating the account', () => {
    it('sends the trimmed data, the password as typed, and signs in with it', () => {
      fill({ name: ' Ana Souza ', username: ' ana ', password: ' segredo123 ' });

      component.save();
      expect(users.signUp).toHaveBeenCalledOnceWith({
        name: 'Ana Souza',
        email: 'ana@exemplo.com',
        username: 'ana',
        password: ' segredo123 '
      });
      expect(users.login).not.toHaveBeenCalled();

      signedUp.next(ana);
      expect(users.login).toHaveBeenCalledOnceWith(
        jasmine.objectContaining({ username: 'ana', password: ' segredo123 ' })
      );

      loggedIn.next(ana);
      expect(router.navigateByUrl).toHaveBeenCalledOnceWith('/');
    });

    it('goes to the page that asked for the login', () => {
      component = create('/catalog');
      fill();

      component.save();
      signedUp.next(ana);
      loggedIn.next(ana);

      expect(router.navigateByUrl).toHaveBeenCalledOnceWith('/catalog');
    });

    it('is one request on a double click, also while it signs in', () => {
      fill();

      component.save();
      component.save();
      signedUp.next(ana);
      component.save();

      expect(users.signUp).toHaveBeenCalledTimes(1);
    });

    it('moves to the login page when the account was created but the login failed', () => {
      fill();
      component.save();
      signedUp.next(ana);
      loggedIn.error({ status: 0 });

      expect(snackBar.show).toHaveBeenCalledOnceWith(jasmine.stringContaining('Conta criada'));
      expect(router.navigate).toHaveBeenCalledOnceWith(['/login'], { queryParamsHandling: 'preserve' });
      // sending the form again would say that the username is taken, by the account just created
      expect(component.saving).toBeTrue();
    });
  });

  describe('when the account is refused', () => {
    it('says that the username or the e-mail is in use, as the API does not tell which', () => {
      fill();
      component.save();
      signedUp.error({ status: 409 });

      expect(component.error).toContain('usuário ou e-mail já está em uso');
      expect(component.form.valid).toBeTrue();
      expect(component.saving).toBeFalse();
    });

    it('shows on the field what the API refused, and takes another try', () => {
      fill();
      component.save();
      signedUp.error({ status: 400, error: { errorList: [{ field: 'email', message: 'deve ser um e-mail' }] } });
      expect(errorsOf('email')).toEqual({ server: 'deve ser um e-mail' });

      users.signUp.and.returnValue(new Subject<User>());
      fill({ email: 'ana@exemplo.com.br' });
      component.save();
      expect(users.signUp).toHaveBeenCalledTimes(2);
      expect(component.error).toBeUndefined();
    });
  });

  it('does not sign in someone who left the page, but says that the account exists', () => {
    fill();
    component.save();
    component.ngOnDestroy();
    signedUp.next(ana);

    expect(users.login).not.toHaveBeenCalled();
    expect(snackBar.show).toHaveBeenCalledOnceWith(jasmine.stringContaining('Conta criada'));
    expect(router.navigate).not.toHaveBeenCalled();
  });
});
