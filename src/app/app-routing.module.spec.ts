import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRouteSnapshot, Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { routes } from './app-routing.module';
import { NotFoundComponent } from './core/not-found/not-found.component';
import { Role } from './core/model/role';
import { AuthService } from './core/services/auth.service';
import { SnackbarService } from './core/services/snackbar.service';
import { ProductListComponent } from './features/admin/products/product-list/product-list.component';
import { ProductUpdateComponent } from './features/admin/products/product-update/product-update.component';
import { SignUpComponent } from './features/auth/sign-up/sign-up.component';
import { UserLoginComponent } from './features/auth/user-login/user-login.component';
import { CartComponent } from './features/cart/cart/cart.component';
import { CatalogComponent } from './features/catalog/catalog/catalog.component';
import { OrderComponent } from './features/orders/order/order.component';
import { UserUpdateComponent } from './features/admin/users/user-update/user-update.component';
import { provideHttpClient, withInterceptorsFromDi, withXhr } from '@angular/common/http';

describe('App routes', () => {
  let router: Router;
  let snackBar: jasmine.SpyObj<SnackbarService>;
  let adminDownloads: number;

  beforeEach(() => {
    sessionStorage.clear();
    snackBar = jasmine.createSpyObj<SnackbarService>('SnackbarService', ['show']);
    adminDownloads = 0;
    const counted = routes.map(route => {
      const load = route.loadChildren;
      return route.path === 'admin' && typeof load === 'function'
        ? { ...route, loadChildren: () => (adminDownloads++, load()) }
        : route;
    });
    // no <router-outlet> here: the router loads, matches and guards without creating the components
    TestBed.configureTestingModule({
      imports: [RouterTestingModule.withRoutes(counted), NoopAnimationsModule],
      providers: [
        { provide: SnackbarService, useValue: snackBar },
        provideHttpClient(withXhr(), withInterceptorsFromDi()),
        provideHttpClientTesting()
      ]
    });
    router = TestBed.inject(Router);
  });

  afterEach(() => sessionStorage.clear());

  function signIn(...authorities: Role[]): void {
    TestBed.inject(AuthService).start({ username: 'ana', authorities, authHeader: 'Basic x' });
  }

  /** The deepest route the URL ended up on: the page on screen. */
  function page(): ActivatedRouteSnapshot {
    let route = router.routerState.snapshot.root;
    while (route.firstChild) {
      route = route.firstChild;
    }
    return route;
  }

  // async/await and not fakeAsync: the lazy modules load for real, which fake time cannot advance
  describe('pages', () => {
    it('opens the login for a visitor, without the shell around it', async () => {
      await router.navigateByUrl('/login');

      expect(page().component).toBe(UserLoginComponent);
      // set on the lazy route, read by the shell on the page inside it
      expect(page().data['bare']).toBeTrue();
    });

    it('opens the sign-up for a visitor, without the shell around it', async () => {
      await router.navigateByUrl('/sign-up?returnUrl=%2Fcatalog');

      expect(page().component).toBe(SignUpComponent);
      expect(page().data['bare']).toBeTrue();
      expect(page().queryParamMap.get('returnUrl')).toBe('/catalog');
    });

    it('shows the catalog and the management as pages of their own, both to an ADMIN', async () => {
      signIn(Role.ADMIN);

      await router.navigateByUrl('/catalog');
      expect(page().component).toBe(CatalogComponent);

      await router.navigateByUrl('/admin/products');
      expect(page().component).toBe(ProductListComponent);
    });

    it('opens the edit pages with the id', async () => {
      signIn(Role.ADMIN);

      await router.navigateByUrl('/admin/products/p1/edit');
      expect(page().component).toBe(ProductUpdateComponent);
      expect(page().paramMap.get('id')).toBe('p1');

      await router.navigateByUrl('/admin/users/u1/edit');
      expect(page().component).toBe(UserUpdateComponent);
      expect(page().paramMap.get('id')).toBe('u1');
    });

    it('shows a "not found" page for an unknown URL instead of a blank screen (B11)', async () => {
      await router.navigateByUrl('/does/not/exist');

      expect(router.url).toBe('/does/not/exist');
      expect(page().component).toBe(NotFoundComponent);
    });
  });

  describe('guards', () => {
    it('sends a visitor to the login and remembers the page, without downloading the admin', async () => {
      await router.navigateByUrl('/admin/users/u1/edit?tab=1');

      expect(router.url).toBe('/login?returnUrl=%2Fadmin%2Fusers%2Fu1%2Fedit%3Ftab%3D1');
      expect(adminDownloads).toBe(0);
      expect(snackBar.show).toHaveBeenCalledTimes(1);
    });

    it('sends a visitor from the catalog to the login', async () => {
      await router.navigateByUrl('/catalog');

      expect(router.url).toBe('/login?returnUrl=%2Fcatalog');
    });

    it('sends a signed-in user from the sign-up to the login, which offers to switch accounts', async () => {
      signIn(Role.CUSTOMER);

      await router.navigateByUrl('/sign-up?returnUrl=%2Fcatalog');

      expect(router.url).toBe('/login?returnUrl=%2Fcatalog');
    });

    it('opens the cart for a customer only: an ADMIN does not buy', async () => {
      signIn(Role.CUSTOMER);
      await router.navigateByUrl('/cart');
      expect(page().component).toBe(CartComponent);

      await router.navigateByUrl('/login');
      signIn(Role.ADMIN);
      await router.navigateByUrl('/cart');
      expect(router.url).toBe('/');
    });

    it('opens an order for a customer only', async () => {
      signIn(Role.CUSTOMER);
      await router.navigateByUrl('/orders/o1');
      expect(page().component).toBe(OrderComponent);
      expect(page().paramMap.get('id')).toBe('o1');

      await router.navigateByUrl('/login');
      signIn(Role.ADMIN);
      await router.navigateByUrl('/orders/o1');
      expect(router.url).toBe('/');
    });

    it('keeps a customer out of the admin', async () => {
      signIn(Role.CUSTOMER);

      await router.navigateByUrl('/admin/products');

      expect(router.url).toBe('/');
      expect(adminDownloads).toBe(0);
    });

    it('asks again after the admin was downloaded: someone else may be signed in', async () => {
      signIn(Role.ADMIN);
      await router.navigateByUrl('/admin/products');
      expect(adminDownloads).toBe(1);
      signIn(Role.CUSTOMER);

      await router.navigateByUrl('/admin/users');

      expect(router.url).toBe('/');
    });
  });

  describe('old addresses', () => {
    const moved: [string, string][] = [
      ['/products', '/admin/products'],
      ['/products/list', '/admin/products'],
      ['/products/create', '/admin/products/new'],
      ['/products/update/p1', '/admin/products/p1/edit'],
      ['/user', '/admin/users'],
      ['/user/list', '/admin/users'],
      ['/user/create', '/admin/users/new'],
      ['/user/update/u1', '/admin/users/u1/edit'],
      ['/admin', '/admin/products']
    ];
    moved.forEach(([from, to]) => {
      it(`${from} leads an ADMIN to ${to}`, async () => {
        signIn(Role.ADMIN);

        await router.navigateByUrl(from);

        expect(router.url).toBe(to);
      });
    });

    it('/products/list leads a customer to the catalog', async () => {
      signIn(Role.CUSTOMER);

      await router.navigateByUrl('/products/list');

      expect(router.url).toBe('/catalog');
    });

    it('/products/list asks a visitor to log in first: only then is the profile known', async () => {
      await router.navigateByUrl('/products/list');

      expect(router.url).toBe('/login?returnUrl=%2Fproducts%2Flist');
    });

    it('/user/sign keeps the page to go back to', async () => {
      await router.navigateByUrl('/user/sign?returnUrl=%2Fcatalog');

      expect(router.url).toBe('/login?returnUrl=%2Fcatalog');
    });
  });
});
