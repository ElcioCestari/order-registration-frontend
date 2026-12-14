import { Injectable } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  CanActivate,
  CanActivateChild,
  CanLoad,
  Route,
  Router,
  RouterStateSnapshot,
  UrlTree
} from '@angular/router';
import { AuthService } from '../services/auth.service';
import { SnackbarService } from '../services/snackbar.service';

/**
 * Allows a route when the user is logged in and has one of the roles in `data.roles`
 * (any logged-in user when it is empty). This is only UX: the API enforces the rules.
 */
@Injectable({
  providedIn: 'root'
})
export class RoleGuard implements CanActivate, CanActivateChild, CanLoad {
  constructor(
    private readonly auth: AuthService,
    private readonly router: Router,
    private readonly snackBar: SnackbarService
  ) {}

  canActivate(route: ActivatedRouteSnapshot, state: RouterStateSnapshot): boolean | UrlTree {
    return this.check(route.data['roles'], state.url);
  }

  canActivateChild(childRoute: ActivatedRouteSnapshot, state: RouterStateSnapshot): boolean | UrlTree {
    return this.check(childRoute.data['roles'], state.url);
  }

  /** The same rule before a lazy module is downloaded. There is no state yet: the URL is the navigation's. */
  canLoad(route: Route): boolean | UrlTree {
    return this.check(route.data?.['roles'], this.router.getCurrentNavigation()?.extractedUrl.toString() ?? '/');
  }

  private check(roles: string[] = [], url: string): boolean | UrlTree {
    if (!this.auth.session) {
      this.snackBar.show('Faça login para continuar', false);
      return this.router.createUrlTree(['/login'], { queryParams: { returnUrl: url } });
    }
    if (this.auth.hasAnyRole(roles)) {
      return true;
    }
    this.snackBar.show('Você não tem permissão para acessar esta página', false);
    return this.router.createUrlTree(['/']);
  }
}
