import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { Role } from '../../../core/model/role';
import { UserSystem } from '../../../core/model/user-system';
import { AuthService } from '../../../core/services/auth.service';
import { UserService } from '../../service/user.service';
import { UserLoginComponent } from './user-login.component';

describe('UserLoginComponent', () => {
  let answer: Subject<UserSystem>;
  let users: jasmine.SpyObj<UserService>;
  let router: jasmine.SpyObj<Router>;
  let auth: AuthService;

  beforeEach(() => {
    sessionStorage.clear();
    answer = new Subject<UserSystem>();
    users = jasmine.createSpyObj<UserService>('UserService', { login: answer });
    router = jasmine.createSpyObj<Router>('Router', ['navigateByUrl']);
    auth = new AuthService();
  });

  afterEach(() => sessionStorage.clear());

  function create(returnUrl?: string): UserLoginComponent {
    const route = {
      snapshot: { queryParamMap: convertToParamMap(returnUrl ? { returnUrl } : {}) }
    } as unknown as ActivatedRoute;
    const component = new UserLoginComponent(users, router, route, auth);
    component.username = 'ana';
    component.password = 'secret123';
    return component;
  }

  it('signs in once however many times "Entrar" is pressed while it is pending', () => {
    const component = create();

    component.login();
    component.login();

    expect(users.login).toHaveBeenCalledTimes(1);
  });

  it('goes back to the page that asked for the login', () => {
    const component = create('/products/list');

    component.login();
    answer.next({ username: 'ana', password: '', authorities: [Role.ADMIN] });

    expect(router.navigateByUrl).toHaveBeenCalledOnceWith('/products/list');
  });

  it('says on the card what went wrong, and lets you try again', () => {
    const component = create();

    component.login();
    answer.error({ status: 401 });

    expect(component.error).toBe('Usuário ou senha incorretos.');
    expect(component.loggingIn).toBeFalse();
  });

  it('tells a dead server apart from a wrong password (B17)', () => {
    const component = create();

    component.login();
    answer.error({ status: 0 });

    expect(component.error).toBe('Sem conexão com o servidor. Tente novamente em instantes.');
  });

  describe('when already signed in (B19)', () => {
    beforeEach(() => auth.start({ username: 'bia', authorities: [Role.CUSTOMER], authHeader: 'Basic x' }));

    it('says who is signed in instead of showing the form over that session', () => {
      expect(create().signedInAs).toBe('bia');
    });

    it('continues as that user, to where the login was asked from', () => {
      create('/products/list').continueSignedIn();

      expect(router.navigateByUrl).toHaveBeenCalledOnceWith('/products/list');
    });

    it('signs out first to enter with another account', () => {
      const component = create();

      component.switchAccount();

      expect(auth.session).toBeNull();
      expect(component.signedInAs).toBeNull();
    });
  });
});
