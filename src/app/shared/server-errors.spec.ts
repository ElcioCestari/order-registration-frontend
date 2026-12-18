import { UntypedFormControl, UntypedFormGroup, Validators } from '@angular/forms';
import { showFieldErrors } from './server-errors';

describe('showFieldErrors', () => {
  let form: UntypedFormGroup;

  beforeEach(() => {
    form = new UntypedFormGroup({
      name: new UntypedFormControl('x', Validators.required),
      price: new UntypedFormControl(1)
    });
  });

  it('marks only the refused field, visibly', () => {
    showFieldErrors(form, { name: 'já usado' });

    expect(form.get('name')?.errors).toEqual({ server: 'já usado' });
    expect(form.get('name')?.touched).toBeTrue();
    expect(form.get('price')?.valid).toBeTrue();
  });

  it('is gone once the field changes, so the form can be sent again', () => {
    showFieldErrors(form, { name: 'já usado' });
    expect(form.valid).toBeFalse();

    form.get('name')?.setValue('y');

    expect(form.valid).toBeTrue();
  });

  it('ignores fields the form does not have', () => {
    showFieldErrors(form, { other: 'x' });

    expect(form.valid).toBeTrue();
  });
});
