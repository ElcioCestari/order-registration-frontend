import { Page, expect } from '@playwright/test';

/** Entra pela tela de login e espera sair dela. */
export async function loginViaUi(page: Page, username: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Usuário').fill(username);
  await page.getByLabel('Senha', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

/** Maior rolagem horizontal da área de conteúdo (no layout, o scroll é do mat-sidenav-content, não do documento). */
export async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(() => {
    const content = document.querySelector('mat-sidenav-content');
    const scrollers = [document.documentElement, content].filter((e): e is Element => !!e);
    return Math.max(...scrollers.map(e => e.scrollWidth - e.clientWidth));
  });
}
