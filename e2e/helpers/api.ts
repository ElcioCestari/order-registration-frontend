import { APIRequestContext, request } from '@playwright/test';
import { ADMIN_PASSWORD, ADMIN_USER, API_URL } from './env';
import { uniqueProductName, uniqueUser } from './data';

export interface Credentials {
  username: string;
  password: string;
}

const basic = ({ username, password }: Credentials) =>
  'Basic ' + Buffer.from(`${username}:${password}`).toString('base64');

export const adminCredentials: Credentials = { username: ADMIN_USER, password: ADMIN_PASSWORD };

/** Cliente HTTP da API com HTTP Basic (a API não tem sessão). Cada chamada devolve a Response do Playwright. */
export async function apiAs(credentials: Credentials): Promise<APIRequestContext> {
  return request.newContext({
    baseURL: API_URL,
    extraHTTPHeaders: { Authorization: basic(credentials), Accept: 'application/json' }
  });
}

export const adminApi = () => apiAs(adminCredentials);

/** Chamada sem credencial (login errado, anônimo). */
export const anonymousApi = () =>
  request.newContext({ baseURL: API_URL, extraHTTPHeaders: { Accept: 'application/json' } });

export interface NewProduct {
  name?: string;
  price?: number;
  cost?: number;
  stock?: number;
}

/** Cria um produto ativo (nome único) e ajusta o estoque físico. Devolve o produto como a API respondeu. */
export async function createProduct(
  admin: APIRequestContext,
  { name, price = 19.9, cost = 10, stock = 10 }: NewProduct = {}
) {
  const created = await admin.post('/admin/products', {
    data: {
      name: name ?? uniqueProductName(),
      description: 'Criado pelo teste E2E',
      unitPurchasePrice: cost,
      unitPurchaseSale: price,
      category: 'ELETRONIC'
    }
  });
  if (created.status() !== 201) {
    throw new Error(`POST /admin/products => ${created.status()} ${await created.text()}`);
  }
  const product = await created.json();
  const inventory = await admin.patch(`/admin/inventory/${product.id}`, { data: { physical: stock } });
  if (!inventory.ok()) {
    throw new Error(`PATCH /admin/inventory => ${inventory.status()} ${await inventory.text()}`);
  }
  return product as { id: string; name: string; unitPurchaseSale: string; status: string };
}

/** Cria um cliente pela API pública de cadastro. */
export async function createCustomer() {
  const user = uniqueUser();
  const anonymous = await anonymousApi();
  const response = await anonymous.post('/users/sign-up', { data: user });
  if (!response.ok()) {
    throw new Error(`POST /users/sign-up => ${response.status()} ${await response.text()}`);
  }
  await anonymous.dispose();
  return user;
}

/** Cria um pedido do cliente e devolve a resposta. */
export async function placeOrder(
  customer: APIRequestContext,
  items: { productId: string; quantity: number }[],
  key: string
) {
  return customer.post('/orders', { data: { items }, headers: { 'Idempotency-Key': key } });
}
