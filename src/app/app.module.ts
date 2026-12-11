import {NgModule} from '@angular/core';
import {BrowserModule} from '@angular/platform-browser';
import {AppRoutingModule} from './app-routing.module';
import {AppComponent} from './app.component';
import {BrowserAnimationsModule} from '@angular/platform-browser/animations';
import {HeaderComponent} from './core/header/header.component';
import {NavComponent} from './core/nav/nav.component';
import {NotFoundComponent} from './core/not-found/not-found.component';
import {FooterComponent} from './core/footer/footer.component';
import {HTTP_INTERCEPTORS, HttpClientModule} from '@angular/common/http';
import {FormsModule} from '@angular/forms';
import {ConfirmDialogComponent} from './core/components/confirm-dialog/confirm-dialog.component';
import {NavMobileComponent} from './core/nav/nav-mobile/nav-mobile.component';
import {HomeComponent} from './home/home.component';
import {AuthInterceptorService} from './core/services/auth-interceptor.service';
import {MaterialModule} from "./material/material.module";
import {ProductModule} from "./product/product.module";
import {UserModule} from "./user/user.module";
import {LOCALE_PROVIDERS} from './core/locale';

@NgModule({
  declarations: [
    AppComponent,
    HeaderComponent,
    NavComponent,
    NotFoundComponent,
    FooterComponent,
    ConfirmDialogComponent,
    NavMobileComponent,
    HomeComponent
  ],
  imports: [
    BrowserModule,
    HttpClientModule,
    AppRoutingModule,
    BrowserAnimationsModule,
    MaterialModule,
    FormsModule,
    ProductModule,
    UserModule
  ],
  providers: [
    ...LOCALE_PROVIDERS,
    {
      provide: HTTP_INTERCEPTORS,
      useClass: AuthInterceptorService,
      multi: true
    }
  ],
  bootstrap: [AppComponent]
})
export class AppModule {
}
