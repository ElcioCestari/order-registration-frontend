import { ConfirmData } from '../../../shared/ui/confirm-dialog.component';
import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { Role } from '../../../core/model/role';
import { UserSystem } from '../../../core/model/user-system';
import { AuthService } from '../../../core/services/auth.service';
import { SnackbarService } from '../../../core/services/snackbar.service';
import { UserService } from '../../service/user.service';
import { UserListComponent } from './user-list.component';

describe('UserListComponent', () => {
  const me: UserSystem = { id: 'u0', username: 'ana', password: '', authorities: [Role.ADMIN] };
  const user: UserSystem = { id: 'u1', username: 'bia', password: '', authorities: [Role.CUSTOMER] };
  const otherAdmin: UserSystem = { id: 'u2', username: 'caio', password: '', authorities: [Role.ADMIN] };
  let deleted: Subject<unknown>;
  let choice: Subject<unknown>;
  let users: jasmine.SpyObj<UserService>;
  let dialog: jasmine.SpyObj<MatDialog>;
  let snackBar: jasmine.SpyObj<SnackbarService>;
  let router: jasmine.SpyObj<Router>;
  let auth: AuthService;
  let component: UserListComponent;

  beforeEach(() => {
    sessionStorage.clear();
    deleted = new Subject<unknown>();
    choice = new Subject<unknown>();
    users = jasmine.createSpyObj<UserService>('UserService', { delete: deleted, read: new Subject<UserSystem[]>() });
    dialog = jasmine.createSpyObj<MatDialog>('MatDialog', {
      open: { afterClosed: () => choice } as unknown as MatDialogRef<unknown>
    });
    snackBar = jasmine.createSpyObj<SnackbarService>('SnackbarService', ['show', 'showError']);
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    auth = new AuthService();
    auth.start({ username: 'ana', authorities: [Role.ADMIN], authHeader: 'Basic x' });
    component = new UserListComponent(
      router,
      users,
      snackBar,
      dialog,
      jasmine.createSpyObj<BreakpointObserver>('BreakpointObserver', {
        observe: of({ matches: false } as BreakpointState)
      }),
      auth
    );
  });

  afterEach(() => sessionStorage.clear());

  it('knows which row is the logged-in user', () => {
    expect(component.isMe(me)).toBeTrue();
    expect(component.isMe(user)).toBeFalse();
  });

  describe('loading', () => {
    it('is loading until the users arrive', () => {
      const answer = new Subject<UserSystem[]>();
      users.read.and.returnValue(answer);

      component.ngOnInit();
      expect(component.loading).toBeTrue();

      answer.next([me, user]);
      expect(component.loading).toBeFalse();
      expect(component.list.data).toEqual([me, user]);
    });

    it('shows the error with a retry when the users cannot be loaded', () => {
      users.read.and.returnValue(throwError(() => ({ status: 500 })));
      component.ngOnInit();

      expect(component.loadError).toBeTrue();
      expect(component.loading).toBeFalse();

      users.read.and.returnValue(of([me]));
      component.retry();

      expect(component.loadError).toBeFalse();
      expect(component.list.data).toEqual([me]);
    });
  });

  describe('deleting once', () => {
    it('opens one confirmation on a double click and deletes once', () => {
      component.delete(user);
      component.delete(user);
      expect(dialog.open).toHaveBeenCalledTimes(1);

      choice.next(true);
      expect(users.delete).toHaveBeenCalledOnceWith(user);
    });

    it('frees the row when the request ends or the confirmation is cancelled', () => {
      component.delete(user);
      choice.next(true);
      deleted.error({ status: 500 });
      expect(component.pending.has('u1')).toBeFalse();

      component.delete(user);
      choice.next(false);
      expect(component.pending.has('u1')).toBeFalse();
    });
  });

  describe('deleting your own account (B2)', () => {
    it('is refused for the only ADMIN: nobody could manage the system afterwards', () => {
      component.list.data = [me, user];

      component.delete(me);

      expect(dialog.open).not.toHaveBeenCalled();
      expect(users.delete).not.toHaveBeenCalled();
      expect(snackBar.show).toHaveBeenCalledOnceWith(jasmine.stringContaining('único administrador'), false);
      expect(component.pending.has('u0')).toBeFalse();
    });

    it('warns that you will be signed out, and signs you out once deleted', () => {
      component.list.data = [me, user, otherAdmin];

      component.delete(me);
      const data = dialog.open.calls.mostRecent().args[1]?.data as ConfirmData;
      expect(data.title).toBe('Excluir sua própria conta?');
      expect(data.message).toContain('desconectado');

      choice.next(true);
      deleted.next(null);

      // the stored credentials belong to a user that no longer exists
      expect(auth.session).toBeNull();
      expect(router.navigate).toHaveBeenCalledOnceWith(['/']);
    });
  });
});
