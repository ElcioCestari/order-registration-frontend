import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { NavGroup } from '../nav-items';

@Component({
  selector: 'app-sidebar',
  templateUrl: './sidebar.component.html',
  styleUrls: ['./sidebar.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false
})
export class SidebarComponent {
  @Input() groups: NavGroup[] = [];
  /** A link was followed: the shell closes the drawer on narrow screens. */
  @Output() readonly navigate = new EventEmitter<void>();
}
