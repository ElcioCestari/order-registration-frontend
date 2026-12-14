import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { CartComponent } from './cart/cart.component';
import { QuantityInputComponent } from './quantity-input/quantity-input.component';

/** /cart: what the customer is about to order. The cart itself is core/cart, which the topbar also reads. */
@NgModule({
  declarations: [CartComponent, QuantityInputComponent],
  imports: [SharedModule, RouterModule.forChild([{ path: '', component: CartComponent }])]
})
export class CartModule {}
