import { Component, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, Router } from '@angular/router';
import { basicAuthHeader, UserService } from '../service/user.service';
import { take } from 'rxjs';
import { SnackbarService } from '../../core/services/snackbar.service';
import { UserSystemUpdateDto } from './user-system-update.dto';
import { Role } from '../../core/model/role';
import { AuthService } from '../../core/services/auth.service';
import { ConfirmDialogComponent } from '../../core/components/confirm-dialog/confirm-dialog.component';
import { Choice } from '../../core/model/choice';
import { UserSystem } from '../../core/model/user-system';
import { isLastAdmin } from '../admin-rules';

@Component({
  selector: 'app-user-update',
  templateUrl: './user-update.component.html',
  styleUrls: ['./user-update.component.css']
})
export class UserUpdateComponent implements OnInit {
  readonly roles: string[] = Object.values(Role);
  username = '';
  user: UserSystemUpdateDto = {
    password: '',
    authorities: []
  };
  /** True from "salvar" until it fails or is called off (on success the page is left). */
  saving = false;
  /** Whether the account had the ADMIN role when the screen opened. */
  private wasAdmin = false;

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
    this.service
      .readById(this.activeRoute.snapshot.paramMap.get('id')!)
      .pipe(take(1))
      .subscribe({
        next: userSystem => {
          this.username = userSystem.username;
          this.wasAdmin = userSystem.authorities.includes(Role.ADMIN);
          this.user = { id: userSystem.id, password: '', authorities: userSystem.authorities };
        },
        error: err => {
          console.error(err);
          this.snackBar.showError(`usuário não encontrado`, err);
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
    this.router.navigate(['/user/list']).then(() => this.snackBar.show('Operação Cancelada!'));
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
          if (isLastAdmin(users, this.username)) {
            this.saving = false;
            this.snackBar.show('Você é o único ADMIN: dê o papel ADMIN a outro usuário antes de remover o seu', false);
            return;
          }
          this.dialog
            .open(ConfirmDialogComponent, {
              width: '450px',
              data: {
                title: 'remover seu papel ADMIN',
                value: 'da sua própria conta? Você perde o acesso às telas de administração assim que salvar.'
              }
            })
            .afterClosed()
            .pipe(take(1))
            .subscribe(choice => (choice === Choice.OK ? this.submit() : (this.saving = false)));
        },
        error: err => {
          this.saving = false;
          this.snackBar.showError('não foi possível verificar os administradores', err);
        }
      });
  }

  private submit(): void {
    this.service
      .update(this.user)
      .pipe(take(1))
      .subscribe({
        next: () => (this.isSelf ? this.refreshOwnSession() : this.done('usuário atualizado', ['/user/list'])),
        error: err => {
          this.saving = false;
          console.error(err);
          this.snackBar.showError('ocorreu um erro', err);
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
        next: (account: UserSystem) =>
          // without ADMIN the user list is no longer yours to see
          this.done('sua conta foi atualizada', account.authorities.includes(Role.ADMIN) ? ['/user/list'] : ['/']),
        error: () => {
          this.auth.end();
          this.snackBar.show('Sua conta foi atualizada; entre novamente', false);
          this.router.navigate(['user/sign']);
        }
      });
  }

  private done(message: string, route: string[]): void {
    this.snackBar.show(message);
    this.router.navigate(route);
  }
}
