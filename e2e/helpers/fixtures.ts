import { test as base, expect, Page } from '@playwright/test';
import { API_URL, COMPILED_API_URL } from './env';

/**
 * O front compilado chama http://localhost:8080. Se a API do teste está em outro endereço, as chamadas da UI são
 * reescritas aqui, para nunca chegar na API do desenvolvimento por engano.
 */
export const test = base.extend<{ page: Page }>({
  page: async ({ page }, use) => {
    await page.route(`${COMPILED_API_URL}/**`, route => {
      const url = route.request().url().replace(COMPILED_API_URL, API_URL);
      return route.continue({ url });
    });
    await use(page);
  }
});

export { expect };
