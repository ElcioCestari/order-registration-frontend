# order-registration-frontend

Frontend Angular 13 / Angular Material 13 da API `../order-registration-api`. Plano geral e estado das etapas:
`FRONTEND_EVOLUTION_PLAN.md` (a numeração "PR 3.4" etc. vem de lá).

## Comandos (Node 16 no CI e no Dockerfile; Angular 13 não suporta Node mais novo)

- `npm ci`
- `npm run test:ci` — Karma/Jasmine headless
- `npm run lint` (`--max-warnings 0`) e `npm run format:check` — ambos falham o CI; `npm run format` aplica o Prettier
- `npx ng build` — build de produção com budgets
- `npm start` — dev server em :4200; API em `src/environments/*` (em produção, `API_URL` via `docker/40-runtime-config.sh`)

## Estrutura

- `core/` — singleton: `api/` (serviços + tipos por DTO), `cart/`, `guards/`, `http/` (parser do `ErrorModel`),
  `layout/` (shell, topbar, sidebar), `services/` (auth, interceptor), `model/`.
- `features/<área>/` — uma pasta por área, **carregada sob demanda** (`loadChildren` em `app-routing.module.ts`):
  `admin`, `auth`, `cart`, `catalog`, `home`, `orders`. Telas novas nascem como feature lazy com módulo próprio.
- `shared/` — `SharedModule`, componentes de estado (loading/vazio/erro), `status-badge`, pipes de rótulo, validadores.

## Regras

- Papéis: `ADMIN` e `CUSTOMER`. Acesso por `RoleGuard` + `data.roles` na rota; ADMIN vê o catálogo mas não compra.
- Credencial (HTTP Basic) só vai para a URL da API; o interceptor trata 401 uma única vez.
- Pedido: enviar só `productId`/`quantity` + `Idempotency-Key`. Reusar a **mesma** chave na retentativa; trocar a chave
  quando o carrinho mudar. Pagamento: só `orderId`/`method`. Nunca enviar preço, total ou `customerId`.
- Carrinho é por usuário (não vaza entre contas no mesmo navegador).
- Botões/ações de envio não podem disparar duas requisições (duplo clique); telas desligam subscriptions ao sair.
- Sem enum cru na interface: use `shared/labels.ts`/pipes. Moeda e datas em pt-BR. Ícones com `aria-hidden`,
  botões de ícone com `aria-label`; o lint de acessibilidade de templates é erro.
- Toda mudança de comportamento leva spec (`*.spec.ts` ao lado do arquivo).

## Convenções

- Commits em inglês, Conventional Commits; uma branch por PR pequeno (`feat/...`, `fix/...`, `ci/...`), merge via PR.
- Prettier: 120 colunas, aspas simples, sem vírgula final.
- Contrato do backend mudou? Atualize `core/api/*-api.ts` e o plano, não espalhe tipos pelas telas.

## Plano e estado atual

Plano do frontend: `FRONTEND_EVOLUTION_PLAN.md` (etapas e PRs). Plano de evolução do sistema todo (API + decisões D1–D12,
propostas por passo): https://claude.ai/artifact/CeQJfczr567wX8EYaT19SA (doc privado do Claude; a API está com os
passos 1–16 concluídos).

- Forma de trabalho: um conceito por passo, relatório ao fim (arquivos, decisões, testes, pendências) e pausa para revisão.
- Estado (atualizar a cada PR): etapa 3 (jornada de compra): 3.1–3.5 no `main` (checkout #32, pagamento #34).
  Próximo: 3.6 Meus pedidos (lista `GET /orders`, detalhe, timeline, "Comprar novamente"), depois 3.7 home do CUSTOMER
  e a etapa 4 (admin). O backend só recebe trabalho novo depois do front.
- Testes locais: precisam de Chrome (`CHROME_BIN`) e Node 16.
