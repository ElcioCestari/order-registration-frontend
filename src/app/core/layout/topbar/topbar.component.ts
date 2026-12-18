import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { map } from 'rxjs';
import { UserService } from '../../api/user.service';
import { CartStore } from '../../cart/cart.store';
import { Role } from '../../model/role';
import { AuthService } from '../../services/auth.service';
import { initials, roleLabel } from '../user-display';

@Component({
  selector: 'app-topbar',
  templateUrl: './topbar.component.html',
  styleUrls: ['./topbar.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false
})
export class TopbarComponent {
  /** The menu button only exists where the sidebar is a drawer (narrow screens). */
  @Input() showMenuButton = false;
  @Output() readonly menuClick = new EventEmitter<void>();

  readonly user$ = this.auth.current$.pipe(
    map(session =>
      session
        ? { name: session.username, initials: initials(session.username), role: roleLabel(session.authorities) }
        : null
    )
  );

  /** Only a customer has a cart. */
  readonly isCustomer$ = this.auth.current$.pipe(map(session => !!session?.authorities.includes(Role.CUSTOMER)));
  readonly units$ = this.cart.units$;

  constructor(
    private readonly auth: AuthService,
    private readonly users: UserService,
    private readonly cart: CartStore
  ) {}

  logout(): void {
    this.users.logout();
  }
}
