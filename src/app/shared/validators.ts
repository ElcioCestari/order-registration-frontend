import { Directive } from '@angular/core';
import { AbstractControl, NG_VALIDATORS, ValidationErrors, Validator, ValidatorFn } from '@angular/forms';

// Validators the backend applies and Angular has no built-in for. Each leaves an empty value alone: that
// is "required"'s job, so an optional field stays optional.

const isEmpty = (value: unknown) => value === null || value === undefined || value === '';

/** Text with something besides spaces: @NotEmpty in the backend takes "   ". */
export const notBlank: ValidatorFn = (control: AbstractControl): ValidationErrors | null =>
  typeof control.value === 'string' && control.value.length > 0 && control.value.trim().length === 0
    ? { blank: true }
    : null;

/** At most `max` decimal places: prices are in cents. */
export function maxDecimals(max: number): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    if (isEmpty(control.value)) {
      return null;
    }
    const value = Number(control.value);
    // rounding to `max` places changes the number only if it had more
    return Number(value.toFixed(max)) === value ? null : { maxDecimals: { max } };
  };
}

/** A whole number: quantities are Integer in the API, and 1.5 would fail to deserialize. */
export const integer: ValidatorFn = (control: AbstractControl): ValidationErrors | null =>
  isEmpty(control.value) || Number.isInteger(Number(control.value)) ? null : { integer: true };

/** `integer` for template-driven forms: <input ngModel appInteger>. */
@Directive({
  selector: '[appInteger][ngModel],[appInteger][formControl],[appInteger][formControlName]',
  providers: [{ provide: NG_VALIDATORS, useExisting: IntegerValidatorDirective, multi: true }]
})
export class IntegerValidatorDirective implements Validator {
  validate(control: AbstractControl): ValidationErrors | null {
    return integer(control);
  }
}
