import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { SharedModule } from '../../../shared/shared.module';
import { AdminOrderComponent } from './admin-order/admin-order.component';
import { AdminOrdersComponent } from './admin-orders/admin-orders.component';

/** The ADMIN's order pages: read only. */
@NgModule({
  declarations: [AdminOrdersComponent, AdminOrderComponent],
  imports: [SharedModule, RouterModule]
})
export class OrderAdminModule {}
