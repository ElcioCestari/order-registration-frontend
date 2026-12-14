import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ProductsRedirectGuard } from './core/guards/products-redirect.guard';
import { RoleGuard } from './core/guards/role.guard';
import { VisitorGuard } from './core/guards/visitor.guard';
import { Role } from './core/model/role';
import { NotFoundComponent } from './core/not-found/not-found.component';
import { HomeComponent } from './features/home/home.component';

/**
 * The addresses used before the pages were split by profile: bookmarks and links already sent keep
 * working. The targets are relative (no leading "/") because an absolute redirect drops the query
 * string, and /user/sign?returnUrl=… needs it.
 */
const OLD_ADDRESSES: Routes = [
  // one page for both profiles then, two now: the guard picks (redirectTo cannot look at the session)
  {
    path: 'products',
    pathMatch: 'full',
    canActivate: [RoleGuard, ProductsRedirectGuard],
    children: []
  },
  { path: 'products/list', canActivate: [RoleGuard, ProductsRedirectGuard], children: [] },
  { path: 'products/create', redirectTo: 'admin/products/new' },
  { path: 'products/update/:id', redirectTo: 'admin/products/:id/edit' },
  { path: 'user/sign', redirectTo: 'login' },
  { path: 'user', pathMatch: 'full', redirectTo: 'admin/users' },
  { path: 'user/list', redirectTo: 'admin/users' },
  { path: 'user/create', redirectTo: 'admin/users/new' },
  { path: 'user/update/:id', redirectTo: 'admin/users/:id/edit' }
];

/** Each loadChildren is a file of its own, downloaded the first time one of its pages opens. */
export const routes: Routes = [
  { path: '', pathMatch: 'full', component: HomeComponent },
  {
    path: 'login',
    loadChildren: () => import('./features/auth/login.module').then(m => m.LoginModule),
    // a page of its own: no topbar or sidebar around the login card
    data: { bare: true }
  },
  {
    path: 'sign-up',
    loadChildren: () => import('./features/auth/sign-up/sign-up.module').then(m => m.SignUpModule),
    canActivate: [VisitorGuard],
    data: { bare: true }
  },
  {
    path: 'catalog',
    loadChildren: () => import('./features/catalog/catalog.module').then(m => m.CatalogModule),
    canActivate: [RoleGuard],
    data: { roles: [Role.CUSTOMER, Role.ADMIN] }
  },
  {
    path: 'cart',
    loadChildren: () => import('./features/cart/cart.module').then(m => m.CartModule),
    canActivate: [RoleGuard],
    // an ADMIN sees the catalog but does not buy: POST /orders is the customer's
    data: { roles: [Role.CUSTOMER] }
  },
  {
    path: 'orders',
    loadChildren: () => import('./features/orders/orders.module').then(m => m.OrdersModule),
    canActivate: [RoleGuard],
    data: { roles: [Role.CUSTOMER] }
  },
  {
    path: 'admin',
    loadChildren: () => import('./features/admin/admin.module').then(m => m.AdminModule),
    // canLoad refuses before the download, but is not asked again once the module is here;
    // canActivateChild is asked on every navigation, e.g. after signing in as someone else
    canLoad: [RoleGuard],
    canActivateChild: [RoleGuard],
    data: { roles: [Role.ADMIN] }
  },
  ...OLD_ADDRESSES,
  // last: the router tries routes in order, and '**' matches anything
  { path: '**', component: NotFoundComponent }
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule {}
