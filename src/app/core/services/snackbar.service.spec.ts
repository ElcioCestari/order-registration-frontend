import { HttpErrorResponse } from '@angular/common/http';
import { MatLegacySnackBar as MatSnackBar } from '@angular/material/legacy-snack-bar';
import { SnackbarService } from './snackbar.service';

describe('SnackbarService', () => {
  let material: jasmine.SpyObj<MatSnackBar>;
  let service: SnackbarService;

  beforeEach(() => {
    material = jasmine.createSpyObj<MatSnackBar>('MatSnackBar', ['open']);
    service = new SnackbarService(material);
  });

  it('says what failed and why', () => {
    service.showError('Não foi possível salvar o produto', new HttpErrorResponse({ status: 0 }));

    expect(material.open.calls.mostRecent().args[0]).toBe(
      'Não foi possível salvar o produto. Sem conexão com o servidor. Tente novamente em instantes.'
    );
  });

  [401, 403].forEach(status => {
    it(`leaves a ${status} to the auth interceptor, which already spoke`, () => {
      service.showError('Não foi possível salvar o produto', new HttpErrorResponse({ status }));

      expect(material.open).not.toHaveBeenCalled();
    });
  });
});
