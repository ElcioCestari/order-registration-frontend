import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { OrderComponent } from './order/order.component';

/** /orders: what the customer has ordered. */
@NgModule({
  declarations: [OrderComponent],
  imports: [SharedModule, RouterModule.forChild([{ path: ':id', component: OrderComponent }])]
})
export class OrdersModule {}
