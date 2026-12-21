import { test, expect } from '../helpers/fixtures';
import { adminApi, adminCredentials, apiAs, createCustomer, createProduct, placeOrder } from '../helpers/api';
import { randomUUID } from 'node:crypto';
import { uid } from '../helpers/data';
import { loginViaUi } from '../helpers/ui';

// Suíte: S07, S12

/** "R$ 1.234,56" -> 1234.56 */
const toNumber = (text: string) => Number(text.replace(/[^\d,-]/g, '').replace(',', '.'));

test('S07 @smoke admin produtos: lista, filtro Inativos e ordenação por Venda batem com a API', async ({ page }) => {
  const admin = await adminApi();
  const tag = uid();
  const active = await createProduct(admin, { name: `Lista ${tag} ativo`, price: 33.3 });
  expect(active.status).toBe('ACTIVE');
  const inactive = await createProduct(admin, { name: `Lista ${tag} inativo`, price: 44.4 });
  expect((await admin.post(`/admin/products/${inactive.id}/deactivate`)).status()).toBe(200);

  await loginViaUi(page, adminCredentials.username, adminCredentials.password);
  await page.goto('/admin/products');
  const table = page.getByRole('table', { name: 'Lista de produtos' });
  await expect(table).toBeVisible();

  // filtro Inativos: contagem e linhas iguais ao que a API devolve
  await page.getByRole('button', { name: 'Inativos' }).click();
  await expect(page.getByRole('button', { name: 'Inativos' })).toHaveAttribute('aria-pressed', 'true');
  const apiInactive = await (await admin.get('/admin/products?status=INACTIVE&size=100')).json();
  const total = apiInactive.totalElements as number;
  await expect(page.locator('#product-count')).toContainText(`${total} ${total === 1 ? 'produto' : 'produtos'}`);
  // numa base com muitos inativos o produto pode estar em outra página: o que vale é toda linha ser Inativa
  const rows = table.locator('tr.mat-mdc-row');
  await expect(rows.first()).toBeVisible();
  await expect(rows.filter({ hasNotText: 'Inativo' })).toHaveCount(0);
  await expect(table.getByRole('cell', { name: active.name, exact: true })).toHaveCount(0);

  // volta a Todos e ordena por Venda
  await page.getByRole('button', { name: 'Todos' }).click();
  const apiAll = (await (await admin.get('/admin/products?size=5')).json()).totalElements as number;
  await expect(page.locator('#product-count')).toContainText(`${apiAll} produtos`);
  await page.getByRole('columnheader', { name: 'Venda' }).click();
  await expect(page.getByRole('columnheader', { name: 'Venda' })).toHaveAttribute('aria-sort', 'ascending');
  // a lista recarrega do servidor depois do clique: espera até as linhas aparecerem em ordem crescente
  const sellPrices = async () => (await table.locator('td.mat-column-sell').allInnerTexts()).map(toNumber);
  await expect
    .poll(async () => {
      const prices = await sellPrices();
      return prices.length > 1 && prices.every((p, i) => i === 0 || prices[i - 1] <= p);
    })
    .toBe(true);

  await admin.dispose();
});

test('S12 @smoke admin pedidos: filtro Confirmado mostra os mesmos pedidos que a API', async ({ page }) => {
  const admin = await adminApi();
  const customerData = await createCustomer();
  const customer = await apiAs(customerData);
  const product = await createProduct(admin, { price: 15, stock: 5 });
  const order = await (await placeOrder(customer, [{ productId: product.id, quantity: 1 }], randomUUID())).json();
  expect((await customer.post('/payments', { data: { orderId: order.id, method: 'PIX' } })).status()).toBe(201);
  // um segundo pedido, que fica pendente e não pode aparecer no filtro Confirmado
  const pending = await (await placeOrder(customer, [{ productId: product.id, quantity: 1 }], randomUUID())).json();

  await loginViaUi(page, adminCredentials.username, adminCredentials.password);
  await page.goto('/admin/orders');
  await page.getByRole('button', { name: 'Confirmado' }).click();
  await expect(page.getByRole('button', { name: 'Confirmado' })).toHaveAttribute('aria-pressed', 'true');

  const table = page.getByRole('table', { name: 'Pedidos' });
  await expect(table.getByRole('link', { name: order.id.slice(0, 8) })).toBeVisible();
  await expect(table.getByRole('link', { name: pending.id.slice(0, 8) })).toHaveCount(0);

  const apiPage = await (await admin.get('/admin/orders?status=CONFIRMED&size=10')).json();
  const expectedIds: string[] = apiPage.content.map((o: { id: string }) => o.id.slice(0, 8));
  const shown = await table.locator('a.number').allInnerTexts();
  expect(shown.sort()).toEqual(expectedIds.sort());
  // todas as linhas estão Confirmadas
  await expect(table.locator('tr.mat-mdc-row').filter({ hasText: 'Confirmado' })).toHaveCount(shown.length);
  // o total do pedido na linha bate com a API
  const row = table.locator('tr.mat-mdc-row').filter({ hasText: order.id.slice(0, 8) });
  expect(toNumber(await row.locator('td.total').innerText())).toBe(Number(order.total));

  await customer.dispose();
  await admin.dispose();
});
