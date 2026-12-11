import { Role } from '../model/role';
import { AuthService, Session } from './auth.service';

const admin: Session = { username: 'ana', authorities: [Role.ADMIN], authHeader: 'Basic YW5hOnNlY3JldA==' };
const customer: Session = { username: 'bia', authorities: [Role.CUSTOMER], authHeader: 'Basic YmlhOnNlY3JldA==' };

/** Collects every value the observable emits; BehaviorSubject emits synchronously, so no async is needed. */
function record<T>(subscribe: (next: (value: T) => void) => void): T[] {
  const values: T[] = [];
  subscribe(value => values.push(value));
  return values;
}

describe('AuthService', () => {
  // AuthService has no dependencies, so a plain `new` is enough: no TestBed needed
  beforeEach(() => sessionStorage.clear());
  afterEach(() => sessionStorage.clear());

  describe('without a stored session', () => {
    it('starts logged out', () => {
      const auth = new AuthService();

      expect(auth.session).toBeNull();
      expect(record<boolean>(next => auth.isLoggedIn$.subscribe(next))).toEqual([false]);
      expect(record<boolean>(next => auth.isAdmin$.subscribe(next))).toEqual([false]);
    });
  });

  describe('restoring a session after a page reload', () => {
    it('reads the session saved by a previous start()', () => {
      new AuthService().start(admin);

      const reloaded = new AuthService();

      expect(reloaded.session).toEqual(admin);
    });

    it('ignores a partial session (credentials missing)', () => {
      sessionStorage.setItem('username', 'ana');
      sessionStorage.setItem('authorities', 'ADMIN');

      expect(new AuthService().session).toBeNull();
    });

    it('restores a session without authorities as an empty list', () => {
      sessionStorage.setItem('username', 'ana');
      sessionStorage.setItem('auth', 'Basic abc');

      expect(new AuthService().session?.authorities).toEqual([]);
    });
  });

  describe('start()', () => {
    it('stores the session and notifies the subscribers', () => {
      const auth = new AuthService();
      const loggedIn = record<boolean>(next => auth.isLoggedIn$.subscribe(next));
      const isAdmin = record<boolean>(next => auth.isAdmin$.subscribe(next));

      auth.start(admin);

      expect(auth.session).toEqual(admin);
      expect(sessionStorage.getItem('auth')).toBe(admin.authHeader);
      expect(loggedIn).toEqual([false, true]);
      expect(isAdmin).toEqual([false, true]);
    });

    it('does not flag a customer as admin', () => {
      const auth = new AuthService();

      auth.start(customer);

      expect(record<boolean>(next => auth.isAdmin$.subscribe(next))).toEqual([false]);
    });
  });

  describe('end()', () => {
    it('removes the credentials from the storage and notifies the subscribers', () => {
      const auth = new AuthService();
      auth.start(admin);
      const loggedIn = record<boolean>(next => auth.isLoggedIn$.subscribe(next));

      auth.end();

      expect(auth.session).toBeNull();
      expect(sessionStorage.getItem('auth')).toBeNull();
      expect(sessionStorage.getItem('username')).toBeNull();
      expect(sessionStorage.getItem('authorities')).toBeNull();
      expect(loggedIn).toEqual([true, false]);
    });
  });

  describe('hasAnyRole()', () => {
    it('is false when logged out, whatever the roles', () => {
      const auth = new AuthService();

      expect(auth.hasAnyRole([])).toBeFalse();
      expect(auth.hasAnyRole([Role.CUSTOMER])).toBeFalse();
    });

    it('accepts any logged-in user when no role is required', () => {
      const auth = new AuthService();
      auth.start(customer);

      expect(auth.hasAnyRole([])).toBeTrue();
    });

    it('is true when the user holds one of the roles', () => {
      const auth = new AuthService();
      auth.start(customer);

      expect(auth.hasAnyRole([Role.CUSTOMER, Role.ADMIN])).toBeTrue();
    });

    it('is false when the user holds none of the roles', () => {
      const auth = new AuthService();
      auth.start(customer);

      expect(auth.hasAnyRole([Role.ADMIN])).toBeFalse();
    });
  });
});
