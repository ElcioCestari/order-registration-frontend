import { HTTP_INTERCEPTORS, provideHttpClient, withInterceptorsFromDi, withXhr } from '@angular/common/http';
import { NgModule } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatRippleModule } from '@angular/material/core';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { BrowserModule } from '@angular/platform-browser';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { ShellComponent } from './core/layout/shell/shell.component';
import { SidebarComponent } from './core/layout/sidebar/sidebar.component';
import { TopbarComponent } from './core/layout/topbar/topbar.component';
import { LOCALE_PROVIDERS } from './core/locale';
import { NotFoundComponent } from './core/not-found/not-found.component';
import { AuthInterceptorService } from './core/services/auth-interceptor.service';
import { HomeComponent } from './features/home/home.component';
import { PageHeaderModule } from './shared/page-header.module';

/**
 * What every visit downloads: the shell, the home and the "not found" page. Never import SharedModule or
 * a feature module here: it would pull the tables, selects and dialogs into the first download, and the
 * lazy routes would have little left to defer.
 */
@NgModule({
  declarations: [AppComponent, ShellComponent, TopbarComponent, SidebarComponent, NotFoundComponent, HomeComponent],
  bootstrap: [AppComponent],
  imports: [
    BrowserModule,
    AppRoutingModule,
    BrowserAnimationsModule,
    PageHeaderModule,
    MatButtonModule,
    MatCardModule,
    MatDividerModule,
    MatIconModule,
    MatMenuModule,
    MatRippleModule,
    MatSidenavModule,
    MatSnackBarModule
  ],
  providers: [
    ...LOCALE_PROVIDERS,
    {
      provide: HTTP_INTERCEPTORS,
      useClass: AuthInterceptorService,
      multi: true
    },
    provideHttpClient(withXhr(), withInterceptorsFromDi())
  ]
})
export class AppModule {}
