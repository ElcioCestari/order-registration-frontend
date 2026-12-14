import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { CatalogComponent } from './catalog/catalog.component';

/** /catalog: what is for sale. */
@NgModule({
  declarations: [CatalogComponent],
  imports: [SharedModule, RouterModule.forChild([{ path: '', component: CatalogComponent }])]
})
export class CatalogModule {}
