import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { PageHeaderComponent } from './ui/page-header.component';

/** Apart from SharedModule so the home, loaded at startup, can use it without the rest. */
@NgModule({
  declarations: [PageHeaderComponent],
  imports: [CommonModule],
  exports: [PageHeaderComponent]
})
export class PageHeaderModule {}
