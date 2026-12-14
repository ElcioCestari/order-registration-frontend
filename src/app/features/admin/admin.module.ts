import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ProductCreateComponent } from './products/product-create/product-create.component';
import { ProductListComponent } from './products/product-list/product-list.component';
import { ProductUpdateComponent } from './products/product-update/product-update.component';
import { ProductModule } from './products/product.module';
import { UserCreateComponent } from './users/user-create/user-create.component';
import { UserListComponent } from './users/user-list/user-list.component';
import { UserUpdateComponent } from './users/user-update/user-update.component';
import { UserModule } from './users/user.module';

// Flat on purpose: the parent's canActivateChild runs once per level, so nesting would repeat it
const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'products' },
  { path: 'products', component: ProductListComponent, data: { manage: true } },
  { path: 'products/new', component: ProductCreateComponent },
  { path: 'products/:id/edit', component: ProductUpdateComponent },
  { path: 'users', component: UserListComponent },
  { path: 'users/new', component: UserCreateComponent },
  { path: 'users/:id/edit', component: UserUpdateComponent }
];

/** Everything under /admin, in one lazy file: whoever opens one of these pages uses the others too. */
@NgModule({
  imports: [ProductModule, UserModule, RouterModule.forChild(routes)]
})
export class AdminModule {}
