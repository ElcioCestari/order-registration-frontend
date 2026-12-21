import { randomUUID } from 'node:crypto';
import { test, expect } from '../helpers/fixtures';
import { adminApi, apiAs, createCustomer, createProduct, placeOrder } from '../helpers/api';

// Suíte: S09, S10

test('S09 @smoke pedido é idempotente: mesma chave devolve o mesmo pedido e reserva uma vez', async () => {
  const admin = await adminApi();
  const product = await createProduct(admin, { price: 30, stock: 10 });
  const customer = await apiAs(await createCustomer());
  const key = randomUUID();
  const items = [{ productId: product.id, quantity: 3 }];

  const first = await placeOrder(customer, items, key);
  expect(first.status()).toBe(201);
  const order = await first.json();
  expect(order.status).toBe('PENDING_PAYMENT');
  expect(Number(order.total)).toBe(90);

  const again = await placeOrder(customer, items, key);
  expect(again.ok()).toBeTruthy();
  expect((await again.json()).id).toBe(order.id);

  const mine = await (await customer.get('/orders')).json();
  expect(mine.content.filter((o: { id: string }) => o.id === order.id)).toHaveLength(1);
  expect(mine.content).toHaveLength(1);

  const stock = await (await admin.get(`/admin/inventory?productIds=${product.id}`)).json();
  const item = (Array.isArray(stock) ? stock : stock.content)[0];
  expect(item.reserved).toBe(3);
  expect(item.available).toBe(7);

  await customer.dispose();
  await admin.dispose();
});

test('S10 @smoke pagamento PIX aprova, confirma o pedido e baixa o estoque', async () => {
  const admin = await adminApi();
  const product = await createProduct(admin, { price: 25, stock: 5 });
  const customer = await apiAs(await createCustomer());
  const order = await (await placeOrder(customer, [{ productId: product.id, quantity: 2 }], randomUUID())).json();

  const pay = await customer.post('/payments', { data: { orderId: order.id, method: 'PIX' } });
  expect(pay.status()).toBe(201);
  expect((await pay.json()).status).toBe('APPROVED');

  const after = await (await customer.get(`/orders/${order.id}`)).json();
  expect(after.status).toBe('CONFIRMED');

  const stock = await (await admin.get(`/admin/inventory?productIds=${product.id}`)).json();
  const item = (Array.isArray(stock) ? stock : stock.content)[0];
  expect(item.reserved).toBe(0);
  expect(item.physical).toBe(3);

  await customer.dispose();
  await admin.dispose();
});
