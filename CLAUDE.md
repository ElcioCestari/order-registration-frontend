# order-registration-frontend

Frontend Angular 22 / Angular Material 22 (NgModules, zone.js) da API `../order-registration-api`. Plano geral e estado das etapas:
`FRONTEND_EVOLUTION_PLAN.md` (a numeração "PR 3.4" etc. vem de lá).

## Comandos (Node 22 no CI e no Dockerfile; o Angular 22 pede Node 22.22.3 ou mais novo)

- `npm ci`
- `npm run test:ci` — Karma/Jasmine headless
- `npm run lint` (`--max-warnings 0`) e `npm run format:check` — ambos falham o CI; `npm run format` aplica o Prettier
- `npx ng build` — build de produção (builder `application`/esbuild, saída em `dist/.../browser`) com budgets
- `npm run e2e:smoke` — testes E2E @smoke (Playwright) em `e2e/`, locais: sobe API e front descartáveis; ver `e2e/README.md`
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
- Estado (atualizar a cada PR), em 2026-12-21: etapas 0 a 5 completas no `main`. Etapa 5 (atualização tecnológica) feita
  em um PR só, em saltos de um major (13.4 → 14 → 15 → MDC do Material → 16 → 17 com builder esbuild → 18 → 19 → 20 → 21 → 22,
  TypeScript 6, ESLint 9 com `eslint.config.js`). A linha de base visual (capturas do Angular 13) fica fora do repositório.
  A primeira rodada de QA foi corrigida (listas de pedidos viram cartões abaixo de 600 px e rolam dentro da caixa entre 600 e
  615 px). Smoke E2E em `e2e/` (Playwright, local): `npm run e2e:smoke`; a suíte de QA fica em
  `~/projetos/my/orderregistration/qa/suite.md`. Em 2026-12-23: a imagem Docker faz proxy reverso de `/api` para a
  API (padrão do `docker-compose`, front em `http://localhost`).
- Próximos passos do sistema (detalhes no `CLAUDE.md` da API): observabilidade agnóstica de fornecedor (no front, traces do
  navegador propagando `traceparent` para a API), categoria como cadastro do ADMIN (tela de categorias), JWT.
  Dívida do front, em PR próprio: migrar o Karma para `@angular/build:karma` (o builder webpack está deprecado), OnPush e
  standalone (as regras de lint `prefer-on-push-component-change-detection`, `prefer-standalone` e `prefer-inject`
  estão desligadas) e os avisos de budget de CSS (home e cart). Control flow já convertido pela migração do 21.
- Testes locais: precisam de Chrome (`CHROME_BIN`) e Node 22.22.3 ou mais novo.
