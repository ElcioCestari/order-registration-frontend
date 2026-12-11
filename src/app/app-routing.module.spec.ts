import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { routes } from './app-routing.module';
import { NotFoundComponent } from './core/not-found/not-found.component';
import { Role } from './core/model/role';
import { AuthService } from './core/services/auth.service';
import { SnackbarService } from './core/services/snackbar.service';

describe('App routes', () => {
  let router: Router;

  beforeEach(() => {
    sessionStorage.clear();
    // no <router-outlet> here: the router matches and guards routes without creating the components
    TestBed.configureTestingModule({
      imports: [RouterTestingModule.withRoutes(routes)],
      // the guard's messages need Angular Material, which is not loaded here
      providers: [{ provide: SnackbarService, useValue: jasmine.createSpyObj('SnackbarService', ['show']) }]
    });
    router = TestBed.inject(Router);
    TestBed.inject(AuthService).start({ username: 'ana', authorities: [Role.ADMIN], authHeader: 'Basic x' });
  });

  afterEach(() => sessionStorage.clear());

  /** The component of the deepest route the URL ended up on. */
  function routedComponent(): unknown {
    let route = router.routerState.snapshot.root;
    while (route.firstChild) {
      route = route.firstChild;
    }
    return route.component;
  }

  it('sends /products, an old link, to the product list (B11)', fakeAsync(() => {
    router.navigateByUrl('/products');
    tick();

    expect(router.url).toBe('/products/list');
  }));

  it('sends /user, the sidebar link of the users section, to the user list', fakeAsync(() => {
    router.navigateByUrl('/user');
    tick();

    expect(router.url).toBe('/user/list');
  }));

  it('shows a "not found" page for an unknown URL instead of a blank screen (B11)', fakeAsync(() => {
    router.navigateByUrl('/does/not/exist');
    tick();

    expect(router.url).toBe('/does/not/exist');
    expect(routedComponent()).toBe(NotFoundComponent);
  }));

  it('still guards the known routes', fakeAsync(() => {
    TestBed.inject(AuthService).end();

    router.navigateByUrl('/user/list');
    tick();

    expect(router.url).toBe('/user/sign?returnUrl=%2Fuser%2Flist');
  }));
});
