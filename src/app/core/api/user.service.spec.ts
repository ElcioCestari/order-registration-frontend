import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { Role } from '../model/role';
import { AuthService } from '../services/auth.service';
import { basicAuthHeader, UserService } from './user.service';
import { provideHttpClient, withInterceptorsFromDi, withXhr } from '@angular/common/http';

const LOGIN_URL = `${environment.apiUrl}/users/login`;

describe('basicAuthHeader', () => {
  /** What the API does: Base64 to bytes, bytes to text as UTF-8. */
  function decoded(header: string): string {
    const bytes = Uint8Array.from(atob(header.replace('Basic ', '')), char => char.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  it('is plain Base64 for ASCII', () => {
    expect(basicAuthHeader('ana', 'secret')).toBe(`Basic ${btoa('ana:secret')}`);
  });

  it('reaches the API intact with accents, symbols and emoji', () => {
    expect(decoded(basicAuthHeader('joão', 'coração€🔑'))).toBe('joão:coração€🔑');
  });
});

describe('UserService login', () => {
  let service: UserService;
  let backend: HttpTestingController;
  let auth: AuthService;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      imports: [],
      providers: [
        { provide: Router, useValue: jasmine.createSpyObj<Router>('Router', ['navigate']) },
        provideHttpClient(withXhr(), withInterceptorsFromDi()),
        provideHttpClientTesting()
      ]
    });
    service = TestBed.inject(UserService);
    backend = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
  });

  afterEach(() => {
    backend.verify();
    sessionStorage.clear();
  });

  it('sends the credentials only in the Authorization header, never in the body', () => {
    service.login({ username: 'ana', password: 'secret' }).subscribe();

    const req = backend.expectOne(LOGIN_URL);
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Authorization')).toBe(`Basic ${btoa('ana:secret')}`);
    // the API reads only the header; a body with the password would just end up in logs and proxies
    expect(req.request.body).toBeNull();
    req.flush({ username: 'ana', authorities: [Role.ADMIN] });
  });

  it('starts the session with what the API answered', () => {
    service.login({ username: 'ana', password: 'secret' }).subscribe();

    backend.expectOne(LOGIN_URL).flush({ username: 'ana', authorities: [Role.ADMIN] });

    expect(auth.session).toEqual({
      username: 'ana',
      authorities: [Role.ADMIN],
      authHeader: `Basic ${btoa('ana:secret')}`
    });
  });

  it('signs up without signing in: that is a request of its own', () => {
    const request = { username: 'ana', password: 'segredo123', name: 'Ana', email: 'ana@exemplo.com' };
    service.signUp(request).subscribe();

    const req = backend.expectOne(`${environment.apiUrl}/users/sign-up`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(request);
    req.flush({ username: 'ana', authorities: [Role.CUSTOMER] });
    expect(auth.session).toBeNull();
  });

  it('keeps the user logged out when the API refuses the credentials', () => {
    service.login({ username: 'ana', password: 'wrong' }).subscribe({ error: () => undefined });

    backend.expectOne(LOGIN_URL).flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(auth.session).toBeNull();
  });
});

describe('UserService refreshSession', () => {
  const OLD = { username: 'ana', authorities: [Role.ADMIN], authHeader: `Basic ${btoa('ana:old')}` };
  let service: UserService;
  let backend: HttpTestingController;
  let auth: AuthService;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      imports: [],
      providers: [
        { provide: Router, useValue: jasmine.createSpyObj<Router>('Router', ['navigate']) },
        provideHttpClient(withXhr(), withInterceptorsFromDi()),
        provideHttpClientTesting()
      ]
    });
    service = TestBed.inject(UserService);
    backend = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    auth.start(OLD);
  });

  afterEach(() => {
    backend.verify();
    sessionStorage.clear();
  });

  it('reads the roles again with the current credentials', () => {
    service.refreshSession().subscribe();

    const req = backend.expectOne(LOGIN_URL);
    expect(req.request.headers.get('Authorization')).toBe(OLD.authHeader);
    req.flush({ username: 'ana', authorities: [Role.CUSTOMER] });

    expect(auth.session).toEqual({ username: 'ana', authorities: [Role.CUSTOMER], authHeader: OLD.authHeader });
  });

  it('switches to new credentials after the password changed', () => {
    service.refreshSession(basicAuthHeader('ana', 'new')).subscribe();

    const req = backend.expectOne(LOGIN_URL);
    expect(req.request.headers.get('Authorization')).toBe(`Basic ${btoa('ana:new')}`);
    req.flush({ username: 'ana', authorities: [Role.ADMIN] });

    expect(auth.session?.authHeader).toBe(`Basic ${btoa('ana:new')}`);
  });
});
