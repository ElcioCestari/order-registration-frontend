import { test, expect } from '../helpers/fixtures';
import { adminCredentials, anonymousApi, apiAs, createCustomer } from '../helpers/api';
import { uniqueUser } from '../helpers/data';
import { loginViaUi } from '../helpers/ui';
import { ADMIN_PASSWORD, ADMIN_USER } from '../helpers/env';

// Suíte: S01, S02, S03, S04

test('S01 @smoke login: admin entra (200) e senha errada é recusada (401)', async () => {
  const anonymous = await anonymousApi();
  const basic = (u: string, p: string) => ({ Authorization: 'Basic ' + Buffer.from(`${u}:${p}`).toString('base64') });

  const ok = await anonymous.post('/users/login', { headers: basic(ADMIN_USER, ADMIN_PASSWORD) });
  expect(ok.status()).toBe(200);
  expect(JSON.stringify(await ok.json())).toContain('ADMIN');

  const wrong = await anonymous.post('/users/login', { headers: basic(ADMIN_USER, 'senha-errada-123') });
  expect(wrong.status()).toBe(401);
  await anonymous.dispose();
});

test('S02 @smoke cadastro pela tela cria a conta e já entra na home do cliente', async ({ page }) => {
  const user = uniqueUser('novo');
  await page.goto('/sign-up');
  await page.getByLabel('Nome', { exact: true }).fill(user.name);
  await page.getByLabel('E-mail').fill(user.email);
  await page.getByLabel('Usuário').fill(user.username);
  await page.getByLabel('Senha', { exact: true }).fill(user.password);
  await page.getByRole('button', { name: 'Criar conta' }).click();

  await expect(page).not.toHaveURL(/sign-up|login/);
  await expect(page.getByRole('heading', { name: `Olá, ${user.username}` })).toBeVisible();
  await expect(page.getByText('O que você quer fazer hoje?')).toBeVisible();

  // a conta existe de verdade na API
  const api = await apiAs(user);
  expect((await api.post('/users/login')).status()).toBe(200);
  await api.dispose();
});

test('S03 @smoke cliente não acessa o admin: API 403 e a tela volta à home com aviso', async ({ page }) => {
  const customer = await createCustomer();
  const api = await apiAs(customer);
  expect((await api.get('/admin/products')).status()).toBe(403);
  await api.dispose();

  await loginViaUi(page, customer.username, customer.password);
  await page.goto('/admin/products');
  await expect(page.getByText('Você não tem permissão para acessar esta página')).toBeVisible();
  await expect(page).not.toHaveURL(/admin/);
  await expect(page.getByRole('heading', { name: `Olá, ${customer.username}` })).toBeVisible();
});

test('S04 @smoke admin não compra: /cart e /orders voltam à home com aviso', async ({ page }) => {
  await loginViaUi(page, adminCredentials.username, adminCredentials.password);
  for (const path of ['/cart', '/orders']) {
    await page.goto(path);
    await expect(page.getByText('Você não tem permissão para acessar esta página')).toBeVisible();
    await expect(page).not.toHaveURL(new RegExp(path));
    await expect(page.getByRole('heading', { name: `Olá, ${adminCredentials.username}` })).toBeVisible();
  }
});
