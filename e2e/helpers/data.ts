import { randomUUID } from 'node:crypto';

/** Sufixo curto e único: dois testes (ou duas rodadas) nunca compartilham nome. */
export function uid(): string {
  return randomUUID().replace(/-/g, '').slice(0, 10);
}

export function uniqueUser(prefix = 'cli') {
  const id = uid();
  return {
    username: `${prefix}${id}`,
    name: `Cliente ${id}`,
    email: `${prefix}${id}@example.com`,
    password: 'Smoke-Pass-123'
  };
}

export function uniqueProductName(prefix = 'Produto E2E'): string {
  return `${prefix} ${uid()}`;
}
