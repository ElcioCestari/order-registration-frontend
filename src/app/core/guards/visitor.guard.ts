import { Injectable } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivate, Router, UrlTree } from '@angular/router';
import { AuthService } from '../services/auth.service';

/**
 * For pages that make no sense signed in, such as the sign-up, which ends by signing in as the new account.
 * The login page already offers both ways out: go on as who you are, or sign out first.
 */
@Injectable({
  providedIn: 'root'
})
export class VisitorGuard implements CanActivate {
  constructor(private readonly auth: AuthService, private readonly router: Router) {}

  canActivate(route: ActivatedRouteSnapshot): boolean | UrlTree {
    return !this.auth.session || this.router.createUrlTree(['/login'], { queryParams: route.queryParams });
  }
}
