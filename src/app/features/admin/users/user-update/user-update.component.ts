import { Component, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, Router } from '@angular/router';
import { basicAuthHeader, UserService } from '../../../../core/api/user.service';
import { take } from 'rxjs';
import { errorReason } from '../../../../core/http/api-error';
import { SnackbarService } from '../../../../core/services/snackbar.service';
import { Role } from '../../../../core/model/role';
import { AuthService } from '../../../../core/services/auth.service';
import { confirmAction } from '../../../../shared/ui/confirm-dialog.component';
import { User } from '../../../../core/model/user';
import { isLastAdmin } from '../admin-rules';
import { PASSWORD_MAX, PASSWORD_MIN } from '../../../../core/api/limits';
import { toUserUpdateRequest } from '../../../../core/api/user-api';

@Component({
  selector: 'app-user-update',
  templateUrl: './user-update.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class UserUpdateComponent implements OnInit, OnDestroy {
  username = '';
  /** What the form edits; the id goes in the URL. */
  user: { id?: string; password: string; authorities: string[] } = {
    password: '',
    authorities: []
  };
  /** The form only shows once the user has loaded: an empty one could be saved over the account (B18). */
  loaded = false;
  loadError = false;
  /** Why it did not load. */
  loadErrorReason = '';
  showPassword = false;
  readonly PASSWORD_MIN = PASSWORD_MIN;
  readonly PASSWORD_MAX = PASSWORD_MAX;
  /** True from "salvar" until it fails or is called off (on success the page is left). */
  saving = false;
  /** Whether the account had the ADMIN role when the screen opened. */
  private wasAdmin = false;
  /**
   * The page was left with the save still on its way (the sidebar stays clickable). The save goes on, as
   * cancelling would not undo it on the server, and its message still shows; only the navigation is off.
   */
  private left = false;

  constructor(
    private readonly activeRoute: ActivatedRoute,
    private readonly service: UserService,
    private readonly snackBar: SnackbarService,
    private readonly router: Router,
    private readonly auth: AuthService,
    private readonly dialog: MatDialog
  ) {}

  /** Editing the logged-in user's own account: the session must follow what changes. */
  get isSelf(): boolean {
    return !!this.username && this.username === this.auth.session?.username;
  }

  ngOnInit(): void {
    this.load();
  }

  ngOnDestroy(): void {
    this.left = true;
    // the confirmation would stay open on top of the next page (see ProductListComponent)
    this.dialog.closeAll();
  }

  retry(): void {
    this.load();
  }

  private load(): void {
    this.loadError = false;
    this.service
      .readById(this.activeRoute.snapshot.paramMap.get('id') ?? '')
      .pipe(take(1))
      .subscribe({
        next: userSystem => {
          this.username = userSystem.username;
          this.wasAdmin = userSystem.authorities.includes(Role.ADMIN);
          this.user = { id: userSystem.id, password: '', authorities: userSystem.authorities };
          this.loaded = true;
        },
        error: err => {
          this.loadError = true;
          this.loadErrorReason = errorReason(err, { 404: 'Ele não existe mais: pode ter sido excluído.' });
        }
      });
  }

  save() {
    if (this.saving) {
      return;
    }
    this.saving = true;
    if (this.isSelf && this.wasAdmin && !this.user.authorities.includes(Role.ADMIN)) {
      this.checkDroppingOwnAdmin();
    } else {
      this.submit();
    }
  }

  cancel(): void {
    this.router.navigate(['/admin/users']);
  }

  /**
   * Taking ADMIN away from yourself: refused if nobody else is ADMIN (the system would be left without
   * one), otherwise confirmed first, since the admin screens close for you right after saving.
   */
  private checkDroppingOwnAdmin(): void {
    this.service
      .read()
      .pipe(take(1))
      .subscribe({
        next: users => {
          // nothing was saved yet: no confirmation popping up on another page
          if (this.left) {
            return;
          }
          if (isLastAdmin(users, this.username)) {
            this.saving = false;
            this.snackBar.show(
              'Você é o único administrador: dê esse perfil a outro usuário antes de remover o seu',
              false
            );
            return;
          }
          confirmAction(this.dialog, {
            title: 'Remover seu papel de administrador?',
            message: 'Você perde o acesso às telas de administração assim que salvar.',
            confirmLabel: 'Remover',
            danger: true
          })
            .pipe(take(1))
            .subscribe(confirmed => (confirmed ? this.submit() : (this.saving = false)));
        },
        error: err => {
          this.saving = false;
          this.snackBar.showError('Não foi possível verificar os administradores', err);
        }
      });
  }

  private submit(): void {
    this.service
      .update(this.user.id ?? '', toUserUpdateRequest(this.user.password, this.user.authorities))
      .pipe(take(1))
      .subscribe({
        next: () => (this.isSelf ? this.refreshOwnSession() : this.done('Usuário atualizado!')),
        error: err => {
          this.saving = false;
          this.snackBar.showError('Não foi possível salvar o usuário', err);
        }
      });
  }

  /**
   * After changing your own account the stored session is out of date: with a new password its
   * credentials now get 401, and its roles may be different. Signing in again fixes both.
   */
  private refreshOwnSession(): void {
    const newCredentials = this.user.password ? basicAuthHeader(this.username, this.user.password) : undefined;
    this.service
      .refreshSession(newCredentials)
      .pipe(take(1))
      .subscribe({
        next: (account: User) => {
          if (account.authorities.includes(Role.ADMIN)) {
            this.done('Sua conta foi atualizada!');
            return;
          }
          // without ADMIN no admin page is yours to see: leave, even if it is another one by now
          this.snackBar.show('Sua conta foi atualizada!');
          this.router.navigate(['/']);
        },
        error: () => {
          this.auth.end();
          this.snackBar.show('Sua conta foi atualizada; entre novamente', false);
          this.router.navigate(['/login']);
        }
      });
  }

  private done(message: string): void {
    this.snackBar.show(message);
    if (!this.left) {
      this.router.navigate(['/admin/users']);
    }
  }
}
