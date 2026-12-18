import {
  HTTP_INTERCEPTORS,
  HttpClient,
  HttpErrorResponse,
  provideHttpClient,
  withInterceptorsFromDi,
  withXhr
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { Role } from '../model/role';
import { AuthInterceptorService } from './auth-interceptor.service';
import { AuthService } from './auth.service';
import { SnackbarService } from './snackbar.service';

const API = environment.apiUrl;
const SESSION = { username: 'ana', authorities: [Role.ADMIN], authHeader: 'Basic YW5hOnNlY3JldA==' };

describe('AuthInterceptorService', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let auth: AuthService;
  let snackBar: jasmine.SpyObj<SnackbarService>;
  let router: jasmine.SpyObj<Router>;

  beforeEach(() => {
    sessionStorage.clear();
    snackBar = jasmine.createSpyObj<SnackbarService>('SnackbarService', ['show']);
    // `url` is the page the user is on when the request fails
    router = jasmine.createSpyObj<Router>('Router', ['navigate'], { url: '/admin/products' });

    TestBed.configureTestingModule({
      imports: [],
      providers: [
        // registered as in AppModule, so the requests go through the real interceptor chain
        { provide: HTTP_INTERCEPTORS, useClass: AuthInterceptorService, multi: true },
        { provide: SnackbarService, useValue: snackBar },
        { provide: Router, useValue: router },
        provideHttpClient(withXhr(), withInterceptorsFromDi()),
        provideHttpClientTesting()
      ]
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
  });

  // fails the test if a request was made but not expected (or expected but not made)
  afterEach(() => {
    backend.verify();
    sessionStorage.clear();
  });

  /** Sends a GET and returns the error the caller receives, if any. */
  function get(url: string): { error?: HttpErrorResponse } {
    const result: { error?: HttpErrorResponse } = {};
    http.get(url).subscribe({ error: error => (result.error = error) });
    return result;
  }

  describe('credentials', () => {
    it('adds the session credentials to API requests', () => {
      auth.start(SESSION);

      get(`${API}/products`);

      const req = backend.expectOne(`${API}/products`);
      expect(req.request.headers.get('Authorization')).toBe(SESSION.authHeader);
      req.flush([]);
    });

    it('never sends the credentials to another host', () => {
      auth.start(SESSION);

      get('https://example.com/image.png');

      const req = backend.expectOne('https://example.com/image.png');
      expect(req.request.headers.has('Authorization')).toBeFalse();
      req.flush(null);
    });

    // Hosts that start with the same characters as the API URL but are other servers
    const lookalikes = [
      `${API}.evil.com/products`, // http://localhost:8080.evil.com: another domain
      `${API}@evil.com/products` // http://localhost:8080@evil.com: "localhost:8080" is a user name, the host is evil.com
    ];
    lookalikes.forEach(url => {
      it(`never sends the credentials to a host that only looks like the API (${url})`, () => {
        auth.start(SESSION);

        get(url);

        const req = backend.expectOne(url);
        expect(req.request.headers.has('Authorization')).toBeFalse();
        req.flush(null);
      });
    });

    it('sends no credentials when logged out', () => {
      get(`${API}/products`);

      const req = backend.expectOne(`${API}/products`);
      expect(req.request.headers.has('Authorization')).toBeFalse();
      req.flush([]);
    });

    it('keeps an Authorization header set by the caller (login with new credentials)', () => {
      auth.start(SESSION);

      http.post(`${API}/users/login`, {}, { headers: { Authorization: 'Basic other' } }).subscribe();

      const req = backend.expectOne(`${API}/users/login`);
      expect(req.request.headers.get('Authorization')).toBe('Basic other');
      req.flush({});
    });
  });

  describe('401 Unauthorized', () => {
    it('ends the session and sends the user to the login page, back to the current page afterwards', () => {
      auth.start(SESSION);

      const result = get(`${API}/products`);
      backend.expectOne(`${API}/products`).flush(null, { status: 401, statusText: 'Unauthorized' });

      expect(auth.session).toBeNull();
      expect(snackBar.show).toHaveBeenCalledOnceWith('Sua sessão não é mais válida, faça login novamente', false);
      expect(router.navigate).toHaveBeenCalledOnceWith(['/login'], {
        queryParams: { returnUrl: '/admin/products' }
      });
      // the interceptor only reacts: the caller still receives the error
      expect(result.error?.status).toBe(401);
    });

    it('speaks and navigates once when several requests fail together (B16)', () => {
      auth.start(SESSION);

      const products = get(`${API}/admin/products`);
      const stock = get(`${API}/admin/inventory`);
      [`${API}/admin/products`, `${API}/admin/inventory`].forEach(url =>
        backend.expectOne(url).flush(null, { status: 401, statusText: 'Unauthorized' })
      );

      expect(snackBar.show).toHaveBeenCalledTimes(1);
      expect(router.navigate).toHaveBeenCalledTimes(1);
      // both callers still learn that their request failed
      expect(products.error?.status).toBe(401);
      expect(stock.error?.status).toBe(401);
    });

    it('keeps a newer session when a request sent with the old credentials fails late', () => {
      auth.start(SESSION);
      get(`${API}/products`);
      const renewed = { ...SESSION, authHeader: 'Basic new' };
      auth.start(renewed);

      backend.expectOne(`${API}/products`).flush(null, { status: 401, statusText: 'Unauthorized' });

      expect(auth.session).toEqual(renewed);
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('leaves a failed login to the login screen (wrong password is not an expired session)', () => {
      auth.start(SESSION);

      http.post(`${API}/users/login`, {}).subscribe({ error: () => undefined });
      backend.expectOne(`${API}/users/login`).flush(null, { status: 401, statusText: 'Unauthorized' });

      expect(auth.session).toEqual(SESSION);
      expect(snackBar.show).not.toHaveBeenCalled();
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('ignores a 401 from another host', () => {
      auth.start(SESSION);

      get('https://example.com/data');
      backend.expectOne('https://example.com/data').flush(null, { status: 401, statusText: 'Unauthorized' });

      expect(auth.session).toEqual(SESSION);
      expect(router.navigate).not.toHaveBeenCalled();
    });
  });

  describe('403 Forbidden', () => {
    it('tells the user they lack permission and keeps the session', () => {
      auth.start(SESSION);

      const result = get(`${API}/users`);
      backend.expectOne(`${API}/users`).flush(null, { status: 403, statusText: 'Forbidden' });

      expect(auth.session).toEqual(SESSION);
      expect(snackBar.show).toHaveBeenCalledOnceWith('Você não tem permissão para esta operação', false);
      expect(router.navigate).not.toHaveBeenCalled();
      expect(result.error?.status).toBe(403);
    });
  });

  describe('other errors', () => {
    it('passes them to the caller untouched', () => {
      auth.start(SESSION);

      const result = get(`${API}/products`);
      backend.expectOne(`${API}/products`).flush(null, { status: 500, statusText: 'Server Error' });

      expect(auth.session).toEqual(SESSION);
      expect(snackBar.show).not.toHaveBeenCalled();
      expect(result.error?.status).toBe(500);
    });
  });
});
