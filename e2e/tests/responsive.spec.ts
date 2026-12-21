import { randomUUID } from 'node:crypto';
import { test, expect } from '../helpers/fixtures';
import { adminApi, adminCredentials, apiAs, createCustomer, createProduct, placeOrder } from '../helpers/api';
import { horizontalOverflow, loginViaUi } from '../helpers/ui';

// Suíte: S13

test('S13 @smoke celular (390 px): listas viram cartões e não há rolagem horizontal', async ({ browser }) => {
  const admin = await adminApi();
  const customerData = await createCustomer();
  const customer = await apiAs(customerData);
  const product = await createProduct(admin, { price: 20, stock: 5 });
  const order = await (await placeOrder(customer, [{ productId: product.id, quantity: 1 }], randomUUID())).json();
  expect(order.id).toBeTruthy();

  const pages: { as: 'admin' | 'customer'; path: string; list: string }[] = [
    { as: 'admin', path: '/admin/products', list: 'Lista de produtos' },
    { as: 'admin', path: '/admin/users', list: 'Lista de usuários' },
    { as: 'admin', path: '/admin/orders', list: 'Pedidos' },
    { as: 'customer', path: '/orders', list: 'Meus pedidos' }
  ];

  for (const who of ['admin', 'customer'] as const) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'pt-BR' });
    const page = await context.newPage();
    // mesma reescrita de URL da API que o fixture faz (este teste cria os próprios contextos)
    await page.route('http://localhost:8080/**', route =>
      route.continue({
        url: route
          .request()
          .url()
          .replace('http://localhost:8080', process.env.E2E_API_URL ?? 'http://localhost:8081')
      })
    );
    if (who === 'admin') {
      await loginViaUi(page, adminCredentials.username, adminCredentials.password);
    } else {
      await loginViaUi(page, customerData.username, customerData.password);
    }
    for (const target of pages.filter(p => p.as === who)) {
      await page.goto(target.path);
      const cards = page.getByRole('list', { name: target.list });
      await expect(cards, `${target.path} deve mostrar cartões`).toBeVisible();
      await expect(page.getByRole('table'), `${target.path} não deve ter tabela`).toHaveCount(0);
      expect(await horizontalOverflow(page), `${target.path} sem rolagem horizontal`).toBeLessThanOrEqual(0);
    }
    await context.close();
  }

  await customer.dispose();
  await admin.dispose();
});
