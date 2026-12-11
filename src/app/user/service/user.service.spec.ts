import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { Role } from '../../core/model/role';
import { AuthService } from '../../core/services/auth.service';
import { basicAuthHeader, UserService } from './user.service';

const LOGIN_URL = `${environment.apiUrl}/users/login`;

describe('UserService login', () => {
  let service: UserService;
  let backend: HttpTestingController;
  let auth: AuthService;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [{ provide: Router, useValue: jasmine.createSpyObj<Router>('Router', ['navigate']) }]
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
    service.login({ username: 'ana', password: 'secret', authorities: [] }).subscribe();

    const req = backend.expectOne(LOGIN_URL);
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Authorization')).toBe(`Basic ${btoa('ana:secret')}`);
    // the API reads only the header; a body with the password would just end up in logs and proxies
    expect(req.request.body).toBeNull();
    req.flush({ username: 'ana', authorities: [Role.ADMIN] });
  });

  it('starts the session with what the API answered', () => {
    service.login({ username: 'ana', password: 'secret', authorities: [] }).subscribe();

    backend.expectOne(LOGIN_URL).flush({ username: 'ana', authorities: [Role.ADMIN] });

    expect(auth.session).toEqual({
      username: 'ana',
      authorities: [Role.ADMIN],
      authHeader: `Basic ${btoa('ana:secret')}`
    });
  });

  it('keeps the user logged out when the API refuses the credentials', () => {
    service.login({ username: 'ana', password: 'wrong', authorities: [] }).subscribe({ error: () => undefined });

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
      imports: [HttpClientTestingModule],
      providers: [{ provide: Router, useValue: jasmine.createSpyObj<Router>('Router', ['navigate']) }]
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
