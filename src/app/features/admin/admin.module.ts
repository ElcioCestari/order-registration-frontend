import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AdminOrderComponent } from './orders/admin-order/admin-order.component';
import { AdminOrdersComponent } from './orders/admin-orders/admin-orders.component';
import { OrderAdminModule } from './orders/order-admin.module';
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
  { path: 'products', component: ProductListComponent },
  { path: 'products/new', component: ProductCreateComponent },
  { path: 'products/:id/edit', component: ProductUpdateComponent },
  { path: 'users', component: UserListComponent },
  { path: 'users/new', component: UserCreateComponent },
  { path: 'users/:id/edit', component: UserUpdateComponent },
  { path: 'orders', component: AdminOrdersComponent },
  { path: 'orders/:id', component: AdminOrderComponent }
];

/** Everything under /admin, in one lazy file: whoever opens one of these pages uses the others too. */
@NgModule({
  imports: [ProductModule, UserModule, OrderAdminModule, RouterModule.forChild(routes)]
})
export class AdminModule {}
