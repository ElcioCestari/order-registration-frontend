import { AfterViewInit, Component, OnInit, ViewChild } from '@angular/core';
import { MatTableDataSource } from '@angular/material/table';
import { UserSystem } from '../../../core/model/user-system';
import { MatPaginator } from '@angular/material/paginator';
import { Router } from '@angular/router';
import { UserService } from '../../service/user.service';
import { finalize, Observable, take } from 'rxjs';
import { PendingActions } from '../../../core/pending-actions';
import { SnackbarService } from '../../../core/services/snackbar.service';
import { MatDialog } from '@angular/material/dialog';
import { confirmAction } from '../../../shared/ui/confirm-dialog.component';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { AuthService } from '../../../core/services/auth.service';
import { isLastAdmin } from '../../admin-rules';

@Component({
  selector: 'app-user-list',
  templateUrl: './user-list.component.html',
  styleUrls: ['./user-list.component.css']
})
export class UserListComponent implements OnInit, AfterViewInit {
  displayedColumns: string[] = ['username', 'authorities', 'actions'];
  list = new MatTableDataSource<UserSystem>([]);
  isMobile = false;
  /** Rows with the delete confirmation open or the request in flight; their delete button is disabled. */
  readonly pending = new PendingActions();
  @ViewChild(MatPaginator) private paginator!: MatPaginator;

  constructor(
    private readonly router: Router,
    private readonly service: UserService,
    private readonly snackBar: SnackbarService,
    private readonly dialog: MatDialog,
    private readonly responsive: BreakpointObserver,
    private readonly auth: AuthService
  ) {}

  /** The row of the logged-in user, marked "(você)": deleting it signs you out. */
  isMe(user: UserSystem): boolean {
    return user.username === this.auth.session?.username;
  }

  ngOnInit(): void {
    this.load();
    this.responsive.observe(Breakpoints.HandsetPortrait).subscribe(result => {
      this.isMobile = result.matches;
    });
  }

  ngAfterViewInit(): void {
    this.list.paginator = this.paginator;
  }

  delete(userSystem: UserSystem) {
    // the list holds every user, so it can tell whether this is the last ADMIN (only you can be: you are one)
    if (this.isMe(userSystem) && isLastAdmin(this.list.data, userSystem.username)) {
      this.snackBar.show('Você é o único ADMIN: dê o papel ADMIN a outro usuário antes de excluir sua conta', false);
      return;
    }
    // a double click would open two confirmations, and the second delete would fail with 404
    if (!this.pending.start(userSystem.id!)) {
      return;
    }
    this.confirmDelete(userSystem)
      .pipe(take(1))
      .subscribe(confirmed => {
        if (confirmed) {
          this.callServiceDelete(userSystem);
        } else {
          this.pending.end(userSystem.id!);
        }
      });
  }

  edit(userSystem: UserSystem) {
    this.router.navigate([`/user/update/${userSystem.id}`]);
  }

  newUser() {
    this.router.navigate(['/user/create']);
  }

  private load(): void {
    this.service
      .read()
      .pipe(take(1))
      .subscribe({
        next: list => (this.list.data = list),
        error: err => this.snackBar.showError('Não foi possível carregar os usuários', err)
      });
  }

  private confirmDelete(userSystem: UserSystem): Observable<boolean> {
    return confirmAction(this.dialog, {
      title: this.isMe(userSystem) ? 'Excluir sua própria conta?' : 'Excluir usuário?',
      message: this.isMe(userSystem)
        ? `Você será desconectado e não poderá mais entrar como ${userSystem.username}.`
        : `${userSystem.username} não poderá mais entrar no sistema. Isso não pode ser desfeito.`,
      confirmLabel: 'Excluir',
      danger: true
    });
  }

  private callServiceDelete(userSystem: UserSystem) {
    this.service
      .delete(userSystem)
      .pipe(
        take(1),
        finalize(() => this.pending.end(userSystem.id!))
      )
      .subscribe({
        next: () => {
          if (this.isMe(userSystem)) {
            // the stored credentials belong to an account that no longer exists
            this.auth.end();
            this.snackBar.show('sua conta foi excluída');
            this.router.navigate(['/']);
            return;
          }
          this.snackBar.show('usuário deletado');
          this.load();
        },
        error: err => {
          console.error(err);
          this.snackBar.showError('algo deu errado', err);
        }
      });
  }
}
