import { test, expect } from '../helpers/fixtures';
import { adminApi, apiAs, createCustomer, createProduct } from '../helpers/api';
import { uid } from '../helpers/data';

// Suíte: S05, S06, S08

test('S05/S06 @smoke catálogo do cliente: só ativos, sem custo, ordenado por preço', async () => {
  const admin = await adminApi();
  const tag = uid();
  const cheap = await createProduct(admin, { name: `Catalogo ${tag} barato`, price: 11.11, cost: 5 });
  const mid = await createProduct(admin, { name: `Catalogo ${tag} medio`, price: 55.5, cost: 20 });
  const dear = await createProduct(admin, { name: `Catalogo ${tag} caro`, price: 999.99, cost: 400 });
  const inactive = await createProduct(admin, { name: `Catalogo ${tag} inativo`, price: 77.7 });
  expect((await admin.post(`/admin/products/${inactive.id}/deactivate`)).status()).toBe(200);

  const customer = await apiAs(await createCustomer());
  const list = await customer.get('/products?size=10');
  expect(list.status()).toBe(200);
  const page = await list.json();
  const names = page.content.map((p: { name: string }) => p.name);
  expect(names).toContain(cheap.name);
  expect(names).not.toContain(inactive.name);
  for (const p of page.content) {
    expect(p).not.toHaveProperty('unitPurchasePrice');
  }

  // ordenação por preço, do maior ao menor (só os produtos deste teste, os demais da base podem existir)
  const desc = await (await customer.get('/products?sort=unitPurchaseSale,desc&size=50')).json();
  const prices: number[] = desc.content.map((p: { unitPurchaseSale: string }) => Number(p.unitPurchaseSale));
  expect(prices).toEqual([...prices].sort((a, b) => b - a));
  const mine = desc.content
    .filter((p: { name: string }) => p.name.startsWith(`Catalogo ${tag}`))
    .map((p: { id: string }) => p.id);
  expect(mine).toEqual([dear.id, mid.id, cheap.id]);

  await customer.dispose();
  await admin.dispose();
});

test('S08 @smoke admin cria produto e ajusta estoque; ele aparece no catálogo', async () => {
  const admin = await adminApi();
  const name = `Estoque ${uid()}`;
  const created = await admin.post('/admin/products', {
    data: { name, unitPurchasePrice: 8, unitPurchaseSale: 12.5, category: 'ELETRONIC' }
  });
  expect(created.status()).toBe(201);
  const product = await created.json();
  expect(product.status).toBe('ACTIVE');

  const patch = await admin.patch(`/admin/inventory/${product.id}`, { data: { physical: 10 } });
  expect(patch.ok()).toBeTruthy();

  const stock = await (await admin.get(`/admin/inventory?productIds=${product.id}`)).json();
  const item = (Array.isArray(stock) ? stock : stock.content)[0];
  expect(item.physical).toBe(10);
  expect(item.reserved).toBe(0);
  expect(item.available).toBe(10);

  const customer = await apiAs(await createCustomer());
  const one = await customer.get(`/products/${product.id}`);
  expect(one.status()).toBe(200);
  expect((await one.json()).name).toBe(name);

  await customer.dispose();
  await admin.dispose();
});
