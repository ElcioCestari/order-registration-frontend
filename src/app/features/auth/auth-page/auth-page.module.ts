import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { SharedModule } from '../../../shared/shared.module';
import { AuthPageComponent } from './auth-page.component';

/** What the login and the sign-up share; each is a lazy page of its own. */
@NgModule({
  declarations: [AuthPageComponent],
  imports: [SharedModule, RouterModule],
  exports: [AuthPageComponent, SharedModule]
})
export class AuthPageModule {}
