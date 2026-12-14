import { Injectable } from '@angular/core';
import { CanActivate, Router, UrlTree } from '@angular/router';
import { Role } from '../model/role';
import { AuthService } from '../services/auth.service';

/** Where the old /products/list leads now: the management for an ADMIN, the catalog for anyone else. */
@Injectable({
  providedIn: 'root'
})
export class ProductsRedirectGuard implements CanActivate {
  constructor(
    private readonly auth: AuthService,
    private readonly router: Router
  ) {}

  canActivate(): UrlTree {
    return this.router.parseUrl(this.auth.hasAnyRole([Role.ADMIN]) ? '/admin/products' : '/catalog');
  }
}
