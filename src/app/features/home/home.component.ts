import { Component } from '@angular/core';
import { catchError, combineLatest, map, Observable, of, startWith, Subject, switchMap } from 'rxjs';
import { Role } from '../../core/model/role';
import { AuthService, Session } from '../../core/services/auth.service';
import { ProductService } from '../../core/api/product.service';
import { UserService } from '../../core/api/user.service';

/** One number on the ADMIN's home: null while it loads, and error when it could not be read. */
export interface Metric {
  label: string;
  icon: string;
  link: string;
  value: number | null;
  error: boolean;
}

export interface Shortcut {
  label: string;
  icon: string;
  link: string;
}

export interface HomeView {
  session: Session | null;
  admin: boolean;
  shortcuts: Shortcut[];
}

/**
 * The first page, by profile (plan 10.4). A visitor gets the store and "Entrar", and no API call: every
 * endpoint but the sign-up needs a login. A customer gets a greeting and the catalog. An ADMIN gets real
 * numbers, each read on its own, so one failing does not hide the others. Orders join in steps 3 and 4.
 */
@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css']
})
export class HomeComponent {
  readonly view$: Observable<HomeView> = this.auth.current$.pipe(
    map(session => {
      const roles = session?.authorities ?? [];
      return { session, admin: roles.includes(Role.ADMIN), shortcuts: shortcutsFor(roles) };
    })
  );

  private readonly reload$ = new Subject<void>();

  /** Only an ADMIN's: anyone else gets an empty list and sends no request. */
  readonly metrics$: Observable<Metric[]> = combineLatest([
    this.auth.isAdmin$,
    this.reload$.pipe(startWith(undefined))
  ]).pipe(
    switchMap(([admin]) =>
      admin
        ? combineLatest([
            metric('Produtos à venda', 'storefront', '/admin/products', this.products.count('ACTIVE')),
            metric('Produtos fora do catálogo', 'visibility_off', '/admin/products', this.products.count('INACTIVE')),
            metric('Usuários', 'group', '/admin/users', this.users.read().pipe(map(list => list.length)))
          ])
        : of([])
    )
  );

  constructor(
    private readonly auth: AuthService,
    private readonly products: ProductService,
    private readonly users: UserService
  ) {}

  hasError(metrics: Metric[]): boolean {
    return metrics.some(item => item.error);
  }

  retry(): void {
    this.reload$.next();
  }
}

function metric(label: string, icon: string, link: string, source: Observable<number>): Observable<Metric> {
  const base = { label, icon, link };
  return source.pipe(
    map(value => ({ ...base, value, error: false })),
    catchError(() => of({ ...base, value: null, error: true })),
    startWith({ ...base, value: null, error: false })
  );
}

/** What each role does most, one click away. */
export function shortcutsFor(roles: readonly string[]): Shortcut[] {
  const shortcuts: Shortcut[] = [];
  if (roles.includes(Role.CUSTOMER)) {
    shortcuts.push({ label: 'Ver o catálogo', icon: 'storefront', link: '/catalog' });
  }
  if (roles.includes(Role.ADMIN)) {
    shortcuts.push(
      { label: 'Novo produto', icon: 'add', link: '/admin/products/new' },
      { label: 'Novo usuário', icon: 'person_add', link: '/admin/users/new' }
    );
  }
  return shortcuts;
}
