import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { DEFAULT_CURRENCY_CODE, LOCALE_ID, Provider } from '@angular/core';

// Angular ships only en-US: the pt-BR rules (separators, date order, month names) must be registered
// before any pipe formats with them. Importing this file does it.
registerLocaleData(localePt, 'pt-BR');

/**
 * The app formats for Brazil: currency, decimal and date pipes use pt-BR (R$ 1.299,90, 10/12/2026), and
 * `| currency` without arguments means BRL. Price inputs stay type="number", which always takes a dot.
 */
export const LOCALE_PROVIDERS: Provider[] = [
  { provide: LOCALE_ID, useValue: 'pt-BR' },
  { provide: DEFAULT_CURRENCY_CODE, useValue: 'BRL' }
];
