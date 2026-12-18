import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { OrderComponent } from './order/order.component';
import { PaymentComponent } from './payment/payment.component';

/** /orders: what the customer has ordered. */
@NgModule({
  declarations: [OrderComponent, PaymentComponent],
  imports: [
    SharedModule,
    RouterModule.forChild([
      { path: ':id', component: OrderComponent },
      { path: ':id/payment', component: PaymentComponent }
    ])
  ]
})
export class OrdersModule {}
