import { BreakpointObserver } from '@angular/cdk/layout';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { Choice } from '../../../core/model/choice';
import { UserSystem } from '../../../core/model/user-system';
import { SnackbarService } from '../../../core/services/snackbar.service';
import { UserService } from '../../service/user.service';
import { UserListComponent } from './user-list.component';

describe('UserListComponent deleting once', () => {
  const user: UserSystem = { id: 'u1', username: 'bia', password: '', authorities: [] };
  let deleted: Subject<unknown>;
  let choice: Subject<unknown>;
  let users: jasmine.SpyObj<UserService>;
  let dialog: jasmine.SpyObj<MatDialog>;
  let component: UserListComponent;

  beforeEach(() => {
    deleted = new Subject<unknown>();
    choice = new Subject<unknown>();
    users = jasmine.createSpyObj<UserService>('UserService', { delete: deleted, read: new Subject<UserSystem[]>() });
    dialog = jasmine.createSpyObj<MatDialog>('MatDialog', {
      open: { afterClosed: () => choice } as unknown as MatDialogRef<unknown>
    });
    component = new UserListComponent(
      jasmine.createSpyObj<Router>('Router', ['navigate']),
      users,
      jasmine.createSpyObj<SnackbarService>('SnackbarService', ['show', 'showError']),
      dialog,
      jasmine.createSpyObj<BreakpointObserver>('BreakpointObserver', ['observe'])
    );
  });

  it('opens one confirmation on a double click and deletes once', () => {
    component.delete(user);
    component.delete(user);
    expect(dialog.open).toHaveBeenCalledTimes(1);

    choice.next(Choice.OK);
    expect(users.delete).toHaveBeenCalledOnceWith(user);
  });

  it('frees the row when the request ends or the confirmation is cancelled', () => {
    component.delete(user);
    choice.next(Choice.OK);
    deleted.error({ status: 500 });
    expect(component.pending.has('u1')).toBeFalse();

    component.delete(user);
    choice.next(Choice.CANCEL);
    expect(component.pending.has('u1')).toBeFalse();
  });
});
