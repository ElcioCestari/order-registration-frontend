import { MatLegacyDialog as MatDialog, MatLegacyDialogRef as MatDialogRef } from '@angular/material/legacy-dialog';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { Role } from '../../../../core/model/role';
import { User } from '../../../../core/model/user';
import { AuthService } from '../../../../core/services/auth.service';
import { SnackbarService } from '../../../../core/services/snackbar.service';
import { basicAuthHeader, UserService } from '../../../../core/api/user.service';
import { UserUpdateComponent } from './user-update.component';

describe('UserUpdateComponent', () => {
  const ana: User = { id: 'u0', username: 'ana', authorities: [Role.ADMIN] };
  const bia: User = { id: 'u1', username: 'bia', authorities: [Role.CUSTOMER] };
  const caio: User = { id: 'u2', username: 'caio', authorities: [Role.ADMIN] };
  let updated: Subject<User>;
  let refreshed: Subject<User>;
  let allUsers: Subject<User[]>;
  let choice: Subject<unknown>;
  let users: jasmine.SpyObj<UserService>;
  let dialog: jasmine.SpyObj<MatDialog>;
  let snackBar: jasmine.SpyObj<SnackbarService>;
  let router: jasmine.SpyObj<Router>;
  let auth: AuthService;

  beforeEach(() => {
    sessionStorage.clear();
    updated = new Subject<User>();
    refreshed = new Subject<User>();
    allUsers = new Subject<User[]>();
    choice = new Subject<unknown>();
    users = jasmine.createSpyObj<UserService>('UserService', ['readById', 'update', 'refreshSession', 'read']);
    users.update.and.returnValue(updated);
    users.refreshSession.and.returnValue(refreshed);
    users.read.and.returnValue(allUsers);
    dialog = jasmine.createSpyObj<MatDialog>('MatDialog', {
      open: { afterClosed: () => choice } as unknown as MatDialogRef<unknown>,
      closeAll: undefined
    });
    snackBar = jasmine.createSpyObj<SnackbarService>('SnackbarService', ['show', 'showError']);
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    router.navigate.and.resolveTo(true);
    auth = new AuthService();
    auth.start({ username: 'ana', authorities: [Role.ADMIN], authHeader: basicAuthHeader('ana', 'old') });
  });

  afterEach(() => sessionStorage.clear());

  /** Opens the edit screen of `user`, as the route /admin/users/:id/edit does. */
  function editing(user: User): UserUpdateComponent {
    users.readById.and.returnValue(of(user));
    const route = { snapshot: { paramMap: convertToParamMap({ id: user.id }) } } as unknown as ActivatedRoute;
    const component = new UserUpdateComponent(route, users, snackBar, router, auth, dialog);
    component.ngOnInit();
    return component;
  }

  describe('loading (B18)', () => {
    it('shows the form once the user arrived', () => {
      const component = editing(bia);

      expect(component.loaded).toBeTrue();
      expect(component.username).toBe('bia');
      expect(component.user.authorities).toEqual([Role.CUSTOMER]);
    });

    it('shows an error with a retry instead of an empty form when the user cannot be loaded', () => {
      users.readById.and.returnValue(throwError(() => ({ status: 404 })));
      const route = { snapshot: { paramMap: convertToParamMap({ id: 'u9' }) } } as unknown as ActivatedRoute;
      const component = new UserUpdateComponent(route, users, snackBar, router, auth, dialog);

      component.ngOnInit();
      expect(component.loaded).toBeFalse();
      expect(component.loadError).toBeTrue();

      users.readById.and.returnValue(of(bia));
      component.retry();
      expect(component.loadError).toBeFalse();
      expect(component.loaded).toBeTrue();
    });
  });

  describe('another user', () => {
    it('saves and goes back to the list, leaving your session alone', () => {
      const component = editing(bia);
      component.user.password = 'new';

      component.save();
      expect(users.update).toHaveBeenCalledOnceWith('u1', { password: 'new', authorities: [Role.CUSTOMER] });
      updated.next(bia);

      expect(users.refreshSession).not.toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalledOnceWith(['/admin/users']);
    });
  });

  describe('leaving the page while it saves', () => {
    it('does not pull the user back to the list', () => {
      const component = editing(bia);
      component.save();
      component.ngOnDestroy();
      updated.next(bia);

      expect(snackBar.show).toHaveBeenCalledOnceWith('Usuário atualizado!');
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('still renews your own session: the old password is already refused', () => {
      const component = editing(ana);
      component.user.password = 'new';
      component.save();
      component.ngOnDestroy();
      updated.next(ana);

      expect(users.refreshSession).toHaveBeenCalledOnceWith(basicAuthHeader('ana', 'new'));
      refreshed.next({ ...ana });
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('opens no confirmation on the next page, and saves nothing', () => {
      const component = editing(ana);
      component.user.authorities = [Role.CUSTOMER];
      component.save();
      component.ngOnDestroy();
      allUsers.next([ana, bia, caio]);

      expect(dialog.open).not.toHaveBeenCalled();
      expect(users.update).not.toHaveBeenCalled();
    });
  });

  describe('your own account (B2)', () => {
    it('signs in again with the new password, so the next request is not a 401', () => {
      const component = editing(ana);
      component.user.password = 'new';

      component.save();
      updated.next(bia);

      expect(users.refreshSession).toHaveBeenCalledOnceWith(basicAuthHeader('ana', 'new'));
      refreshed.next({ ...ana });
      expect(router.navigate).toHaveBeenCalledOnceWith(['/admin/users']);
    });

    it('reads your roles again with the same password when it was left blank', () => {
      const component = editing(ana);
      component.user.authorities = [Role.ADMIN, Role.CUSTOMER];

      component.save();
      updated.next(bia);

      expect(users.refreshSession).toHaveBeenCalledOnceWith(undefined);
    });

    it('signs you out and asks for a new login when the session cannot be refreshed', () => {
      const component = editing(ana);
      component.user.password = 'new';

      component.save();
      updated.next(bia);
      refreshed.error({ status: 401 });

      expect(auth.session).toBeNull();
      expect(router.navigate).toHaveBeenCalledOnceWith(['/login']);
    });

    describe('removing your own ADMIN role', () => {
      it('is refused when you are the only ADMIN', () => {
        const component = editing(ana);
        component.user.authorities = [Role.CUSTOMER];

        component.save();
        allUsers.next([ana, bia]);

        expect(dialog.open).not.toHaveBeenCalled();
        expect(users.update).not.toHaveBeenCalled();
        expect(snackBar.show).toHaveBeenCalledOnceWith(jasmine.stringContaining('único administrador'), false);
        expect(component.saving).toBeFalse();
      });

      it('asks first, then leaves the admin screens you can no longer open', () => {
        const component = editing(ana);
        component.user.authorities = [Role.CUSTOMER];

        component.save();
        allUsers.next([ana, bia, caio]);
        expect(dialog.open).toHaveBeenCalledTimes(1);
        expect(users.update).not.toHaveBeenCalled();

        choice.next(true);
        updated.next(bia);
        // the API's answer says which roles you have now
        refreshed.next({ ...ana, authorities: [Role.CUSTOMER] });

        expect(router.navigate).toHaveBeenCalledOnceWith(['/']);
      });

      it('saves nothing when the confirmation is cancelled', () => {
        const component = editing(ana);
        component.user.authorities = [Role.CUSTOMER];

        component.save();
        allUsers.next([ana, bia, caio]);
        choice.next(false);

        expect(users.update).not.toHaveBeenCalled();
        expect(component.saving).toBeFalse();
      });
    });
  });
});
