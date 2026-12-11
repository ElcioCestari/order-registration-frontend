import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { combineLatest, map } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { navGroupsFor } from '../nav-items';

/**
 * Below 960 px the sidebar becomes a drawer opened from the topbar. The query is on width alone, so a
 * phone held sideways (wider than tall, but still narrow) gets the drawer too (B13); the old
 * Breakpoints.HandsetPortrait only matched phones held upright.
 */
export const NARROW_SCREEN = '(max-width: 959.98px)';

@Component({
  selector: 'app-shell',
  templateUrl: './shell.component.html',
  styleUrls: ['./shell.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ShellComponent {
  readonly layout$ = combineLatest([
    this.breakpoints.observe(NARROW_SCREEN).pipe(map(state => state.matches)),
    this.auth.current$.pipe(map(session => navGroupsFor(session?.authorities ?? [])))
  ]).pipe(
    map(([narrow, groups]) => ({
      narrow,
      groups,
      // a visitor has nothing to navigate to: no empty sidebar, no menu button
      hasNav: groups.length > 0
    }))
  );

  constructor(
    private readonly breakpoints: BreakpointObserver,
    private readonly auth: AuthService
  ) {}
}
