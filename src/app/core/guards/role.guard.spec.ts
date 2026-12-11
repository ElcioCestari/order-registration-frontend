import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { Role } from '../model/role';
import { AuthService } from '../services/auth.service';
import { SnackbarService } from '../services/snackbar.service';
import { RoleGuard } from './role.guard';

/** The guard only reads `data.roles` from the route and `url` from the state. */
function route(roles?: Role[]): ActivatedRouteSnapshot {
  return { data: roles ? { roles } : {} } as unknown as ActivatedRouteSnapshot;
}
const state = { url: '/user/list' } as RouterStateSnapshot;

describe('RoleGuard', () => {
  let guard: RoleGuard;
  let auth: AuthService;
  let router: Router;
  let snackBar: jasmine.SpyObj<SnackbarService>;

  beforeEach(() => {
    sessionStorage.clear();
    snackBar = jasmine.createSpyObj<SnackbarService>('SnackbarService', ['show']);
    TestBed.configureTestingModule({
      // real Router: the guard builds its redirects with it, and we compare the resulting URLs
      imports: [RouterTestingModule],
      providers: [{ provide: SnackbarService, useValue: snackBar }]
    });
    guard = TestBed.inject(RoleGuard);
    auth = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
  });

  afterEach(() => sessionStorage.clear());

  function login(...authorities: Role[]): void {
    auth.start({ username: 'ana', authorities, authHeader: 'Basic abc' });
  }

  /** Turns the guard's answer into something readable in an assertion: true or the redirect URL. */
  function outcome(result: boolean | UrlTree): boolean | string {
    return result instanceof UrlTree ? router.serializeUrl(result) : result;
  }

  it('sends a logged-out user to the login page, keeping where they wanted to go', () => {
    const result = guard.canActivate(route([Role.ADMIN]), state);

    expect(outcome(result)).toBe('/user/sign?returnUrl=%2Fuser%2Flist');
    expect(snackBar.show).toHaveBeenCalledOnceWith('Faça login para continuar', false);
  });

  it('asks a logged-out user to log in even when the route needs no role', () => {
    expect(outcome(guard.canActivate(route(), state))).toBe('/user/sign?returnUrl=%2Fuser%2Flist');
  });

  it('lets in a user holding one of the roles', () => {
    login(Role.CUSTOMER);

    expect(outcome(guard.canActivate(route([Role.CUSTOMER, Role.ADMIN]), state))).toBeTrue();
    expect(snackBar.show).not.toHaveBeenCalled();
  });

  it('lets in any logged-in user when the route needs no role', () => {
    login(Role.CUSTOMER);

    expect(outcome(guard.canActivate(route(), state))).toBeTrue();
  });

  it('sends a user without the role to the home page', () => {
    login(Role.CUSTOMER);

    const result = guard.canActivate(route([Role.ADMIN]), state);

    expect(outcome(result)).toBe('/');
    expect(snackBar.show).toHaveBeenCalledOnceWith('Você não tem permissão para acessar esta página', false);
  });

  it('applies the same rules to child routes', () => {
    login(Role.CUSTOMER);

    expect(outcome(guard.canActivateChild(route([Role.ADMIN]), state))).toBe('/');
    expect(outcome(guard.canActivateChild(route([Role.CUSTOMER]), state))).toBeTrue();
  });
});
