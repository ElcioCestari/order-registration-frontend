/** Configuração por variáveis de ambiente, com o padrão do ambiente descartável do QA. */
export const API_URL = (process.env.E2E_API_URL ?? 'http://localhost:8081').replace(/\/$/, '');
export const BASE_URL = (process.env.E2E_BASE_URL ?? 'http://localhost:4300').replace(/\/$/, '');
export const ADMIN_USER = process.env.E2E_ADMIN_USER ?? 'admin';
export const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? 'Baseline-Admin-123';
/** Endereço para o qual o front foi compilado (environment.ts). */
export const COMPILED_API_URL = 'http://localhost:8080';
export const PASSWORD = 'Smoke-Pass-123';
