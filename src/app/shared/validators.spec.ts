import { FormControl } from '@angular/forms';
import { integer, maxDecimals, notBlank } from './validators';

describe('validators', () => {
  const errorsOf = (validator: (control: FormControl) => unknown, value: unknown) => validator(new FormControl(value));

  describe('notBlank', () => {
    it('refuses a value made only of spaces, which the backend\'s @NotEmpty would take', () => {
      expect(errorsOf(notBlank, '   ')).toEqual({ blank: true });
    });

    it('accepts text, and leaves an empty value to "required"', () => {
      expect(errorsOf(notBlank, ' Mouse ')).toBeNull();
      expect(errorsOf(notBlank, '')).toBeNull();
      expect(errorsOf(notBlank, null)).toBeNull();
    });
  });

  describe('maxDecimals(2)', () => {
    const cents = maxDecimals(2);

    it('accepts whole numbers and cents', () => {
      expect(errorsOf(cents, 10)).toBeNull();
      expect(errorsOf(cents, 10.5)).toBeNull();
      expect(errorsOf(cents, 9999.99)).toBeNull();
      // 0.1 + 0.2 style float noise must not count as a third decimal
      expect(errorsOf(cents, 0.29)).toBeNull();
    });

    it('refuses fractions of a cent', () => {
      expect(errorsOf(cents, 10.005)).toEqual({ maxDecimals: { max: 2 } });
    });

    it('leaves an empty value to "required"', () => {
      expect(errorsOf(cents, null)).toBeNull();
      expect(errorsOf(cents, '')).toBeNull();
    });
  });

  describe('integer', () => {
    it('refuses 1.5 units, which the API could not read as an Integer', () => {
      expect(errorsOf(integer, 1.5)).toEqual({ integer: true });
    });

    it('accepts whole numbers and an empty value', () => {
      expect(errorsOf(integer, 0)).toBeNull();
      expect(errorsOf(integer, 12)).toBeNull();
      expect(errorsOf(integer, null)).toBeNull();
    });
  });
});
