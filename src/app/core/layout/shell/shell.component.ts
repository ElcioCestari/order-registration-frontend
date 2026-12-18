import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { combineLatest, filter, map, startWith } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { navGroupsFor } from '../nav-items';

/**
 * Below 960 px the sidebar becomes a drawer opened from the topbar. The query is on width alone, so a
 * phone held sideways (wider than tall, but still narrow) gets the drawer too (B13); the old
 * Breakpoints.HandsetPortrait only matched phones held upright.
 */
export const NARROW_SCREEN = '(max-width: 959.98px)';

/** Pages that stand alone, such as the login, set data: { bare: true } on their route. */
export interface ShellRouteData {
  bare?: boolean;
}

/**
 * Not OnPush, on purpose: every page lives inside its router-outlet, and Angular skips all that is below an
 * OnPush component that has nothing new. An answer from the API would change the page's state and not the
 * screen: the login stayed at "Entrando…" after a wrong password.
 */
@Component({
  selector: 'app-shell',
  templateUrl: './shell.component.html',
  styleUrls: ['./shell.component.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class ShellComponent {
  // read again after every navigation: the deepest route decides, since that is the page on screen
  private readonly bare$ = this.router.events.pipe(
    filter(event => event instanceof NavigationEnd),
    startWith(null),
    map(() => this.isBare())
  );

  readonly layout$ = combineLatest([
    this.breakpoints.observe(NARROW_SCREEN).pipe(map(state => state.matches)),
    this.auth.current$.pipe(map(session => navGroupsFor(session?.authorities ?? []))),
    this.bare$
  ]).pipe(
    map(([narrow, groups, bare]) => ({
      narrow,
      groups,
      bare,
      // a visitor has nothing to navigate to: no empty sidebar, no menu button
      hasNav: groups.length > 0
    }))
  );

  constructor(
    private readonly breakpoints: BreakpointObserver,
    private readonly auth: AuthService,
    private readonly router: Router
  ) {}

  private isBare(): boolean {
    let route = this.router.routerState.snapshot.root;
    while (route.firstChild) {
      route = route.firstChild;
    }
    return (route.data as ShellRouteData).bare === true;
  }
}
