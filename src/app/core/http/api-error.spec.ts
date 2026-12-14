import { HttpErrorResponse } from '@angular/common/http';
import { errorMessage, errorReason, toApiError } from './api-error';

const failed = (status: number, error: unknown = null) => new HttpErrorResponse({ status, error });
/** The body of handleMethodArgumentNotValid: it has no message, only the list. */
const refused = failed(400, {
  httpStatus: 'BAD_REQUEST',
  message: null,
  errorList: [
    { field: 'name', rejectValue: '', message: 'não deve estar vazio' },
    { field: 'unitPurchaseSale', rejectValue: 0, message: 'deve ser maior que 0' },
    { field: 'unitPurchaseSale', rejectValue: 0, message: 'outra regra' }
  ]
});

describe('toApiError', () => {
  it('reads the status and the message of the ErrorModel', () => {
    const error = failed(404, { httpStatus: 'NOT_FOUND', message: 'Product not found with id: p1', errorList: null });

    expect(toApiError(error)).toEqual({ status: 404, message: 'Product not found with id: p1', fieldErrors: {} });
  });

  it('keeps the first message of each refused field', () => {
    expect(toApiError(refused).fieldErrors).toEqual({
      name: 'não deve estar vazio',
      unitPurchaseSale: 'deve ser maior que 0'
    });
  });

  it('survives bodies that are not an ErrorModel: HTML from a proxy, no body, a network failure', () => {
    expect(toApiError(failed(502, '<html>Bad Gateway</html>'))).toEqual({
      status: 502,
      message: undefined,
      fieldErrors: {}
    });
    expect(toApiError(failed(500)).fieldErrors).toEqual({});
    expect(toApiError(failed(0, new ProgressEvent('error'))).status).toBe(0);
  });

  it('has no status for something that is not an HTTP error', () => {
    expect(toApiError(new TypeError('x is undefined')).status).toBeUndefined();
    expect(toApiError(undefined).status).toBeUndefined();
  });
});

describe('errorReason', () => {
  it('tells no connection, not found and a broken server apart (B8, B17)', () => {
    expect(errorReason(failed(0))).toContain('Sem conexão com o servidor');
    expect(errorReason(failed(404))).toContain('não foi encontrado');
    expect(errorReason(failed(500))).toContain('O servidor encontrou um erro');
    expect(errorReason(failed(503))).toContain('O servidor encontrou um erro');
  });

  it('sends the user to the fields when the API refused some', () => {
    expect(errorReason(refused)).toBe('Confira os dados informados.');
  });

  it('lets the screen say what a status means for its request', () => {
    expect(errorReason(failed(409), { 409: 'Abaixo do reservado.' })).toBe('Abaixo do reservado.');
    expect(errorReason(failed(500), { 409: 'Abaixo do reservado.' })).toContain('O servidor encontrou um erro');
  });

  it("never shows the API's own message, written for developers", () => {
    expect(errorMessage('Não foi possível salvar', failed(404, { message: 'Product not found with id: p1' }))).toBe(
      'Não foi possível salvar. O item não foi encontrado; ele pode ter sido removido.'
    );
  });
});
