import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { DEFAULT_CURRENCY_CODE, LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { LOCALE_PROVIDERS } from './locale';

describe('App locale (pt-BR)', () => {
  let locale: string;
  let currencyCode: string;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: LOCALE_PROVIDERS });
    locale = TestBed.inject(LOCALE_ID);
    currencyCode = TestBed.inject(DEFAULT_CURRENCY_CODE);
  });

  // Intl puts a no-break space (U+00A0) between the symbol and the number
  it('formats money as R$ 1.299,90, not R$1,299.90 (B9)', () => {
    expect(new CurrencyPipe(locale, currencyCode).transform(1299.9)).toBe('R$ 1.299,90');
  });

  it('uses BRL when the template names no currency', () => {
    expect(new CurrencyPipe(locale, currencyCode).transform(10)).toBe('R$ 10,00');
  });

  it('formats dates as day/month/year', () => {
    expect(new DatePipe(locale).transform(new Date(2026, 11, 10), 'shortDate')).toBe('10/12/2026');
  });

  it('formats numbers with a dot for thousands and a comma for decimals', () => {
    expect(new DecimalPipe(locale).transform(12345.6, '1.1-1')).toBe('12.345,6');
  });
});
