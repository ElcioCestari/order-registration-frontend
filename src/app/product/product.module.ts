import {NgModule} from '@angular/core';
import {ProductListComponent} from "./components/product-list/product-list.component";
import {ProductUpdateComponent} from "./components/product-update/product-update.component";
import {QuantityPatchComponent} from "./components/product-patch/quantity-patch/quantity-patch.component";
import {CommonModule} from "@angular/common";
import { SharedModule } from '../shared/shared.module';
import {FormsModule, ReactiveFormsModule} from "@angular/forms";
import {ProductCreateComponent} from "./components/product-create/product-create.component";
import { ProductFormComponent } from './components/product-form/product-form.component';


@NgModule({
  declarations: [
    ProductListComponent,
    QuantityPatchComponent,
    ProductUpdateComponent,
    ProductCreateComponent,
    ProductFormComponent
  ],
  imports: [
    CommonModule,
    SharedModule,
    FormsModule,
    ReactiveFormsModule
  ]
})
export class ProductModule {
}
