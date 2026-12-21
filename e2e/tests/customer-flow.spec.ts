import { test, expect } from '../helpers/fixtures';
import { adminApi, apiAs, createCustomer, createProduct } from '../helpers/api';
import { uid } from '../helpers/data';
import { loginViaUi } from '../helpers/ui';

// Suíte: S11

test('S11 @smoke cliente compra: catálogo, carrinho, pedido, pagamento e "Pedido confirmado"', async ({ page }) => {
  const admin = await adminApi();
  const customerData = await createCustomer();
  // preço mínimo e ordenação por menor preço mantêm o produto na primeira página do catálogo
  const product = await createProduct(admin, { name: `Fluxo ${uid()}`, price: 0.01, cost: 0.01, stock: 5 });

  await loginViaUi(page, customerData.username, customerData.password);
  await page.goto('/catalog?sort=price-asc');
  const add = page.getByRole('button', { name: `Adicionar ${product.name} ao carrinho` });
  await add.click();
  await expect(page.getByText('1 no carrinho')).toBeVisible();

  await page.getByRole('link', { name: /Carrinho, 1 unidade/ }).click();
  await expect(page).toHaveURL(/\/cart/);
  await expect(page.getByRole('heading', { name: product.name })).toBeVisible();
  await page.getByRole('button', { name: 'Fazer pedido' }).click();

  await expect(page).toHaveURL(/\/orders\/[^/]+\/payment/);
  await expect(page.getByText('Aguardando pagamento')).toBeVisible();
  await page.getByRole('radio', { name: 'Pix' }).check();
  await page.getByRole('button', { name: /^Pagar/ }).click();
  await expect(page.getByRole('heading', { name: 'Pedido confirmado' })).toBeVisible();

  // carrinho esvaziado
  await page.goto('/cart');
  await expect(page.getByText('Seu carrinho está vazio')).toBeVisible();

  // o pedido está na lista do cliente e Confirmado na API
  await page.goto('/orders');
  const table = page.getByRole('table', { name: 'Meus pedidos' });
  await expect(table.getByText('Confirmado')).toBeVisible();
  const api = await apiAs(customerData);
  const orders = await (await api.get('/orders')).json();
  expect(orders.content).toHaveLength(1);
  expect(orders.content[0].status).toBe('CONFIRMED');

  await api.dispose();
  await admin.dispose();
});
