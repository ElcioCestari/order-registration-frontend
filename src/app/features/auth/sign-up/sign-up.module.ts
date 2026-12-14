import { NgModule } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { AuthPageModule } from '../auth-page/auth-page.module';
import { SignUpComponent } from './sign-up.component';

/** /sign-up: a visitor creates a customer account. */
@NgModule({
  declarations: [SignUpComponent],
  imports: [AuthPageModule, ReactiveFormsModule, RouterModule.forChild([{ path: '', component: SignUpComponent }])]
})
export class SignUpModule {}
