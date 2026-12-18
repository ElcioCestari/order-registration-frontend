import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatIconModule, MatIconRegistry } from '@angular/material/icon';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { AppComponent } from './app.component';
import { SnackbarService } from './core/services/snackbar.service';
import { provideHttpClient, withInterceptorsFromDi, withXhr } from '@angular/common/http';

describe('AppComponent', () => {
  let router: Router;
  let registry: MatIconRegistry;
  let snackBar: jasmine.SpyObj<SnackbarService>;

  beforeEach(() => {
    const failWith = (error: Error) => () => Promise.reject(error);
    TestBed.configureTestingModule({
      imports: [
        MatIconModule,
        RouterTestingModule.withRoutes([
          // what webpack throws when the file of a lazy module cannot be downloaded
          { path: 'gone', loadChildren: failWith(Object.assign(new Error('gone'), { name: 'ChunkLoadError' })) },
          { path: 'broken', loadChildren: failWith(new Error('a bug')) }
        ])
      ],
      providers: [provideHttpClient(withXhr(), withInterceptorsFromDi()), provideHttpClientTesting()]
    });
    router = TestBed.inject(Router);
    registry = TestBed.inject(MatIconRegistry);
    snackBar = jasmine.createSpyObj<SnackbarService>('SnackbarService', ['show']);
    new AppComponent(registry, router, snackBar);
  });

  it('makes <mat-icon> use the self-hosted Outlined icon font', () => {
    // the class that outlined.css (material-icons package) styles; "material-icons" would need a second font
    expect(registry.getDefaultFontSetClass()).toEqual(['material-icons-outlined']);
  });

  it('says so when the file of a lazy page cannot be downloaded', async () => {
    await expectAsync(router.navigateByUrl('/gone')).toBeRejected();

    expect(snackBar.show).toHaveBeenCalledOnceWith(jasmine.stringContaining('Não foi possível abrir a página'), false);
  });

  it('does not blame the connection for other navigation errors', async () => {
    await expectAsync(router.navigateByUrl('/broken')).toBeRejected();

    expect(snackBar.show).not.toHaveBeenCalled();
  });
});
