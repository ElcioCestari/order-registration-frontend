import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, OnDestroy, OnInit, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatPaginator } from '@angular/material/paginator';
import { MatTableDataSource } from '@angular/material/table';
import { Router } from '@angular/router';
import { finalize, map, Observable, Subscription, take } from 'rxjs';
import { User } from '../../../../core/model/user';
import { PendingActions } from '../../../../core/pending-actions';
import { AuthService } from '../../../../core/services/auth.service';
import { errorReason } from '../../../../core/http/api-error';
import { SnackbarService } from '../../../../core/services/snackbar.service';
import { confirmAction } from '../../../../shared/ui/confirm-dialog.component';
import { rolesLabel } from '../../../../shared/labels';
import { isLastAdmin } from '../admin-rules';
import { UserService } from '../../../../core/api/user.service';

/** Lowercase and without accents, so "jose" finds "José" and "ADMIN" finds "admin". */
export function normalizeSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** Whether the search is in the user's name, e-mail or roles (as they are shown, in Portuguese). */
export function matchesSearch(user: User, search: string): boolean {
  const words = normalizeSearch(search).split(/\s+/).filter(Boolean);
  const text = normalizeSearch(
    [user.username, user.name ?? '', user.email ?? '', rolesLabel(user.authorities)].join(' ')
  );
  return words.every(word => text.includes(word));
}

@Component({
  selector: 'app-user-list',
  templateUrl: './user-list.component.html',
  styleUrls: ['./user-list.component.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class UserListComponent implements OnInit, OnDestroy {
  readonly displayedColumns: string[] = ['username', 'name', 'email', 'authorities', 'actions'];
  readonly list = new MatTableDataSource<User>([]);
  /** Below 600 px: cards instead of the table, and "Novo usuário" as a floating button within thumb reach. */
  readonly isHandset$ = this.responsive.observe('(max-width: 599.98px)').pipe(map(state => state.matches));
  /** What the ADMIN typed to narrow the list: done here, as the API has no search and the list comes whole. */
  search = '';
  loading = false;
  loadError = false;
  /** Why it did not load. */
  loadErrorReason = '';
  /** Rows with the delete confirmation open or the request in flight; their menu is disabled. */
  readonly pending = new PendingActions();
  /** The read on its way, if any; see load. */
  private reading?: Subscription;
  private left = false;

  // a setter: the paginator sits under an *ngIf, so it appears (and may be recreated) after the first render
  @ViewChild(MatPaginator) set paginator(paginator: MatPaginator | undefined) {
    this.list.paginator = paginator ?? null;
  }

  constructor(
    private readonly router: Router,
    private readonly service: UserService,
    private readonly snackBar: SnackbarService,
    private readonly dialog: MatDialog,
    private readonly responsive: BreakpointObserver,
    private readonly auth: AuthService
  ) {}

  /** Narrows the list as the text is typed; the paginator goes back to the first page by itself. */
  searchBy(text: string): void {
    this.search = text;
    this.list.filter = text.trim();
  }

  /** There are users, but none for the search. */
  get noMatch(): boolean {
    return this.list.data.length > 0 && this.list.filteredData.length === 0;
  }

  /** The row of the logged-in user, marked "você": deleting it signs you out. */
  isMe(user: User): boolean {
    return user.username === this.auth.session?.username;
  }

  ngOnInit(): void {
    this.list.filterPredicate = matchesSearch;
    this.load();
  }

  ngOnDestroy(): void {
    this.left = true;
    this.reading?.unsubscribe();
    // the confirmation would stay open on top of the next page (see ProductListComponent)
    this.dialog.closeAll();
  }

  retry(): void {
    this.load();
  }

  delete(userSystem: User) {
    // the list holds every user, so it can tell whether this is the last ADMIN (only you can be: you are one)
    if (this.isMe(userSystem) && isLastAdmin(this.list.data, userSystem.username)) {
      this.snackBar.show(
        'Você é o único administrador: dê esse perfil a outro usuário antes de excluir sua conta',
        false
      );
      return;
    }
    // a double click would open two confirmations, and the second delete would fail with 404
    if (!this.pending.start(userSystem.id ?? '')) {
      return;
    }
    this.confirmDelete(userSystem)
      .pipe(take(1))
      .subscribe(confirmed => {
        if (confirmed) {
          this.callServiceDelete(userSystem);
        } else {
          this.pending.end(userSystem.id ?? '');
        }
      });
  }

  edit(userSystem: User) {
    this.router.navigate(['/admin/users', userSystem.id, 'edit']);
  }

  newUser() {
    this.router.navigate(['/admin/users/new']);
  }

  private load(): void {
    // Only the last read counts: after two quick deletions, a late answer to the first reload would bring
    // the second user back to the list. Unsubscribing also cancels the request.
    this.reading?.unsubscribe();
    // e.g. a deletion that ended after the page was left
    if (this.left) {
      return;
    }
    this.loading = true;
    this.loadError = false;
    this.reading = this.service
      .read()
      .pipe(
        take(1),
        finalize(() => (this.loading = false))
      )
      .subscribe({
        next: list => (this.list.data = list),
        error: err => {
          this.loadError = true;
          this.loadErrorReason = errorReason(err);
        }
      });
  }

  private confirmDelete(userSystem: User): Observable<boolean> {
    return confirmAction(this.dialog, {
      title: this.isMe(userSystem) ? 'Excluir sua própria conta?' : 'Excluir usuário?',
      message: this.isMe(userSystem)
        ? `Você será desconectado e não poderá mais entrar como ${userSystem.username}.`
        : `${userSystem.username} não poderá mais entrar no sistema. Isso não pode ser desfeito.`,
      confirmLabel: 'Excluir',
      danger: true
    });
  }

  private callServiceDelete(userSystem: User) {
    this.service
      .delete(userSystem)
      .pipe(
        take(1),
        finalize(() => this.pending.end(userSystem.id ?? ''))
      )
      .subscribe({
        next: () => {
          if (this.isMe(userSystem)) {
            // the stored credentials belong to an account that no longer exists
            this.auth.end();
            this.snackBar.show('Sua conta foi excluída');
            this.router.navigate(['/']);
            return;
          }
          this.snackBar.show('Usuário excluído');
          this.load();
        },
        error: err => this.snackBar.showError('Não foi possível excluir o usuário', err)
      });
  }
}
