import { UntypedFormGroup } from '@angular/forms';
import { FieldErrors } from '../core/http/api-error';

/**
 * Puts the API's field errors on the form's controls of the same name, as { server: message }. Angular
 * runs the validators again on the next change to the field, which drops the error: it was about the old
 * value. Fields the form does not have are skipped, so the caller still shows a general message.
 */
export function showFieldErrors(form: UntypedFormGroup, fieldErrors: FieldErrors): void {
  for (const [field, message] of Object.entries(fieldErrors)) {
    const control = form.get(field);
    // setErrors replaces: keep what the validators already found
    control?.setErrors({ ...control.errors, server: message });
    // mat-error only shows on a touched field
    control?.markAsTouched();
  }
}
