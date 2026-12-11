import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { UserSystem } from '../../../core/model/user-system';
import { SnackbarService } from '../../../core/services/snackbar.service';
import { UserService } from '../../service/user.service';
import { UserCreateComponent } from './user-create.component';

describe('UserCreateComponent submitting once', () => {
  let saved: Subject<UserSystem>;
  let users: jasmine.SpyObj<UserService>;
  let snackBar: jasmine.SpyObj<SnackbarService>;
  let component: UserCreateComponent;

  beforeEach(() => {
    saved = new Subject<UserSystem>();
    users = jasmine.createSpyObj<UserService>('UserService', { save: saved });
    snackBar = jasmine.createSpyObj<SnackbarService>('SnackbarService', ['show', 'showError']);
    const router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    component = new UserCreateComponent(users, snackBar, router);
  });

  it('sends one request on a double click, so the second never answers 409 "already exists"', () => {
    component.save();
    component.save();

    expect(users.save).toHaveBeenCalledTimes(1);
    saved.next({ username: 'ana', password: '', authorities: [] });
    expect(snackBar.showError).not.toHaveBeenCalled();
  });

  it('allows a new attempt after the request fails', () => {
    component.save();
    saved.error({ status: 409 });

    expect(component.saving).toBeFalse();
    component.save();
    expect(users.save).toHaveBeenCalledTimes(2);
  });
});
