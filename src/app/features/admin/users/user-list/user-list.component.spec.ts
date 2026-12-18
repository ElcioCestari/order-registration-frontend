import { ConfirmData } from '../../../../shared/ui/confirm-dialog.component';
import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';
import { MatLegacyDialog as MatDialog, MatLegacyDialogRef as MatDialogRef } from '@angular/material/legacy-dialog';
import { Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { Role } from '../../../../core/model/role';
import { User } from '../../../../core/model/user';
import { AuthService } from '../../../../core/services/auth.service';
import { SnackbarService } from '../../../../core/services/snackbar.service';
import { UserService } from '../../../../core/api/user.service';
import { UserListComponent } from './user-list.component';

describe('UserListComponent', () => {
  const me: User = { id: 'u0', username: 'ana', authorities: [Role.ADMIN] };
  const user: User = { id: 'u1', username: 'bia', authorities: [Role.CUSTOMER] };
  const otherAdmin: User = { id: 'u2', username: 'caio', authorities: [Role.ADMIN] };
  let deleted: Subject<void>;
  let choice: Subject<unknown>;
  let users: jasmine.SpyObj<UserService>;
  let dialog: jasmine.SpyObj<MatDialog>;
  let snackBar: jasmine.SpyObj<SnackbarService>;
  let router: jasmine.SpyObj<Router>;
  let auth: AuthService;
  let component: UserListComponent;

  beforeEach(() => {
    sessionStorage.clear();
    deleted = new Subject<void>();
    choice = new Subject<unknown>();
    users = jasmine.createSpyObj<UserService>('UserService', { delete: deleted, read: new Subject<User[]>() });
    dialog = jasmine.createSpyObj<MatDialog>('MatDialog', {
      open: { afterClosed: () => choice } as unknown as MatDialogRef<unknown>,
      closeAll: undefined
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
      const answer = new Subject<User[]>();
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

  describe('reading the list again', () => {
    it('ignores a late answer to an older read: it could bring a deleted user back', () => {
      const first = new Subject<User[]>();
      const second = new Subject<User[]>();
      users.read.and.returnValues(first, second);
      component.ngOnInit();
      component.retry();

      expect(first.observed).toBeFalse();
      expect(component.loading).toBeTrue();
      second.next([me]);
      first.next([me, user]);

      expect(component.list.data).toEqual([me]);
      expect(component.loading).toBeFalse();
    });

    it('stops when the page is left, also after a deletion still on its way', () => {
      const answer = new Subject<User[]>();
      users.read.and.returnValue(answer);
      component.ngOnInit();
      component.delete(user);
      choice.next(true);

      component.ngOnDestroy();
      expect(answer.observed).toBeFalse();
      expect(dialog.closeAll).toHaveBeenCalled();

      deleted.next();
      // the user still learns that it worked, but nobody reads the list
      expect(snackBar.show).toHaveBeenCalledOnceWith('Usuário excluído');
      expect(users.read).toHaveBeenCalledTimes(1);
    });
  });

  describe('searching', () => {
    const people = [
      { id: '1', username: 'ana', name: 'Ana Souza', email: 'ana@loja.com', authorities: [Role.CUSTOMER] },
      { id: '2', username: 'jose', name: 'José Lima', email: null, authorities: [Role.ADMIN] },
      { id: '3', username: 'bia', name: null, email: 'bia@loja.com', authorities: [Role.CUSTOMER, Role.ADMIN] }
    ] as User[];

    beforeEach(() => {
      users.read.and.returnValue(of(people));
      component.ngOnInit();
    });

    const shown = () => component.list.filteredData.map(user => user.username);

    it('shows everyone until something is typed', () => {
      expect(shown()).toEqual(['ana', 'jose', 'bia']);
      expect(component.noMatch).toBeFalse();
    });

    it('finds by username, name, e-mail or role, ignoring case and accents', () => {
      component.searchBy('JOSE');
      expect(shown()).toEqual(['jose']);
      component.searchBy('souza');
      expect(shown()).toEqual(['ana']);
      component.searchBy('@loja');
      expect(shown()).toEqual(['ana', 'bia']);
      component.searchBy('administrador');
      expect(shown()).toEqual(['jose', 'bia']);
    });

    it('needs every word, in any order', () => {
      component.searchBy('lima josé');
      expect(shown()).toEqual(['jose']);
      component.searchBy('ana lima');
      expect(shown()).toEqual([]);
    });

    it('says when nobody matches, and goes back to everyone when cleared', () => {
      component.searchBy('zzz');
      expect(component.noMatch).toBeTrue();

      component.searchBy('  ');
      expect(component.noMatch).toBeFalse();
      expect(shown().length).toBe(3);
    });

    it('keeps the search when the list is read again after a deletion', () => {
      component.searchBy('ana');
      users.read.and.returnValue(of(people.slice(0, 2)));
      component.retry();

      expect(shown()).toEqual(['ana']);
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
      deleted.next();

      // the stored credentials belong to a user that no longer exists
      expect(auth.session).toBeNull();
      expect(router.navigate).toHaveBeenCalledOnceWith(['/']);
    });
  });
});
