# FRONTEND_EVOLUTION_PLAN — Order Registration Frontend

> Auditoria técnica e plano de evolução incremental.
> Data da análise: 2026-12-11 · Branch analisada: `main` (último commit `8b60501`, PR #5 "read and set stock through the inventory module").
> Backend consultado localmente: `order-registration-api` (branch `main` @ `51c6466`, PR #38).
> **Nenhum arquivo de código foi alterado nesta atividade.** Este documento é o único arquivo criado.

---

## Sumário

1. [Resumo executivo](#1-resumo-executivo)
2. [Contexto arquitetural](#2-contexto-arquitetural)
3. [Stack tecnológica atual](#3-stack-tecnológica-atual)
4. [Diagnóstico da estrutura do frontend](#4-diagnóstico-da-estrutura-do-frontend)
5. [Pontos positivos que devem ser preservados](#5-pontos-positivos-que-devem-ser-preservados)
6. [Bugs e riscos identificados](#6-bugs-e-riscos-identificados)
7. [Auditoria de segurança](#7-auditoria-de-segurança)
8. [Auditoria de UX/UI](#8-auditoria-de-uxui)
9. [Proposta de identidade visual](#9-proposta-de-identidade-visual)
10. [Proposta de novo layout desktop](#10-proposta-de-novo-layout-desktop)
11. [Proposta de novo layout mobile](#11-proposta-de-novo-layout-mobile)
12. [Design system sugerido](#12-design-system-sugerido)
13. [Evolução funcional necessária](#13-evolução-funcional-necessária)
14. [Arquitetura frontend recomendada](#14-arquitetura-frontend-recomendada)
15. [Plano incremental de implementação](#15-plano-incremental-de-implementação)
16. [Estratégia de testes](#16-estratégia-de-testes)
17. [Critérios de aceitação por etapa](#17-critérios-de-aceitação-por-etapa)
18. [Dependências e riscos](#18-dependências-e-riscos)
19. [Ordem recomendada de execução](#19-ordem-recomendada-de-execução)
- [Apêndice A — Contratos do backend usados neste plano](#apêndice-a--contratos-do-backend-usados-neste-plano)
- [Apêndice B — Limitações desta auditoria](#apêndice-b--limitações-desta-auditoria)

---

## 1. Resumo executivo

O frontend é uma aplicação Angular 13 pequena (≈ 20 componentes, 2 módulos de feature) que hoje cobre **login, catálogo/gestão de produtos, estoque e gestão de usuários**. Os cinco PRs recentes (#1 a #5) já corrigiram problemas importantes: o estado de sessão agora é reativo (`AuthService`), há `RoleGuard`, interceptor que só envia credenciais para a API, paginação no servidor para produtos e separação entre catálogo (`/products`) e visão administrativa (`/admin/products`). Essa base é boa e deve ser preservada.

Os problemas principais estão em quatro frentes:

| Frente | Situação | Prioridade |
|---|---|---|
| **Jornada de compra** | Inexistente. O backend já oferece cadastro público, pedidos com idempotência, pagamento simulado e consulta de status; o frontend não usa nenhum desses endpoints. | Alta (Etapa 3) |
| **Identidade visual** | Tema escuro roxo/rosa pré-montado (`purple-green`), header de 100 px, footer placeholder "footer works!" fixo sobre o conteúdo, navegação mobile improvisada, enums crus na tela (`ELETRONIC`), formatação monetária em en-US. Não parece um sistema comercial. | Alta (Etapa 1) |
| **Robustez funcional** | Submissões duplicadas (produto duplicado), corrida na paginação, dados antigos exibidos após falha, sessão com papéis desatualizados, mensagens de erro do backend ignoradas. | Média/alta (Etapas 0 e 2) |
| **Base de engenharia** | Testes são apenas scaffold do CLI (e alguns falham por construção), sem CI, Angular 13 fora de suporte desde 2023, Node 16 no Docker. | Média (Etapas 0, 2 e 5) |

**Não foi encontrado nenhum bug crítico** (perda de dados financeiros, vazamento de dados entre usuários ou bypass de autorização): o backend aplica todas as regras de acesso e calcula preços/totais. O risco de segurança mais relevante é estrutural: com HTTP Basic, a **senha do usuário** (em Base64) fica no `sessionStorage`, de modo que qualquer XSS futuro expõe a senha, não um token revogável. Hoje não há vetor de XSS no código (nenhum `innerHTML`/`bypassSecurityTrust*`), mas faltam cabeçalhos de segurança no `nginx.conf` (CSP em especial).

A recomendação é: **Etapa 0** curta (testes rodando, CI, correções de segurança e dos bugs de dados), depois **Etapa 1** de renovação visual com tema Material customizado e design tokens (sem migrar Angular), e só então a jornada de compra, que depende de um tratamento cuidadoso de idempotência, timeouts e estados transitórios (seção 13.3).

---

## 2. Contexto arquitetural

### 2.1 Backend (consultado)

Monólito modular Spring Boot 4 / Java 21 com Spring Modulith, MongoDB e Redis (cache). Módulos e endpoints efetivamente disponíveis (detalhes no [Apêndice A](#apêndice-a--contratos-do-backend-usados-neste-plano)):

| Módulo | Endpoints | Perfil | Usado pelo frontend hoje? |
|---|---|---|---|
| Identity | `POST /users/login` | ADMIN, CUSTOMER | Sim |
| Identity | `POST /users/sign-up` | público | **Não** |
| Identity | `GET/POST /users`, `GET/PUT/DELETE /users/{id}` | ADMIN | Sim |
| Catalog | `GET /products`, `/products/{id}`, `/products/all` | ADMIN, CUSTOMER | Parcial (só a lista paginada) |
| Catalog | `GET/POST /admin/products`, `GET/PUT/PATCH /admin/products/{id}`, `POST .../activate`, `POST .../deactivate`, `GET /admin/products/all` | ADMIN | Sim (exceto PATCH, `/all` e filtro `status`) |
| Catalog | `GET /categories`, `/categories/{key}` | ADMIN, CUSTOMER | **Não** (enum duplicado no frontend) |
| Inventory | `GET /admin/inventory?productIds=`, `GET/PATCH /admin/inventory/{productId}` | ADMIN | Sim |
| Ordering | `POST /orders` (header `Idempotency-Key`), `GET /orders`, `GET /orders/{id}` | CUSTOMER | **Não** |
| Ordering | `GET /admin/orders?status&customerId&page&size`, `GET /admin/orders/{id}` | ADMIN | **Não** |
| Payment | `POST /payments`, `GET /payments/{orderId}` | CUSTOMER | **Não** |
| Payment | `GET /admin/payments/{orderId}` | ADMIN | **Não** |

Pontos do contrato que afetam diretamente o frontend:

- **Autenticação:** HTTP Basic stateless (`SecurityConfig.java`). Não há token, refresh nem logout no servidor. Tudo, exceto `POST /users/sign-up` e `/error`, exige login; **um visitante anônimo não consegue ver o catálogo**.
- **Preços:** `ProductResponseDTO.unitPurchaseSale`/`unitPurchasePrice` e `CatalogProductResponseDTO.unitPurchaseSale` são serializados como **`String`** (ex.: `"1299.90"`). `OrderResponseDTO.total`, `OrderItemResponseDTO.unitPrice/subtotal` e `PaymentResponseDTO.amount` são `BigDecimal` (número JSON).
- **Pedidos:** o cliente envia apenas `{ items: [{ productId, quantity }] }` + header `Idempotency-Key`. Cliente, nomes, preços e total são decididos pelo servidor. Limites: 1–50 linhas, 1–999 unidades por produto (somadas quando repetidas), chave com até 64 caracteres, válida por 24 h.
- **Pagamento:** `{ orderId, method }` com `method ∈ {PIX, CREDIT_CARD, DEBIT_CARD}`. Uma tentativa por pedido. Gateway simulado; resultado configurado no servidor.
- **Estados:** pedido `PENDING_PAYMENT → CONFIRMED | PAYMENT_FAILED | EXPIRED`; pagamento `PROCESSING → APPROVED | REJECTED`, ou `EXPIRED` criado pela reconciliação.
- **Reconciliação assíncrona** (rotinas a cada 1 min): pedidos sem pagamento expiram após `reservation-ttl` (15 min por padrão); pagamento sem resposta do gateway é rejeitado após 5 min; pagamento decidido cujo pedido não foi finalizado é concluído após 1 min.
- **Erros:** `ErrorModel { httpStatus, timestamp, message, details, errorList[{ field, rejectValue, message }] }`. Mensagens em inglês (exceto o 500 genérico). Status usados: 400, 404, 409, 422, 500; 401/403 vêm do Spring Security (sem `ErrorModel`).
- **Paginação:** `Page<T>` do Spring Data (`content`, `totalElements`, `totalPages`, `number`, `size`, `first`, `last`, `empty`). Pedidos: `size` 1–100, sempre do mais novo para o mais antigo. `/users` **não é paginado** (lista completa).

### 2.2 Frontend

SPA Angular servida por nginx (Docker) com configuração de URL da API em tempo de execução (`docker/40-runtime-config.sh` → `assets/config.json` → `main.ts`). Comunicação direta com a API (CORS liberado para `http://localhost:4200` por padrão, `allowed-headers: '*'`, o que já permite o header `Idempotency-Key`).

---

## 3. Stack tecnológica atual

| Item | Versão (package.json) | Observação |
|---|---|---|
| Angular core/common/forms/router | `~13.1.0` | Fora de suporte (LTS do v13 terminou em mai/2023). |
| Angular CLI | `~13.1.4` | |
| Angular Material / CDK | `^13.3.9` | Versão de minor diferente do core (`~13.1`). Funciona, mas é inconsistente. |
| @angular-devkit/build-angular | `^13.3.9` | idem |
| TypeScript | `~4.5.2` | |
| RxJS | `~7.4.0` | |
| zone.js | `~0.11.4` | |
| Testes | Karma 6.3 + Jasmine 3.10 | Apenas specs geradas pelo CLI. Sem CI. |
| Lint | ESLint 8 + `@typescript-eslint` 5; `@angular-eslint/eslint-plugin` **14** instalado mas **não configurado** em `.eslintrc.json` | Versão do plugin não corresponde ao Angular 13. |
| Formatação | Prettier 2.7 | |
| Runtime de build | `node:16` (Dockerfile) | Node 16 está fora de suporte desde set/2023. Angular 13 aceita apenas Node 12/14/16. |
| Servidor | `nginx:stable-alpine` | Sem cabeçalhos de segurança. |
| Tema | `@angular/material/prebuilt-themes/purple-green.css` (escuro) + variáveis CSS em `src/styles.css` | |
| Fontes/ícones | Roboto e Material Icons via Google Fonts (`src/index.html`) | Dependência externa em runtime. |
| Estilo | CSS puro (sem SCSS) | Tema Material customizado exige SCSS. |
| tsconfig | `strict: true`, `strictTemplates: true` | Ótimo; preservar. |

---

## 4. Diagnóstico da estrutura do frontend

### 4.1 Estrutura atual

```
src/app/
├── app.module.ts              # importa ProductModule e UserModule de forma eager
├── app-routing.module.ts      # todas as rotas em um único arquivo, sem lazy loading e sem rota '**'
├── core/
│   ├── components/confirm-dialog/
│   ├── footer/                # placeholder "footer works!"
│   ├── guards/role.guard.ts
│   ├── header/
│   ├── model/                 # category, choice, inventory, page, product, role, user-system
│   ├── nav/ (+ nav-mobile/)
│   └── services/              # auth, auth-interceptor, category (não usado), snackbar
├── home/ (+ service/home.service.ts — não usado; /home não existe no backend)
├── material/material.module.ts  # reexporta ~45 módulos Material/CDK
├── product/                   # list, create, update, quantity-patch (estoque) + services
├── section/                   # componente vazio, não usado
└── user/                      # login, list, create, update + service
```

### 4.2 Problemas de qualidade técnica

| # | Problema | Arquivos | Impacto | Recomendação |
|---|---|---|---|---|
| Q1 | **Sem lazy loading**: `ProductModule` e `UserModule` são importados em `AppModule`; tudo vai no bundle inicial. | `app.module.ts:38-39`, `app-routing.module.ts` | Baixo hoje, cresce com pedidos/pagamentos/admin. | Converter cada feature em módulo com rotas próprias e `loadChildren` (Etapa 2). |
| Q2 | **`MaterialModule` reexporta tudo** (datepicker, tree, slider, drag-drop, stepper…). Muitos não são usados. | `material/material.module.ts` | Esconde as dependências reais de cada feature; aumenta o custo de compilação e pode puxar providers desnecessários. | Cada feature importa só o que usa (ou um `SharedModule` enxuto com os ~12 módulos realmente usados). |
| Q3 | **Código morto**: `HomeService` (chama `/home`, que não existe — cairia em `denyAll` → 403), `SectionComponent`, `CategoryService`, `NavComponent.phone`, `AppComponent.title`. | `home/service/home.service.ts`, `section/*`, `core/services/category.service.ts`, `core/nav/nav.component.ts:12,24-27` | Ruído e confusão. | Remover na Etapa 0/2. |
| Q4 | **Tipagem divergente do contrato**: `Product.unitPurchaseSale: number`, mas a API devolve `String`. `Product.registrationTime` não existe na resposta. `UserSystem` exige `password` e ignora `name`/`email`. `Category` duplicado como enum local em vez de `GET /categories`. | `core/model/product.ts:13,15`, `core/model/user-system.ts`, `core/model/category.ts` | Hoje funciona por coerção (`currency` aceita string). **No carrinho, `a + b` com strings concatena** (ver R10). | Modelos de API espelhando os DTOs (request ≠ response) + conversão explícita para `number` em um único lugar (Etapa 2, antes da Etapa 3). |
| Q5 | **Subscriptions sem término**: `BreakpointObserver.observe(...)` assinado em `ngOnInit` sem `unsubscribe`/`takeUntil`/`async`. | `product-list.component.ts:50-52`, `user-list.component.ts:35-37` | Vazamento a cada visita à tela (o componente destruído continua referenciado). | Usar `isHandset$ = observe(...).pipe(map(...))` + `async` no template, ou `takeUntil(destroy$)`. |
| Q6 | **Carregamento sem cancelamento**: `load()` dispara uma nova requisição a cada evento do paginador sem cancelar a anterior. | `product-list.component.ts:59-79`, `82-93` | Corrida (ver B4). | Fluxo `pageChange$ → switchMap(read)`. |
| Q7 | **Estado de tela implícito**: nenhum componente tem `loading`/`error`/`empty` explícitos. | todas as listas e formulários | Tela vazia indistinguível de "carregando" ou "falhou". | Padrão simples `{ status: 'loading' \| 'ready' \| 'error', data }` por tela + componentes compartilhados de estado (Etapa 1/2). |
| Q8 | **Tratamento de erro espalhado**: cada componente decide mensagens, alguns usam `console.error`, outros `showError`, o login usa `show(..., false)`. O corpo `ErrorModel` nunca é lido. | `*-component.ts`, `snackbar.service.ts`, `auth-interceptor.service.ts` | Mensagens genéricas ("Algo deu errado!") para 400/409/422 que têm causa conhecida. | Um `ApiErrorService`/função `toUserMessage(error, context)` + mapeamento de `errorList` para campos de formulário (Etapa 2). |
| Q9 | **Lógica de UI duplicada**: lista de produtos e de usuários repetem o mesmo padrão (tabela + menu mobile + FAB + confirm dialog). Formulários create/update de produto duplicam campos e validações. | `product-create.*`, `product-update.*`, `*-list.*` | Divergência de validação (ex.: create diz "campo obrigatório", update "campo obrigatorio"). | Um `ProductFormComponent` reutilizado por create/update; componentes compartilhados de página/lista (sem abstração genérica de "CRUD"). |
| Q10 | **`ConfirmDialog` com retorno inconsistente**: "Cancelar" fecha com a string `"true"`, "Ok" com `Choice.OK` (= 1). | `confirm-dialog.component.html:7` | Funciona por acaso (`"true" !== 1`), mas é armadilha para quem escrever `if (result)`. | Fechar com `Choice.CANCEL`/`false` e tipar `MatDialogRef<ConfirmDialogComponent, boolean>`. |
| Q11 | **Sem `LOCALE_ID`**: a aplicação roda em `en-US`. `currency: 'BRL'` produz `R$1,299.90`, não `R$ 1.299,90`; datas sairão em formato americano. | `app.module.ts` | Formatação errada para o público brasileiro. | `registerLocaleData(localePt)` + `{ provide: LOCALE_ID, useValue: 'pt-BR' }` + `DEFAULT_CURRENCY_CODE: 'BRL'` (Etapa 1). |
| Q12 | **Ícones mistos**: `<em class="material-icons">`, `<i class="material-icons">` e `<mat-icon>` convivem; nenhum tem `aria-hidden`. | `header.component.html`, `nav*.html`, `*-list.component.html` | Leitores de tela leem "account_circle", "more_vert". Visual inconsistente. | Padronizar em `<mat-icon aria-hidden="true">` + rótulo acessível no botão. |
| Q13 | **Lint quebrado/frágil**: `npm run lint` usa aspas simples (não funciona no cmd do Windows) e `--fix` (altera arquivos silenciosamente). O plugin `@angular-eslint` está instalado (v14) mas não configurado — sem regras de template. Formatação inconsistente (`app.module.ts`, `product.module.ts` com aspas duplas). | `package.json`, `.eslintrc.json` | Lint não é confiável como gate de CI. | Script `lint` sem `--fix`, `lint:fix` separado, `@angular-eslint` 13.x configurado; rodar Prettier uma vez em PR dedicado. |
| Q14 | **Orçamento de CSS por componente** (2 kb aviso / 4 kb erro) vai estourar com o redesign se tudo ficar no CSS do componente. | `angular.json` (budgets) | Build de produção quebra. | Estilos base no tema global (SCSS) + tokens; CSS de componente só para layout local. |
| Q15 | **Testes inúteis/quebrados**: todas as specs são scaffold. `app.component.spec.ts:26-32` procura `.content span` com o texto "order-registration-frontend app is running!" (template do CLI, que não existe mais). Specs de componentes declaram o componente sem `HttpClientTestingModule`, Material, `RouterTestingModule` etc. | `src/**/*.spec.ts` | `ng test` deve falhar em quase todas as specs (não executado — ver Apêndice B). | Etapa 0: deixar a suíte verde (consertar ou apagar scaffolds) e adicionar testes reais dos pontos críticos. |

### 4.3 Acessibilidade (resumo técnico)

- `index.html:2` declara `lang="en"` com conteúdo em português; `<title>` é `OrderRegistrationFrontend`.
- Botões só com ícone sem `aria-label` (navegação mobile, menu de usuário, ações da tabela de usuários usam só `matTooltip`).
- Tabelas sem `<caption>`/`aria-label` na de produtos; ações de linha dependem de `title`.
- Contraste: `--primary-500 #673ab7` sobre `#303030` (texto da home) ≈ 1,8:1 — **reprova WCAG AA**.
- Footer fixo encobre conteúdo (bloqueia foco/leitura dos últimos itens).
- Sem foco visível customizado; sem "skip to content".

---

## 5. Pontos positivos que devem ser preservados

| Ponto | Onde | Por que preservar |
|---|---|---|
| `AuthService` como fonte única de verdade com `BehaviorSubject` e observables `isLoggedIn$`/`isAdmin$` | `core/services/auth.service.ts` | Simples, reativo, sem biblioteca de estado. É o modelo a seguir para o carrinho. |
| Interceptor que **só envia credenciais para a URL da API** | `auth-interceptor.service.ts:27-31` | Evita vazar o header Basic para terceiros. Apenas endurecer a comparação (S4). |
| Tratamento centralizado de 401 (encerra sessão, volta com `returnUrl`) e 403 | `auth-interceptor.service.ts:42-51` | Correto; manter e estender (status 0, 5xx). |
| `SnackbarService.showError` não sobrescreve a mensagem do interceptor em 401/403 | `snackbar.service.ts:24-29` | Evita mensagens duplicadas. |
| `RoleGuard` com `data.roles` e `UrlTree` | `core/guards/role.guard.ts` | Idiomático; documentado como "só UX". |
| Separação catálogo × admin (`/products` × `/admin/products`) e colunas por perfil | `product.service.ts`, `product-list.component.ts:95-99` | Respeita o contrato (custo só para ADMIN). |
| Paginação no servidor com índice zero-based e recuo quando a última página fica vazia | `product-list.component.ts:59-79` | Comportamento correto; só falta cancelar requisições antigas. |
| Estoque carregado em **uma** requisição por página (`productIds`) e edição em cópia | `product-list.component.ts:82-93,159-166` | Evita N+1 e evita a tabela mudar antes de salvar. |
| Tratamento explícito do 409 de estoque abaixo do reservado | `quantity-patch.component.ts:41-47` | Exemplo de mensagem por regra de negócio a ser generalizado. |
| Criação de produto + estoque inicial com falha parcial segura (produto fica com estoque 0) | `product-create.component.ts:48-67` | Decisão consciente e documentada. |
| "Inativar" com confirmação e "reativar" sem confirmação | `product-list.component.ts:122-137` | Boa UX: confirma a ação destrutiva, a reversão é direta. |
| Configuração de URL em runtime + nginx com fallback de SPA e cache correto de `index.html`/`config.json` | `main.ts`, `docker/40-runtime-config.sh`, `nginx.conf` | Uma imagem serve qualquer ambiente. |
| `strict` + `strictTemplates` no TypeScript | `tsconfig.json` | Base de qualidade; nunca relaxar. |
| Comentários curtos explicando o "porquê" | vários | Manter o estilo. |

---

## 6. Bugs e riscos identificados

Legenda de **tipo**: **Bug** = comportamento incorreto demonstrável pela leitura do código com um cenário concreto. **Risco** = problema que depende de timing, de uso futuro ou de condição externa. **Melhoria** = não é defeito, mas afeta qualidade/UX.
Gravidade: **Crítica** (perda/vazamento de dados, bypass de segurança), **Alta**, **Média**, **Baixa**.

### 6.1 Tabela de priorização

| ID | Título | Tipo | Gravidade | Etapa |
|---|---|---|---|---|
| B1 | Duplo clique em "salvar" cria produtos duplicados | Bug | **Alta** | 0 |
| B2 | Papéis da sessão ficam desatualizados após o ADMIN alterar/excluir a própria conta | Bug | Média | 0 |
| B3 | Corrida na paginação de produtos exibe página/estoque errados | Risco (comprovável) | Média | 0 |
| B4 | Após falha ao trocar de página, a tabela mostra dados antigos com o índice novo | Bug | Média | 0 |
| B5 | Duplo clique ao criar usuário mostra "esse usuário já existe" mesmo com sucesso | Bug | Média | 0 |
| B6 | Footer placeholder fixo encobre o fim das listas, paginador e FAB | Bug | Média | 1 |
| B7 | Validações do frontend divergem do backend (máximos, inteiros, regra de preço) | Bug | Média | 2 |
| B8 | Mensagens de erro do backend (`ErrorModel`) ignoradas; 400/422/404 viram "Algo deu errado" | Melhoria | Média | 2 |
| B9 | Formatação de moeda em en-US (`R$1,299.90`) | Bug | Média | 1 |
| B10 | Preço tipado como `number`, mas a API envia `String` — soma vira concatenação | Risco | Média (alta quando o carrinho existir) | 2 (antes da 3) |
| B11 | Rota inexistente não tem fallback (`**`): tela em branco + erro no console | Bug | Baixa | 0 |
| B12 | CUSTOMER vê coluna "Ações" vazia na lista de produtos | Bug | Baixa | 1 |
| B13 | Navegação mobile só em `HandsetPortrait`: celular em paisagem fica com sidenav fixa ocupando a tela | Bug | Média | 1 |
| B14 | Categoria exibida como enum cru (`ELETRONIC`, `NOT_DEFINED`) | Bug (UX) | Baixa | 1 |
| B15 | Subscriptions de `BreakpointObserver` vazam a cada navegação | Bug | Baixa | 2 |
| B16 | Vários 401 simultâneos geram múltiplos snackbars/navegações | Risco | Baixa | 2 |
| B17 | Falha de rede/CORS/API fora (status 0) sem mensagem específica | Melhoria | Baixa | 2 |
| B18 | Tela de edição abre formulário vazio quando o carregamento falha | Melhoria | Baixa | 2 |
| B19 | `/user/sign` acessível estando logado; sem logout explícito antes de trocar de conta | Melhoria | Baixa | 2 |
| B20 | Suíte `ng test` quebrada por specs de scaffold | Bug (engenharia) | Média | 0 |

### 6.2 Detalhamento

#### B1 — Duplo clique em "salvar" cria produtos duplicados · Bug · **Alta**
1. **Local:** `src/app/product/components/product-create/product-create.component.ts:38-46` e `.html:80-87`.
2. **Atual:** o botão "salvar" só é desabilitado por `productForm.invalid`. Não há flag de requisição em andamento.
3. **Cenário:** ADMIN dá dois cliques rápidos (ou Enter + clique) com a rede lenta. Dois `POST /admin/products` são enviados; o backend não tem idempotência nem unicidade de nome para produtos. Se houver estoque inicial, também são dois `PATCH /admin/inventory/{id}` (em produtos distintos).
4. **Impacto:** produtos duplicados no catálogo; como não há exclusão (só inativação), a limpeza exige inativar manualmente, e o duplicado fica para sempre na base.
5. **Gravidade:** Alta (dado persistente incorreto, sem desfazer).
6. **Solução:** flag `saving` que desabilita o botão e ignora novos submits até `finalize`; mostrar spinner no botão. Aplicar o mesmo padrão a **todos** os formulários e ações (B5, quantity-patch, inativar/reativar, update de usuário). Para pedidos, além disso, usar `Idempotency-Key` (13.3).

#### B2 — Papéis da sessão desatualizados · Bug · Média
1. **Local:** `core/services/auth.service.ts:36-41` (papéis gravados só no login); `user/user-update/user-update.component.ts:45-59`; `user/components/user-list/user-list.component.ts:44-53,80-94`.
2. **Atual:** os papéis exibidos vêm do `sessionStorage`, gravados no login. Editar ou excluir o próprio usuário não atualiza a sessão nem avisa.
3. **Cenários:**
   a) ADMIN remove o papel ADMIN de si mesmo → o menu "Usuário", o FAB e as rotas de admin continuam visíveis; cada ação recebe 403 ("Você não tem permissão para esta operação").
   b) ADMIN troca a própria senha → a próxima requisição recebe 401 → sessão encerrada e redirecionamento para login, sem aviso prévio.
   c) ADMIN exclui a própria conta (ou o último ADMIN) → idem b; **se era o único ADMIN, o sistema fica sem administrador** (o backend não impede; só o `AdminSeeder` recria no startup, e apenas se configurado).
4. **Impacto:** interface inconsistente com as permissões reais; risco de lock-out administrativo.
5. **Gravidade:** Média.
6. **Solução (frontend):** identificar o usuário logado na lista ("você"); bloquear/confirmar com aviso forte a exclusão e a remoção de ADMIN da própria conta; após alterar a própria conta, atualizar a sessão (novo login com a senha nova, ou `POST /users/login` para reler papéis). **Backend (sugestão, fora do escopo):** impedir excluir/rebaixar o último ADMIN.

#### B3 — Corrida na paginação de produtos · Risco comprovável · Média
1. **Local:** `product-list.component.ts:59-79` (`load`), `82-93` (`loadStock`), `101-105` (`pageNavigations`).
2. **Atual:** cada evento do paginador chama `load()`, que assina uma nova requisição sem cancelar a anterior; o mesmo vale para `loadStock`.
3. **Cenário:** ADMIN clica "próxima" duas vezes rapidamente (página 1 → 2 → 3). A resposta da página 2 chega depois da página 3 (o Redis acelera respostas já cacheadas, o que torna a ordem variável). A tabela mostra a página 2 com o paginador indicando a 3. O mesmo ocorre com o mapa de estoque, que pode ser substituído pelo da página anterior → coluna "Estoque" mostra "-" para os produtos visíveis.
4. **Impacto:** ADMIN pode editar o estoque olhando o número errado (o diálogo usa `stock.get(id)?.physical ?? 0` como valor inicial — com o mapa errado, abre com **0** e, se salvo sem atenção, zera o estoque físico).
5. **Gravidade:** Média.
6. **Solução:** `Subject` de página + `switchMap` (cancela a requisição anterior) e carregar o estoque dentro da mesma cadeia; o diálogo de estoque deve buscar `GET /admin/inventory/{productId}` ao abrir, em vez de confiar no mapa.

#### B4 — Dados antigos após falha de paginação · Bug · Média
1. **Local:** `product-list.component.ts:101-105` e `77`.
2. **Atual:** `pageIndex`/`pageSize` são alterados **antes** da requisição; em caso de erro só é exibido um snackbar.
3. **Cenário:** API instável; usuário vai para a página 3; a requisição falha. A tabela continua mostrando a página 2, mas o paginador diz "21–30 de N".
4. **Impacto:** o usuário age sobre itens que acredita serem de outra página.
5. **Gravidade:** Média.
6. **Solução:** só confirmar `pageIndex` após sucesso, ou limpar a tabela e exibir estado de erro com "Tentar novamente".

#### B5 — Duplo clique ao criar usuário · Bug · Média
1. **Local:** `user/components/user-create/user-create.component.ts:26-41`, `.html:34-41`.
2. **Atual:** mesmo padrão de B1.
3. **Cenário:** dois cliques → o primeiro `POST /users` cria; o segundo recebe 409 (username único) → snackbar "esse usuário já existe" enquanto o primeiro navega para a lista com "usuário salvo!". Mensagens contraditórias.
4. **Impacto:** confusão; o ADMIN pode achar que falhou e tentar outro nome, criando um segundo usuário.
5. **Gravidade:** Média.
6. **Solução:** igual a B1.

#### B6 — Footer placeholder sobre o conteúdo · Bug · Média
1. **Local:** `core/footer/footer.component.html:1-3`, `footer.component.css:1-7`, `app.component.html:4`.
2. **Atual:** `mat-toolbar` com o texto "footer works!", `position: fixed; bottom: 0`, sem largura definida e sem espaço reservado no conteúdo.
3. **Cenário:** qualquer lista que preencha a tela (10+ produtos) ou tela de notebook com pouca altura: a última linha, o paginador e o FAB ficam atrás do footer.
4. **Impacto:** visual amador e controles inacessíveis.
5. **Gravidade:** Média.
6. **Solução:** remover o footer fixo; se necessário, um rodapé estático discreto dentro da área de conteúdo (versão, ambiente).

#### B7 — Validações divergentes do backend · Bug · Média

| Campo | Frontend | Backend | Efeito |
|---|---|---|---|
| Preço de venda | `min=0.01`, sem máximo | `> 0` e `≤ 9999.99` (`ProductRequestDTO`) | 10.000 → 400 → "Algo deu errado!" |
| Preço de compra | `min=0`, sem máximo | `0 … 9999.99` | idem |
| Hint "valor deve ser maior que [compra]" | só texto, não valida (`product-update.component.html:51-54`) | nenhuma regra | Promessa falsa na UI. Decidir: remover o hint ou virar aviso (não bloqueante). |
| Estoque (criação e diálogo) | `min=0`, `step=1` (step não é validado pelo Angular) | inteiro `0 … 1.000.000` (`InventoryUpdateRequestDTO`) | 1,5 → erro de desserialização → mensagem genérica |
| Senha (criação de usuário pelo ADMIN) | só `required` | `@NotBlank`, sem tamanho | Ok hoje; mas o cadastro público (`/users/sign-up`) exige 8–72 e username ≤ 50 — usar a mesma regra nas duas telas. |
| Nome do produto | `required` | `@NotEmpty` (aceita só espaços) | Consistente; considerar `trim` no frontend. |

**Solução:** validadores explícitos (`max`, inteiro) e constantes compartilhadas (`PRICE_MAX = 9999.99`, `STOCK_MAX = 1_000_000`, `ORDER_MAX_ITEMS = 50`, `ORDER_MAX_QUANTITY = 999`) em `core/api/limits.ts`, com comentário apontando o DTO de origem.

#### B8 — `ErrorModel` ignorado · Melhoria · Média
1. **Local:** todos os `error:` dos componentes; `snackbar.service.ts`.
2. **Atual:** a mensagem é escolhida só pelo contexto, raramente pelo status; `errorList` (erros por campo) nunca é usado.
3. **Cenário:** 400 de validação de preço → "Algo deu errado!".
4. **Impacto:** o usuário não sabe o que corrigir.
5. **Solução:** função central `describeApiError(err, contexto)` que mapeia status + contexto para mensagem em pt-BR (as mensagens do backend estão em inglês e não devem ser exibidas cruas), e `errorList[].field` para `setErrors` no controle do formulário.

#### B9 — Moeda em en-US · Bug · Média
1. **Local:** `app.module.ts` (sem `LOCALE_ID`); `product-list.component.html:16,23`; `product-update.component.html:53`.
2. **Atual/cenário:** `{{ 1299.9 | currency: 'BRL' }}` → `R$1,299.90`.
3. **Impacto:** aparência não profissional; separadores trocados confundem valores.
4. **Solução:** `registerLocaleData(localePt, 'pt-BR')`, `LOCALE_ID` e `DEFAULT_CURRENCY_CODE`. Entrada de preços continua `type=number` (ponto decimal) até existir um campo monetário dedicado.

#### B10 — Preço como `String` tratado como `number` · Risco · Média
1. **Local:** `core/model/product.ts:11-13`; contrato `CatalogProductResponseDTO.unitPurchaseSale: String`.
2. **Atual:** nenhum cálculo hoje; o `currency` pipe aceita string numérica.
3. **Cenário futuro:** carrinho somando `item.price + outro` → `"10.00" + "5.00" = "10.005.00"`; ordenação por preço vira ordenação lexicográfica.
4. **Solução:** converter na fronteira (service) para `number`, tipar o modelo de resposta como `string` e o de domínio como `number`. **O carrinho deve exibir o total apenas como estimativa; o valor oficial é o `total` do `OrderResponseDTO`.**

#### B11 — Sem rota curinga · Bug · Baixa
`app-routing.module.ts:14-52`: URL desconhecida (ex.: link antigo `/products`, que não tem rota própria — só `/products/list`) → `NG04002 Cannot match any routes`, conteúdo vazio. **Solução:** `{ path: 'products', redirectTo: 'products/list' }` e página 404 com `**`.

#### B12 — Coluna "Ações" vazia para CUSTOMER · Bug · Baixa
`product-list.component.ts:26,98` inclui `'actions'` para CUSTOMER, mas o template (`.html:55`) só renderiza ações para ADMIN. **Solução:** remover a coluna para CUSTOMER (na Etapa 3 ela vira "Adicionar ao carrinho").

#### B13 — Mobile só em retrato · Bug · Média
`core/nav/nav.component.ts:21` usa `Breakpoints.HandsetPortrait`. Em paisagem (e em tablets) a `mat-sidenav` fica `mode="side"`, aberta, com `fixedTopGap="100"` acoplado à altura fixa de 100 px do header (`header.component.css:5`). Em 740×360 sobra pouco espaço para a tabela. **Solução:** `Breakpoints.Handset`/`Tablet` → `mode="over"` com botão de menu; altura do header via token.

#### B14 — Enum cru na tela · Bug (UX) · Baixa
`product-list.component.html:10`, `product-create.component.html:30-32`, `product-update.component.html:19-21`, `user-list.component.html:14` (`authorities` como `ADMIN,CUSTOMER`). **Solução:** pipes de rótulo (`categoryLabel`: ELETRONIC → "Eletrônicos", NOT_DEFINED → "Sem categoria", mesmos rótulos do enum Java; `roleLabel`: ADMIN → "Administrador", CUSTOMER → "Cliente"). Buscar a lista de chaves em `GET /categories` (a API retorna só as chaves, não os rótulos).

#### B15 — Vazamento de subscriptions · Bug · Baixa
Ver Q5.

#### B16 — 401 concorrentes · Risco · Baixa
`auth-interceptor.service.ts:43-47`: na lista de produtos do ADMIN, `/admin/products` e `/admin/inventory` podem falhar juntos com 401 → dois snackbars e duas navegações; o segundo `returnUrl` pode já ser `/user/sign`. **Solução:** tratar o 401 só se ainda houver sessão (`if (this.auth.session)`), e nunca usar `/user/sign` como `returnUrl`.

#### B17 — Status 0 · Melhoria · Baixa
API fora/CORS → `HttpErrorResponse.status === 0` → mensagem genérica de contexto. **Solução:** mensagem "Sem conexão com o servidor" + ação "Tentar novamente".

#### B18 — Edição com falha de carregamento · Melhoria · Baixa
`product-update.component.ts:31-41`, `user-update.component.ts:29-43`: em erro, o formulário fica vazio e editável. (Não chega a enviar `PUT .../undefined`, porque os campos obrigatórios vazios deixam o form inválido.) **Solução:** estado de erro com "Voltar para a lista"/"Tentar novamente", sem formulário.

#### B19 — Login estando logado · Melhoria · Baixa
`/user/sign` não verifica sessão; logar com outra conta mantém a anterior até o sucesso. **Solução:** redirecionar logado para a home ou oferecer "Sair e entrar com outra conta".

#### B20 — Suíte de testes quebrada · Bug (engenharia) · Média
Ver Q15. Sem testes confiáveis, qualquer refatoração das Etapas 1–3 é às cegas.

---

## 7. Auditoria de segurança

| ID | Achado | Local | Gravidade | Recomendação | Etapa |
|---|---|---|---|---|---|
| S1 | **Senha recuperável no `sessionStorage`**: o header `Basic base64(user:senha)` é persistido. Qualquer XSS (ou extensão maliciosa) obtém a senha em claro, não um token revogável. | `auth.service.ts:36-41`, `user.service.ts:23` | Média (estrutural; não há XSS conhecido) | Curto prazo: manter `sessionStorage` (melhor que `localStorage`), CSP estrita (S2), nunca usar `innerHTML`. Médio prazo (backend): sessão com cookie `HttpOnly`/`SameSite` ou token de curta duração — registrar como dependência do backend, não implementar no frontend sozinho. | 0 (CSP) / futuro |
| S2 | **nginx sem cabeçalhos de segurança**: sem `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors`/`X-Frame-Options`, `Permissions-Policy`. | `nginx.conf` | Média | Adicionar os cabeçalhos; CSP com `default-src 'self'`, `connect-src 'self' <API_URL>` (gerado pelo `40-runtime-config.sh`), `style-src 'self' 'unsafe-inline'` (Angular/Material injetam estilos), `font-src`/`style-src` incluindo Google Fonts enquanto não forem auto-hospedadas, `frame-ancestors 'none'`. Testar com `Content-Security-Policy-Report-Only` primeiro. | 0 |
| S3 | **Senha enviada também no corpo do login**: `POST /users/login` recebe o `UserSystem` com `password`, que o backend ignora (lê só o header). | `user.service.ts:27-28` | Baixa | Enviar corpo vazio (`{}`/`null`). Reduz a superfície (logs, proxies, ferramentas de debug). | 0 |
| S4 | **Comparação de origem por prefixo**: `req.url.startsWith(environment.apiUrl)` aceita `http://localhost:8080.evil.com/...` quando `apiUrl = http://localhost:8080`. Hoje todas as URLs são montadas internamente, então não é explorável; vira risco se um dia houver URL vinda de dados (ex.: imagem de produto). | `auth-interceptor.service.ts:27` | Baixa | Comparar `new URL(req.url).origin === new URL(apiUrl).origin` (e prefixo de path, se houver). | 0 |
| S5 | **URL de produção antiga embutida** (`execute-api.us-east-1.amazonaws.com`) usada se `config.json` não existir (build servido fora do Docker). Credenciais Basic seriam enviadas a um endpoint que pode não ser mais do projeto. | `environments/environment.prod.ts:3` | Baixa | Confirmar se o endpoint ainda é do projeto; senão, trocar por valor neutro e falhar de forma explícita quando não houver configuração. | 0 |
| S6 | **Dependências fora de suporte**: Angular 13 (sem patches de segurança desde 2023), Node 16 na imagem de build. | `package.json`, `Dockerfile` | Média (cresce com o tempo) | Rodar `npm audit` (não executado — sem Node nesta máquina) para listar CVEs reais; plano de atualização na Etapa 5. | 0 (diagnóstico) / 5 |
| S7 | **Fontes e ícones de terceiros em runtime** (Google Fonts): requisição a terceiros em todo acesso (privacidade/LGPD) e necessidade de liberar domínios na CSP. | `index.html:9-17` | Baixa | Auto-hospedar fontes/ícones em `assets/` na Etapa 1 (ou como PR separado). | 1 |
| S8 | **`console.error(err)`** em produção expõe detalhes da resposta no console. | `user-*.component.ts` | Baixa | Remover; logar só em dev. | 2 |
| S9 | **Autorização no cliente é só UX** — já documentado no `RoleGuard`; o backend nega tudo que não está listado (`anyRequest().denyAll()`). | `role.guard.ts:14-16`, `SecurityConfig.java` | — (ok) | Manter. Para novas telas, sempre ocultar ações sem permissão **e** tratar 403. | — |
| S10 | **Valores financeiros e identificadores**: o frontend atual não envia preço em pedidos (não há pedidos). Na Etapa 3, **não enviar** preço, total, `customerId` ou status em `POST /orders`/`POST /payments`; o backend ignora, mas enviá-los sugere confiança indevida e polui logs. | (futuro) | — | Regra de projeto nos modelos de request (tipos que só têm `productId`/`quantity` e `orderId`/`method`). | 3 |
| S11 | **Sem coleta de dados de cartão**: o gateway é simulado; a tela de pagamento deve pedir apenas o método (PIX/crédito/débito). Não criar campos de número de cartão, CVV ou validade, nem "de mentira". | (futuro) | — | Regra de projeto. | 3 |
| S12 | **HTTPS obrigatório fora de dev**: Basic sobre HTTP expõe a senha em trânsito. O backend redireciona para HTTPS quando há `X-Forwarded-Proto`. | `docker-compose.yml`, deploy | Alta se ocorrer em produção | Documentar no README que produção deve usar HTTPS no frontend **e** na API; `crypto.randomUUID()` (usado nos pedidos) também exige contexto seguro. | 0 (doc) |

Não foram encontrados: `innerHTML`, `bypassSecurityTrust*`, `eval`, montagem de URL a partir de input do usuário além de ids de rota (que só geram 404 no backend), nem armazenamento em `localStorage`.

---

## 8. Auditoria de UX/UI

| Área | Estado atual (arquivo) | Problema | Direção |
|---|---|---|---|
| **Layout geral** | `app.component.html`: header + nav (sidenav com `router-outlet`) + footer fixo; fundo `#303030` | Tema escuro com roxo/rosa/ciano (`styles.css:12-23`) sem hierarquia; o conteúdo não tem largura máxima nem cabeçalho de página. | Shell claro: topbar branca, sidebar branca, conteúdo em `#F5F7FA` com largura máxima e cabeçalho de página padronizado. |
| **Header** | `header.component.*`: 100 px, roxo `#4527a0`, botão "Início" com ícone de 48 px, ícone de conta de 36 px | Alto demais, sem marca, sem nome do usuário/perfil, sem carrinho. Hover com `opacity: 70%` em todos os `button`. | Topbar de 64 px: marca à esquerda, ações à direita (carrinho p/ CUSTOMER, menu do usuário com nome e perfil). |
| **Sidebar** | `nav.component.html`: dois itens ("Loja", "Usuário"), roxo, sem estado ativo | Sem `routerLinkActive`, sem agrupamento, rótulo "Usuário" no singular, item de criar usuário escondido no menu do header. | Grupos "Loja" e "Administração", item ativo destacado, ícones consistentes, colapsável. |
| **Navegação mobile** | `nav-mobile.component.html`: segunda toolbar só com ícones, sem rótulos | Ícones sem texto/`aria-label`, aparece só em retrato (B13). | Topbar com menu "hambúrguer" (drawer) + bottom navigation para CUSTOMER. |
| **Página inicial** | `home.component.html`: frase em 3em roxa sobre fundo escuro, "Brothers Company … registrar os seus produtos" | Texto de cadastro de produtos (não de loja), contraste reprovado, nenhuma ação. | Home por perfil: visitante → apresentação + Entrar/Criar conta; CUSTOMER → atalhos (catálogo, pedidos recentes); ADMIN → painel com contadores reais (ver 10.4). |
| **Listagens/Tabelas** | `product-list`, `user-list`: `mat-table` com `mat-elevation-z3`, cabeçalho 1.4em bold, FAB rosa | Sem busca/filtro, sem estado vazio/erro/carregando, enum cru, coluna vazia (B12), ações só com ícone, inativos com `opacity .5` (inclusive texto — contraste ruim). | Card com toolbar (título, filtro de status para ADMIN, botão primário "Novo produto"), linhas de 52 px, badge de status, ações em menu "⋮", estados padronizados. No mobile, lista de cards. |
| **Formulários** | `mat-card` com título solto, labels mistos ("username", "Password", "Nome"), botões em minúsculas ("salvar", "logar", "cancelar") | Sem agrupamento, sem largura máxima (campos de 1200 px), mensagens genéricas ("valor inválido"), FAB/botão "accent" rosa. | Formulário em card de até 720 px, seções ("Informações", "Preço", "Estoque"), labels em sentence case, hints e erros específicos, botão primário à direita com spinner. |
| **Cards** | `mat-elevation-z7` no login/criação | Sombras pesadas. | Borda 1 px + sombra suave (`--shadow-sm`). |
| **Dialogs** | `confirm-dialog`: título roxo bold, "Cancelar"/"Ok" raised | Ação destrutiva sem cor de perigo; texto "inativar" em minúsculas; "Ok" genérico. | Título + descrição + botões "Cancelar" (texto) e ação nomeada ("Inativar produto") com cor adequada. |
| **Feedback** | Snackbar top-right, 3 s, roxo/tomato com "X" | 3 s é curto para erros; "X" sem rótulo. | Snackbar inferior (centro no mobile, direita no desktop), sucesso 4 s, erro 6 s ou até fechar, ação "Fechar"/"Tentar novamente". |
| **Loading** | Inexistente | Tela parada durante requisições. | `mat-progress-bar` no topo da área de conteúdo + skeleton em listas + spinner em botões. |
| **Empty states** | Inexistente | Tabela vazia só com cabeçalho. | Componente `empty-state` (ícone, título, texto, ação). Ex.: "Nenhum produto cadastrado — Cadastrar produto". |
| **Error states** | Só snackbar | A tela fica com dados antigos (B4) ou vazia. | Componente `error-state` com "Tentar novamente". |
| **Tipografia** | Roboto, tamanhos ad hoc (1.5em, 3em, 1.4em) | Sem escala. | Escala definida (seção 12.2). |
| **Espaçamentos** | margens 10/25/50 px soltas | Ritmo irregular. | Escala de 4 px. |
| **Cores** | Variáveis em `styles.css` + prebuilt theme | Duas fontes de verdade; tomato para erro. | Tokens + tema Material gerado a partir deles. |
| **Ícones** | Material Icons com `<em>`, `<i>`, `<mat-icon>` e classes `md-18…md-48` | Inconsistente, não acessível. | `<mat-icon>` em todo lugar, estilo *Outlined*, 20/24 px. |
| **Responsividade** | 1 breakpoint (`HandsetPortrait`) + media queries que só diminuem fonte | Tabelas largas no mobile. | Breakpoints 600/960/1280 e layouts distintos (seção 11). |
| **Acessibilidade** | ver 4.3 | Contraste, `lang`, rótulos, foco. | Meta: WCAG 2.1 AA nas telas tocadas. |
| **Textos** | Mistura de idiomas e caixa ("logar", "Password", "deletar", "Operação Cancelada!") | Tom informal/inconsistente. | Guia de microcopy: pt-BR, sentence case, verbos claros ("Entrar", "Excluir", "Salvar alterações"). Snackbar de "Operação cancelada" ao cancelar é ruído — remover. |

---

## 9. Proposta de identidade visual

### 9.1 Conceito

**"Balcão profissional"**: interface clara, neutra e densa o suficiente para operação, com azul-marinho como cor de marca e de ação. A cor fica reservada para **ação** (azul) e **estado** (verde, âmbar, vermelho, cinza), de modo que badges de pedido/pagamento sejam imediatamente legíveis. Superfícies brancas sobre fundo cinza-azulado muito claro, bordas finas e sombras sutis dão aparência de sistema comercial (estilo de ERPs e back-offices modernos).

Nome de marca sugerido na interface: **"Brothers Electronics"** (o pacote Java é `brotherselectronics`; a home atual diz "Brothers Company" — decidir um nome único).

### 9.2 Paleta

#### Marca e ação

| Token | HEX | Função |
|---|---|---|
| `--color-brand-900` | `#0B1F44` | Azul-marinho da marca: logotipo, título da marca, fundo do avatar. |
| `--color-primary-700` | `#1E3A8A` | Hover/pressed do botão primário; links visitados. |
| `--color-primary-600` | `#1D4ED8` | **Cor primária**: botões primários, links, item ativo da sidebar, foco de inputs. Contraste sobre branco ≈ 6,7:1 (AA). |
| `--color-primary-100` | `#DBEAFE` | Fundo de seleção, chips selecionados. |
| `--color-primary-50` | `#EFF6FF` | Fundo do item ativo da sidebar, hover de linhas clicáveis. |
| `--color-focus-ring` | `#93C5FD` | Anel de foco (2 px, offset 2 px) para navegação por teclado. |

#### Neutros

| Token | HEX | Função |
|---|---|---|
| `--color-bg` | `#F5F7FA` | Fundo da aplicação. |
| `--color-surface` | `#FFFFFF` | Cards, tabelas, topbar, sidebar, dialogs. |
| `--color-surface-muted` | `#F9FAFB` | Cabeçalho de tabela, áreas secundárias, linha zebrada (opcional). |
| `--color-border` | `#E4E7EC` | Bordas de cards, divisores, linhas de tabela. |
| `--color-border-strong` | `#D0D5DD` | Borda de inputs, bordas em hover. |
| `--color-text` | `#101828` | Texto principal (grafite). ≈ 18:1 sobre branco. |
| `--color-text-secondary` | `#475467` | Texto secundário, labels, cabeçalho de tabela. ≈ 7,9:1. |
| `--color-text-muted` | `#667085` | Hints, metadados, placeholders. ≈ 4,8:1 (AA para texto normal). |
| `--color-text-disabled` | `#98A2B3` | Desabilitado (não usar para conteúdo necessário). |

#### Estados (texto / fundo / borda / sólido)

| Estado | Texto | Fundo | Borda | Sólido (ícone/indicador) | Uso |
|---|---|---|---|---|---|
| Sucesso | `#067647` | `#ECFDF3` | `#ABEFC6` | `#17B26A` | Pedido CONFIRMED, pagamento APPROVED, produto ACTIVE, snackbar de sucesso. |
| Atenção | `#B54708` | `#FFFAEB` | `#FEDF89` | `#F79009` | Pedido PENDING_PAYMENT, estoque baixo, avisos. |
| Erro | `#B42318` | `#FEF3F2` | `#FECDCA` | `#D92D20` | PAYMENT_FAILED, REJECTED, erros de formulário, ações destrutivas. |
| Informação/processando | `#175CD3` | `#EFF8FF` | `#B2DDFF` | `#2E90FA` | Pagamento PROCESSING, mensagens informativas. |
| Neutro/encerrado | `#344054` | `#F2F4F7` | `#E4E7EC` | `#667085` | Pedido/pagamento EXPIRED, produto INACTIVE. |

> Os contrastes indicados são aproximados; validar cada par texto/fundo com uma ferramenta (ex.: axe, WebAIM) no PR de tokens. Todos os pares "texto sobre fundo" acima foram escolhidos para ≥ 4,5:1.

### 9.3 Mapeamento de estados de negócio

| Domínio | Valor da API | Rótulo | Variante | Ícone (Material) | Transitório? |
|---|---|---|---|---|---|
| Pedido | `PENDING_PAYMENT` | Aguardando pagamento | Atenção | `schedule` | Sim |
| Pedido | `CONFIRMED` | Confirmado | Sucesso | `check_circle` | Não |
| Pedido | `PAYMENT_FAILED` | Pagamento recusado | Erro | `cancel` | Não |
| Pedido | `EXPIRED` | Expirado | Neutro | `timer_off` | Não |
| Pagamento | `PROCESSING` | Processando | Informação (+ spinner) | `sync` | Sim |
| Pagamento | `APPROVED` | Aprovado | Sucesso | `check_circle` | Não |
| Pagamento | `REJECTED` | Recusado | Erro | `cancel` | Não |
| Pagamento | `EXPIRED` | Expirado | Neutro | `timer_off` | Não |
| Produto | `ACTIVE` | Ativo | Sucesso | — | — |
| Produto | `INACTIVE` | Inativo | Neutro | — | — |
| Método | `PIX` / `CREDIT_CARD` / `DEBIT_CARD` | Pix / Cartão de crédito / Cartão de débito | — | `qr_code_2` / `credit_card` / `credit_card` | — |

Regra: **cor nunca é o único indicador** — badge sempre tem texto (e ícone quando o espaço permite).

### 9.4 Tipografia

- **Família:** Inter (auto-hospedada, pesos 400/500/600), com fallback `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`. Alternativa sem trocar de fonte: manter Roboto — a mudança de família é desejável, mas não obrigatória.
- **Números:** `font-variant-numeric: tabular-nums` em tabelas, preços e totais.
- Escala na seção 12.2.

### 9.5 Iconografia

Material Icons **Outlined** via `<mat-icon fontSet="material-icons-outlined">` (ou classe padrão configurada via `MatIconRegistry.setDefaultFontSetClass`), tamanhos 20 px (inline/tabela) e 24 px (navegação). Ícone decorativo sempre com `aria-hidden="true"`.

---

## 10. Proposta de novo layout desktop

### 10.1 Shell (≥ 960 px)

```
┌───────────────────────────────────────────────────────────────────────────────┐
│ ◆ Brothers Electronics                                🛒 3    (EC) Elcio ▾    │  topbar 64px, branca, borda inferior
├──────────────┬────────────────────────────────────────────────────────────────┤
│ LOJA         │  Produtos                                     [+ Novo produto] │  page header
│ ▣ Catálogo   │  Gerencie o catálogo, preços e estoque                        │
│ 🛒 Carrinho  │ ┌────────────────────────────────────────────────────────────┐ │
│ 📦 Pedidos   │ │ [Status: Todos ▾]                              24 produtos │ │  card + toolbar
│              │ ├────────────────────────────────────────────────────────────┤ │
│ ADMINISTRAÇÃO│ │ Nome          Categoria    Custo     Venda   Estoque Status│ │
│ ▣ Produtos ◀ │ │ Notebook X    Eletrônicos  R$ 3.100  R$ 3.999   12   ●Ativo│ │
│ ▣ Pedidos    │ │ ...                                                        │ │
│ ▣ Usuários   │ ├────────────────────────────────────────────────────────────┤ │
│              │ │                          Itens por página 10 ▾  1–10 de 24 │ │
│ ‹ recolher   │ └────────────────────────────────────────────────────────────┘ │
└──────────────┴────────────────────────────────────────────────────────────────┘
  sidebar 248px (rail 72px recolhida)     conteúdo: padding 24/32px, max-width 1280px
```

- **Topbar** (`core/layout/topbar`): marca à esquerda (clicável → home); à direita, para CUSTOMER o ícone de carrinho com `matBadge` (quantidade de itens), e menu do usuário com iniciais, nome, perfil ("Administrador"/"Cliente") e "Sair". Visitante: botões "Entrar" e "Criar conta".
- **Sidebar** (`core/layout/sidebar`): `mat-sidenav mode="side"`, grupos com rótulo em caixa alta pequena (`--text-overline`), item ativo com fundo `--color-primary-50`, texto `--color-primary-700` e barra de 3 px à esquerda (`routerLinkActive`). Itens por perfil:
  - CUSTOMER: Catálogo, Carrinho, Meus pedidos.
  - ADMIN: Produtos (inclui estoque), Pedidos, Usuários. (Pagamentos não tem tela própria — ver 13.4.)
- **Page header** (`shared/ui/page-header`): título (`--text-title`), subtítulo opcional, slot de ações à direita, breadcrumb opcional em telas de detalhe ("Pedidos / #a1b2c3").
- **Footer:** removido (B6).

### 10.2 Telas existentes modernizadas (Etapa 1)

| Tela | Mudanças visuais |
|---|---|
| Login (`user-login`) | Tela sem shell: card central de 400 px sobre `--color-bg`, marca acima, campos "Usuário"/"Senha" com ícone de mostrar senha, botão "Entrar" de largura total, link "Criar conta" (habilitado na Etapa 3). |
| Lista de produtos | Card com toolbar; colunas com alinhamento numérico à direita; badge de status; estoque como "12 disponíveis" com tooltip "físico 15 · reservado 3" e cor de atenção quando `available ≤ 5` (limiar de exibição, constante no frontend); ações em menu "⋮" ("Editar", "Ajustar estoque", "Inativar/Reativar"); inativos com badge neutro em vez de opacidade. |
| Criar/editar produto | Formulário único em seções; prefixo "R$" nos preços; estoque inicial só na criação. |
| Diálogo de estoque | Mostra físico, reservado e disponível atuais; campo "Quantidade física" com explicação "não pode ser menor que o reservado (3)". |
| Usuários | Tabela com Usuário, Nome, E-mail (já vêm na resposta), Perfis (chips), menu de ações; destaque "você" na própria linha. |
| Criar/editar usuário | Seleção de perfis por checkbox (o backend aceita `authorities` na criação). |
| Confirmação | Variante destrutiva com botão vermelho e texto nomeado. |

### 10.3 Telas novas (Etapas 3 e 4)

- **Catálogo (CUSTOMER):** grade de cards (4 colunas ≥ 1280, 3 ≥ 960): ícone/ilustração por categoria (a API não tem imagem de produto — não inventar), nome, descrição truncada em 2 linhas, preço em destaque, seletor de quantidade e "Adicionar". Paginação abaixo.
- **Carrinho:** lista de itens à esquerda; à direita, card "Resumo" fixo (sticky) com subtotal estimado, aviso "preços confirmados ao finalizar" e botão "Finalizar pedido".
- **Pagamento:** card com resumo do pedido (itens e total **vindos do pedido criado**) + seleção do método (3 opções em `mat-radio` estilizado como cards) + "Pagar R$ X".
- **Meus pedidos:** tabela/lista (data, nº curto, itens, total, badge). **Detalhe do pedido:** timeline de status (Criado → Aguardando pagamento → Confirmado/Recusado/Expirado), itens, total, bloco de pagamento.
- **Admin › Pedidos:** tabela com filtro de status (chips) e campo "ID do cliente" (o filtro da API é por `customerId`; oferecer seleção a partir de `GET /users`), detalhe com pagamento.

### 10.4 Home por perfil

| Perfil | Conteúdo | Dados (endpoints reais) |
|---|---|---|
| Visitante | Hero curto com proposta da loja, botões "Entrar" e "Criar conta". **Nenhuma chamada à API** (tudo exige login, exceto sign-up). | — |
| CUSTOMER | "Olá, {nome}", atalho para o catálogo, últimos 3 pedidos com badge. | `GET /orders?size=3` |
| ADMIN | Cards de indicadores: pedidos aguardando pagamento, confirmados, produtos ativos; atalhos. | `GET /admin/orders?status=PENDING_PAYMENT&size=1` → `totalElements`; idem `CONFIRMED`; `GET /admin/products?status=ACTIVE&size=1` → `totalElements`. (Requisições leves; não criar endpoint de dashboard.) |

---

## 11. Proposta de novo layout mobile

### 11.1 Breakpoints

| Nome | Faixa | Sidebar | Conteúdo |
|---|---|---|---|
| `xs` | < 600 px | drawer `mode="over"` | padding 16 px, listas em cards, bottom nav (CUSTOMER) |
| `sm` | 600–959 px | drawer `mode="over"` | padding 24 px, tabelas simplificadas |
| `md` | 960–1279 px | rail 72 px (`mode="side"`) | padding 24 px |
| `lg` | ≥ 1280 px | sidebar 248 px | padding 32 px, max-width 1280 |

Usar `Breakpoints.Handset`/`Tablet` do CDK (retrato **e** paisagem), corrigindo B13, ou `observe('(max-width: 959.98px)')`.

### 11.2 Estrutura

```
┌─────────────────────────────┐
│ ☰  Brothers Electronics  🛒3│  topbar 56px
├─────────────────────────────┤
│ Meus pedidos                │
│ ┌─────────────────────────┐ │
│ │ #a1b2c3 · 10/12 14:32   │ │  card por pedido
│ │ 3 itens       R$ 1.299,90│ │
│ │ ● Aguardando pagamento  │ │
│ └─────────────────────────┘ │
│ ...                         │
├─────────────────────────────┤
│ ▣Catálogo 🛒Carrinho 📦Pedidos 👤Conta │  bottom nav 64px (CUSTOMER)
└─────────────────────────────┘
```

- **Drawer** (☰): mesma estrutura da sidebar, fecha ao navegar.
- **Bottom navigation** só para CUSTOMER (4 destinos frequentes). ADMIN usa apenas o drawer (fluxo de back-office, menos frequente no celular).
- **Tabelas → cards** abaixo de 600 px: um componente de lista por feature com `@if`-like `*ngIf="isHandset$ | async"` alternando template de tabela/cartão; evitar tabela com scroll horizontal para conteúdo principal.
- **Ações de linha:** menu "⋮" (já existe para produtos/usuários; padronizar).
- **Checkout:** barra de ação fixa no rodapé ("Total estimado R$ X · Finalizar"), acima da bottom nav.
- **Diálogos:** largura `min(560px, 100vw - 32px)`; em `xs`, formulário de estoque pode virar bottom sheet (`MatBottomSheet` já disponível).
- Alvos de toque ≥ 44×44 px; snackbar centralizado inferior acima da bottom nav.

---

## 12. Design system sugerido

Pequeno, implementado com **CSS custom properties + tema Angular Material 13 em SCSS**, sem biblioteca nova.

### 12.1 Estrutura de arquivos

```
src/styles/
├── _tokens.scss          # custom properties (cores, tipografia, espaçamento, raios, sombras, z-index)
├── _material-theme.scss  # mat.define-palette a partir dos tokens; define-light-theme; typography config
├── _base.scss            # reset leve, body, foco visível, links, utilitários mínimos
├── _layout.scss          # shell, page, grid de cards
└── _components.scss      # ajustes globais de Material (densidade de tabela, form-field) — só via classes próprias
src/styles.scss            # @use dos parciais (substitui styles.css)
```

`angular.json`: trocar `prebuilt-themes/purple-green.css` + `styles.css` por `src/styles.scss` (em `build` **e** `test`), e `inlineStyleLanguage: "scss"` se os componentes passarem a usar SCSS.

### 12.2 Tokens

**Tipografia**

| Token | Tamanho/linha | Peso | Uso |
|---|---|---|---|
| `--text-display` | 30/38 | 600 | Hero da home |
| `--text-title` | 24/32 | 600 | Título de página |
| `--text-heading` | 18/28 | 600 | Título de card/seção/dialog |
| `--text-body` | 14/20 | 400 | Texto padrão, células |
| `--text-body-strong` | 14/20 | 500 | Rótulos, valores |
| `--text-small` | 12/18 | 400 | Hints, metadados |
| `--text-overline` | 11/16, `letter-spacing .06em`, caixa alta | 600 | Grupos da sidebar |
| `--text-price` | 20/28, tabular | 600 | Preço no catálogo, totais |

**Espaçamento** (base 4 px): `--space-1: 4px`, `--space-2: 8px`, `--space-3: 12px`, `--space-4: 16px`, `--space-5: 20px`, `--space-6: 24px`, `--space-8: 32px`, `--space-10: 40px`, `--space-12: 48px`.

**Raios:** `--radius-sm: 6px` (inputs, badges), `--radius-md: 8px` (botões), `--radius-lg: 12px` (cards, dialogs), `--radius-full: 9999px` (avatar, chips).

**Sombras:** `--shadow-xs: 0 1px 2px rgba(16,24,40,.05)` (cards), `--shadow-md: 0 4px 8px -2px rgba(16,24,40,.10), 0 2px 4px -2px rgba(16,24,40,.06)` (menus, dropdowns), `--shadow-lg: 0 12px 16px -4px rgba(16,24,40,.08), 0 4px 6px -2px rgba(16,24,40,.03)` (dialogs).

**Bordas:** `--border: 1px solid var(--color-border)`.

**Layout:** `--topbar-height: 64px` (56 no mobile), `--sidebar-width: 248px`, `--sidebar-rail: 72px`, `--content-max: 1280px`.

**Movimento:** `--duration-fast: 120ms`, `--duration-base: 200ms`, `--easing: cubic-bezier(.2,0,0,1)`; respeitar `prefers-reduced-motion`.

**Estados interativos:** hover = fundo `--color-surface-muted` (neutros) ou `--color-primary-700` (primário); foco = `outline: 2px solid var(--color-focus-ring); outline-offset: 2px`; desabilitado = `--color-text-disabled` + `cursor: not-allowed`.

### 12.3 Tema Angular Material 13

- Paleta primária customizada (mapa `50…900` com contrastes) centrada em `#1D4ED8`; accent = primária (evita o rosa atual; FAB e `color="accent"` deixam de destoar); warn = vermelho `#D92D20`.
- `mat.define-light-theme((color: …, typography: mat.define-typography-config($font-family: 'Inter, system-ui, sans-serif'), density: 0))`; densidade `-1` só em tabelas (`mat.table-density`) se ficar apertado.
- **Regra importante para a futura migração (Etapa 5):** não sobrescrever classes internas `.mat-*` de componentes (ex.: `.mat-form-field-wrapper`) — elas mudam na migração MDC do Material 15. Estilizar via tema, tokens e classes próprias nos elementos host.

### 12.4 Componentes compartilhados (pequenos e concretos)

| Componente/pipe | Responsabilidade | Usado em |
|---|---|---|
| `app-page-header` | título, subtítulo, ações, breadcrumb | todas as páginas |
| `app-status-badge` | `[kind]="'order' \| 'payment' \| 'product'"` + `[value]` → rótulo/cor/ícone da tabela 9.3 | produtos, pedidos, pagamentos |
| `app-empty-state` | ícone, título, texto, ação opcional | listas, carrinho |
| `app-error-state` | mensagem + "Tentar novamente" (`(retry)`) | listas, detalhes |
| `app-loading` | barra/skeleton | listas, detalhes |
| `app-confirm-dialog` (existente, revisado) | variante `danger`, texto da ação, retorno `boolean` | inativar, excluir |
| `app-money` ou pipe `brl` | formata BRL pt-BR, tabular | todo preço |
| pipes `categoryLabel`, `roleLabel`, `orderStatusLabel`, `paymentStatusLabel`, `paymentMethodLabel` | rótulos pt-BR | tabelas, badges |

Sem "componente genérico de CRUD/tabela": cada lista continua dona do seu template; os compartilhados cobrem só estados e cabeçalho, onde a repetição é real.

---

## 13. Evolução funcional necessária

### 13.1 Matriz de funcionalidades

| Perfil | Funcionalidade | Endpoint(s) existentes | Situação no frontend | Etapa |
|---|---|---|---|---|
| Visitante | Criar conta (CUSTOMER) | `POST /users/sign-up` | ausente | 3 |
| CUSTOMER | Catálogo paginado | `GET /products?page&size&sort` | existe como tabela; virar grade | 3 |
| CUSTOMER | Detalhe do produto | `GET /products/{id}` | ausente (opcional) | 3 |
| CUSTOMER | Carrinho | **nenhum** (estado no cliente) | ausente | 3 |
| CUSTOMER | Criar pedido | `POST /orders` + `Idempotency-Key` | ausente | 3 |
| CUSTOMER | Pagar | `POST /payments` | ausente | 3 |
| CUSTOMER | Acompanhar status | `GET /orders/{id}`, `GET /payments/{orderId}` | ausente | 3 |
| CUSTOMER | Histórico | `GET /orders?page&size` | ausente | 3 |
| ADMIN | Produtos (CRUD + status) | `/admin/products…` | existe; falta filtro `status` e rótulos | 1/2/4 |
| ADMIN | Estoque | `/admin/inventory…` | existe (coluna + diálogo) | 1/4 |
| ADMIN | Usuários | `/users…` | existe; falta nome/e-mail, escolha de perfil na criação, proteção da própria conta | 1/2/4 |
| ADMIN | Pedidos | `GET /admin/orders?status&customerId&page&size`, `GET /admin/orders/{id}` | ausente | 4 |
| ADMIN | Pagamento de um pedido | `GET /admin/payments/{orderId}` | ausente | 4 |

**Lacunas do backend (não inventar no frontend; registrar como pedidos ao backend se forem desejadas):**

| Lacuna | Consequência no frontend |
|---|---|
| Não há disponibilidade de estoque no catálogo do CUSTOMER | Não exibir "em estoque"; tratar falta de estoque no 409 de `POST /orders`. |
| Não há busca/filtro por nome ou categoria no catálogo (só `sort`) | Não oferecer busca que filtre só a página atual (seria enganoso). Ordenação por nome/preço via `sort` é possível. |
| Não há imagem de produto | Usar ícone/ilustração por categoria. |
| Não há listagem de pagamentos (nem cliente nem admin) | Pagamento é sempre consultado a partir do pedido. |
| Não há filtro por status em `GET /orders` (cliente) | Histórico sem abas por status (filtrar só a página carregada seria incorreto). |
| `/users` não é paginado nem filtrável | Paginação no cliente (como hoje); aceitável para o volume atual. |
| Prazo de pagamento (`reservation-ttl`) não é exposto | Exibir "pague em até ~15 minutos" como texto configurável no frontend, com nota de que o servidor é a fonte da verdade; o status real vem do polling. |
| Erros 409 de pedido não têm código (estoque × chave em processamento) | Ver 13.3 — tratar ambos com a mesma estratégia segura. Sugerir ao backend um campo `code` no `ErrorModel`. |
| Excluir/rebaixar o último ADMIN é permitido | Proteção só na UI (B2). |

### 13.2 Carrinho (cliente)

- `CartStore` (`features/cart/cart.store.ts`): `BehaviorSubject<CartLine[]>` com `{ productId, quantity, name, unitPriceDisplay }`; nome e preço servem **só para exibição**.
- Persistência em `sessionStorage` com chave por usuário (`cart:<username>`), limpo no logout (evita carrinho de um usuário aparecer para outro no mesmo navegador).
- Regras espelhando `OrderLimits`: no máximo 50 produtos distintos e 999 unidades por produto; somar quando o produto já existe.
- Ao abrir o carrinho, revalidar itens com `GET /products/{id}` (ou a página do catálogo) para atualizar nome/preço e remover/sinalizar produtos que deram 404 (inativos não aparecem no catálogo). O total exibido é "estimado".
- **Não enviar** preço, total ou cliente ao criar o pedido.

### 13.3 Criação de pedido — idempotência, timeouts e respostas ambíguas

**Geração e ciclo de vida da chave**

1. Ao clicar "Finalizar pedido", se o carrinho ainda não tem chave, gerar `crypto.randomUUID()` (fallback com `crypto.getRandomValues` para navegadores antigos) e **guardá-la junto do carrinho** (`sessionStorage`) com o hash do conteúdo (productId+quantity).
2. A mesma chave é reutilizada em **todas** as tentativas enquanto o conteúdo do carrinho não mudar.
3. Qualquer alteração no carrinho **descarta a chave** (senão o backend responde 422: "chave já usada com outros itens").
4. Após resposta definitiva (201 com pedido, ou 400 de produto inválido), a chave é descartada; no 201, o carrinho é esvaziado e o usuário vai para o pagamento do pedido.

**Tratamento por resposta** (`POST /orders`)

| Resposta | Significado (backend) | Ação no frontend |
|---|---|---|
| 201 | Pedido criado **ou** repetição de chave concluída (devolve o mesmo pedido) | Limpar carrinho e chave; ir para `/orders/{id}/payment`. |
| 400 | Produto desconhecido/inativo, limites, chave ausente | Mostrar o problema; remover/sinalizar o item; **descartar a chave** (o backend já a liberou). |
| 409 "does not have enough stock" | Sem estoque; chave liberada | "Um dos produtos não tem estoque suficiente"; manter carrinho; descartar chave (uma nova tentativa é um novo pedido). |
| 409 "still being processed" | Outra requisição com a mesma chave em andamento | Aguardar e **repetir com a mesma chave** (backoff 1s, 2s, 4s; até ~60 s — após `STALE_AFTER` = 1 min o backend retoma a chave). |
| 422 | Chave reutilizada com itens diferentes | Indica bug do frontend (chave não descartada). Gerar nova chave e repetir uma vez. |
| 401/403 | Sessão/perfil | Fluxo do interceptor; ADMIN não compra (`POST /orders` é só CUSTOMER) — esconder carrinho para ADMIN. |
| **Timeout, status 0, 5xx** | **Ambíguo**: o pedido pode ter sido criado | **Não gerar chave nova.** Repetir automaticamente com a mesma chave (até 3x, backoff). Se continuar falhando, manter o carrinho com a chave e mostrar "Não conseguimos confirmar seu pedido. Tentar novamente" — a nova tentativa usa a mesma chave (24 h de validade), então não duplica. Sugerir também "Ver meus pedidos" (o pedido pode estar lá como Aguardando pagamento). |

Como os dois 409 não têm código, a diferenciação por mensagem é frágil. Estratégia segura sem depender do texto: em **qualquer** 409, repetir uma vez com a mesma chave após ~2 s; se vier 409 de novo, tratar como falta de estoque (o 409 de estoque libera a chave, então a repetição também volta 409 de estoque, de forma consistente). Pedir ao backend um `code` no `ErrorModel` para simplificar depois.

Botão "Finalizar pedido" desabilitado durante a requisição (B1) — a chave protege contra duplicidade entre abas/retentativas, o bloqueio evita requisições inúteis.

Timeout de cliente: definir `timeout(15000)` no pedido e no pagamento para converter "espera infinita" em resposta ambígua tratável.

### 13.4 Pagamento — estados transitórios e reconciliação

**Tela de pagamento** (`/orders/:id/payment`): carrega `GET /orders/{id}`; se o status não for `PENDING_PAYMENT`, redireciona para o detalhe. Exibe itens e total do **pedido** (nunca do carrinho) e a escolha do método. Nenhum dado de cartão.

`POST /payments { orderId, method }`:

| Resposta | Ação |
|---|---|
| 201 `APPROVED` | Tela de sucesso "Pedido confirmado"; detalhe do pedido mostra CONFIRMED (se o GET ainda mostrar PENDING_PAYMENT por alguns instantes, o polling resolve). |
| 201 `REJECTED` | "Pagamento recusado". Pedido vira PAYMENT_FAILED e o estoque é liberado. **Uma tentativa por pedido**: oferecer "Comprar novamente" que recoloca os itens do pedido no carrinho (novo pedido, nova chave). |
| 404 | Pedido inexistente/de outro cliente → página de erro. |
| 409 | Pedido não aguarda pagamento, já tem pagamento, expirou ou foi decidido pela reconciliação → **consultar** `GET /payments/{orderId}` e `GET /orders/{id}` e mostrar o estado real. Nunca mostrar só "erro". |
| **Timeout / status 0 / 5xx** | **Ambíguo** — não reenviar às cegas. Consultar `GET /payments/{orderId}`: **404** → nenhum pagamento registrado → pode reenviar `POST` (o backend aceita só um por pedido; o pior caso é um 409 que leva de novo à consulta). **PROCESSING** → entrar em acompanhamento. **APPROVED/REJECTED/EXPIRED** → mostrar resultado. |

**Acompanhamento (polling)** enquanto pedido = `PENDING_PAYMENT` ou pagamento = `PROCESSING`:

- `GET /orders/{id}` (+ `GET /payments/{orderId}` se já houver pagamento) com backoff: 2 s, 3 s, 5 s, 8 s, depois a cada 15 s.
- Parar ao atingir estado final, ao sair da tela (`takeUntil(destroy$)`) e pausar com a aba oculta (`document.visibilityState`).
- Limite: até ~7 min para PROCESSING (reconciliação rejeita após 5 min sem resposta + 1 min de intervalo) e até ~17 min para PENDING_PAYMENT sem pagamento (TTL de 15 min + intervalo). Depois disso, parar e oferecer "Atualizar".
- Mensagens: PROCESSING → "Estamos confirmando seu pagamento. Você pode sair desta tela; o status aparece em Meus pedidos."; PENDING_PAYMENT sem pagamento → "Aguardando pagamento — conclua em até ~15 minutos ou o pedido expira."
- Implementação: `timer`/`expand` + `switchMap` + `takeWhile(!final, true)`; uma função utilitária em `core/http/poll.ts`, testada com `fakeAsync`.

**Consistência entre pedido e pagamento:** por alguns segundos podem divergir (pagamento APPROVED com pedido ainda PENDING_PAYMENT, se o processo parou entre as etapas; a reconciliação finaliza em ~1–2 min). A UI deve priorizar o **status do pedido** como estado principal e mostrar o do pagamento como detalhe; se divergirem, mostrar "Finalizando seu pedido…" (variante informação) e continuar o polling.

### 13.5 Histórico e detalhe (CUSTOMER)

- `GET /orders?page&size=10` (já ordenado do mais novo). Lista com data (`createdAt`, Instant → `date: 'short'` pt-BR), nº curto (8 primeiros caracteres do id, com o id completo copiável), quantidade de itens, total e badge.
- Detalhe: itens (`productName`, `unitPrice`, `quantity`, `subtotal` — snapshot do momento da compra), total, timeline, bloco "Pagamento" (`GET /payments/{orderId}`; 404 = "Nenhum pagamento registrado"), ações por estado: PENDING_PAYMENT → "Pagar agora"; PAYMENT_FAILED/EXPIRED → "Comprar novamente".

### 13.6 Administração

- **Produtos:** filtro de status (`status=ACTIVE|INACTIVE`), ordenação por coluna via `sort` (já suportado), categorias via `GET /categories`, rótulos (B14). O `PATCH /admin/products/{id}` existe mas não é necessário (o formulário envia o produto completo via PUT).
- **Estoque:** manter integrado à lista de produtos (não há endpoint que liste todo o inventário; `productIds` aceita até 100 ids). Exibir físico/reservado/disponível explicitamente e destacar disponível baixo. O diálogo deve carregar `GET /admin/inventory/{productId}` ao abrir (B3).
- **Usuários:** colunas nome/e-mail, escolha de perfis na criação, proteção da própria conta (B2), paginação no cliente com `MatTableDataSource` (como hoje).
- **Pedidos:** `GET /admin/orders` com filtros `status` (chips: Todos, Aguardando pagamento, Confirmados, Recusados, Expirados) e `customerId` (seletor a partir de `GET /users`, mostrando `username`, já que a resposta de pedido traz só `customerId`); detalhe via `GET /admin/orders/{id}` com o bloco de pagamento (`GET /admin/payments/{orderId}`, 404 = sem pagamento). Somente leitura — pedidos não são editados nem cancelados pela API.
- **Pagamentos:** sem tela de lista (não há endpoint). Consulta pelo pedido e, opcionalmente, um campo "Buscar pagamento por ID do pedido".

---

## 14. Arquitetura frontend recomendada

### 14.1 Princípios

1. **Evolução gradual, uma feature por PR**, sem "big bang".
2. **Continuar com NgModules** até a Etapa 5 (standalone components não existem no Angular 13). Lazy loading via `loadChildren` já traz o benefício principal.
3. **Estado com services + RxJS** (`BehaviorSubject`), como o `AuthService`. NgRx/NGXS não se justificam: o estado compartilhado real é sessão e carrinho; o resto é estado de tela.
4. **Modelos de API separados** por direção (request/response) espelhando os DTOs; conversões (ex.: preço `string → number`) na camada de serviço.
5. **Componentes "smart" por página e "dumb" compartilhados** apenas onde há repetição real.

### 14.2 Estrutura alvo

```
src/app/
├── core/                         # singleton, importado só no AppModule
│   ├── auth/                     # auth.service, role.guard, auth.interceptor, session model
│   ├── http/                     # api-error (parser do ErrorModel), error interceptor (status 0/5xx), poll.ts, api-url
│   ├── layout/                   # shell, topbar, sidebar, bottom-nav
│   └── api/limits.ts             # constantes espelhando o backend (OrderLimits, DTOs)
├── shared/                       # SharedModule: Material enxuto + componentes/pipes da seção 12.4
│   ├── ui/                       # page-header, status-badge, empty-state, error-state, loading, confirm-dialog
│   └── pipes/                    # brl, category-label, role-label, order-status-label, payment-*-label
├── features/
│   ├── auth/                     # login, sign-up                         (rota pública)
│   ├── home/
│   ├── catalog/                  # catálogo e detalhe (CUSTOMER)          loadChildren
│   ├── cart/                     # cart.store, cart page                  loadChildren
│   ├── orders/                   # meus pedidos, detalhe, pagamento       loadChildren
│   │   └── api/                  # orders.api.ts, payments.api.ts, models
│   └── admin/                    # loadChildren, canLoad/canActivate ADMIN
│       ├── products/             # lista, form único, diálogo de estoque (inclui inventory.api)
│       ├── orders/               # lista e detalhe (inclui admin-payments.api)
│       └── users/
└── app-routing.module.ts         # só shell + loadChildren + redirects + '**'
```

**Por que `admin/` agrupado** em vez de `inventory/`, `payments/` e `users/` no topo: as rotas administrativas compartilham guard, layout e permissões, e o backend também separa por prefixo (`/admin/...`). Inventário e pagamentos-admin não têm telas próprias (são partes de produtos e pedidos), então pastas de topo para eles seriam vazias. Os **modelos de API** seguem os módulos do backend (catalog, inventory, ordering, payment, identity) dentro da feature que os consome.

### 14.3 Rotas alvo

| Rota | Perfil | Observação |
|---|---|---|
| `/` | todos | home por perfil |
| `/login`, `/sign-up` | visitante | `/user/sign` vira redirect para `/login` |
| `/catalog` | CUSTOMER (ADMIN pode ver) | `/products/list` → redirect por perfil |
| `/cart` | CUSTOMER | |
| `/orders`, `/orders/:id`, `/orders/:id/payment` | CUSTOMER | |
| `/admin/products`, `/admin/products/new`, `/admin/products/:id/edit` | ADMIN | substitui `/products/create`, `/products/update/:id` (manter redirects) |
| `/admin/orders`, `/admin/orders/:id` | ADMIN | |
| `/admin/users`, `/admin/users/new`, `/admin/users/:id/edit` | ADMIN | substitui `/user/*` (manter redirects) |
| `**` | todos | página 404 |

### 14.4 Tratamento de erros centralizado

- **Interceptor de autenticação** (existente): 401/403 como hoje + correções B16.
- **Parser `toApiError(HttpErrorResponse)`** → `{ status, message?, fieldErrors: Record<string,string> }` lendo `ErrorModel`.
- **Mensagens por contexto** no componente (o componente sabe o que estava fazendo), com fallback por status: 0 → "Sem conexão com o servidor", 404 → "Não encontrado", 409/422 → mensagem do contexto, 5xx → "O servidor encontrou um erro. Tente novamente."
- Sem `ErrorHandler` global para HTTP (esconderia contexto); um `ErrorHandler` global só para erros inesperados de runtime (log + snackbar genérico).

### 14.5 Padrão de carregamento de tela

```ts
// ilustrativo — padrão a adotar, não implementado
private readonly page$ = new BehaviorSubject<PageRequest>({ page: 0, size: 10 });
readonly state$ = this.page$.pipe(
  switchMap(req => this.api.list(req).pipe(
    map(data => ({ status: 'ready', data, req }) as const),
    catchError(error => of({ status: 'error', error, req } as const)),
    startWith({ status: 'loading', req } as const)
  ))
);
```

Resolve B3, B4 e Q7 com o mesmo mecanismo e sem biblioteca.

### 14.6 Atualização do Angular

Adiar para a Etapa 5, com justificativa: as Etapas 1–4 entregam valor visível e funcional sem depender de versão nova; migrar antes ampliaria o diff do redesign e misturaria regressões visuais (MDC no Material 15) com mudanças de layout. A condição para isso funcionar é a regra de 12.3 (não estilizar classes internas `.mat-*`).

---

## 15. Plano incremental de implementação

Cada linha é um PR pequeno e independente (salvo dependência indicada). Arquivos são os principais envolvidos.

### Etapa 0 — Diagnóstico e segurança

| PR | Escopo | Arquivos | Depende |
|---|---|---|---|
| 0.1 | Baseline: rodar `npm ci`, `ng build`, `ng test`, `npm audit`; registrar resultados no README (tamanho do bundle, falhas). Ajustar `lint` (sem `--fix`, aspas compatíveis com Windows). | `package.json`, `README.md` | — |
| 0.2 | Suíte verde: consertar specs de scaffold (providers de teste) ou removê-las quando não testarem nada; Karma `ChromeHeadless` para CI. | `src/**/*.spec.ts`, `karma.conf.js` | 0.1 |
| 0.3 | CI (GitHub Actions): `npm ci`, lint, `ng test --watch=false --browsers=ChromeHeadless`, `ng build`. | `.github/workflows/ci.yml` | 0.2 |
| 0.4 | Testes reais do núcleo: `AuthService`, `AuthInterceptorService` (só API recebe credencial, 401/403), `RoleGuard`. | `core/services/*.spec.ts`, `core/guards/role.guard.spec.ts` | 0.2 |
| 0.5 | Segurança: cabeçalhos no nginx (CSP em Report-Only primeiro, com `connect-src` gerado no `40-runtime-config.sh`); login sem senha no corpo (S3); comparação de origem (S4); revisar URL de produção (S5); nota de HTTPS no README (S12). | `nginx.conf`, `docker/40-runtime-config.sh`, `user.service.ts`, `auth-interceptor.service.ts`, `environment.prod.ts`, `README.md` | 0.4 |
| 0.6 | Submissão única em todos os formulários e ações (B1, B5) + teste. | `product-create.*`, `product-update.*`, `quantity-patch.*`, `user-create.*`, `user-update.*`, `user-login.*`, `product-list.component.ts` | 0.2 |
| 0.7 | Paginação de produtos com `switchMap` e estado de erro (B3, B4); diálogo de estoque lê `GET /admin/inventory/{id}` + teste. | `product-list.component.*`, `quantity-patch.component.ts`, `inventory.service.ts` | 0.2 |
| 0.8 | Proteção da própria conta (B2) + rota `**` e redirect `/products` (B11) + limpeza de código morto (Q3). | `user-list.*`, `user-update.*`, `auth.service.ts`, `app-routing.module.ts`, `home/service`, `section/`, `category.service.ts` | 0.2 |

### Etapa 1 — Renovação visual

| PR | Escopo | Arquivos | Depende |
|---|---|---|---|
| 1.1 | **Tokens + tema Material customizado + `styles.scss`**; remover `purple-green`; `LOCALE_ID` pt-BR (B9); `lang="pt-BR"` e título. Resultado: app inteiro já muda para tema claro azul. | `angular.json`, `src/styles/*`, `src/styles.scss` (substitui `styles.css`), `index.html`, `app.module.ts` | 0.2 |
| 1.2 | Fontes e ícones auto-hospedados (Inter + Material Icons Outlined) e ajuste da CSP (S7). | `src/assets/fonts/*`, `index.html`, `_tokens.scss`, `nginx.conf` | 1.1 |
| 1.3 | **Shell novo**: topbar, sidebar com grupos e item ativo, drawer responsivo (B13), remoção do footer (B6) e da `nav-mobile`. | `core/layout/*` (novos), `app.component.*`, `core/header/*`, `core/nav/*`, `core/footer/*` | 1.1 |
| 1.4 | Componentes compartilhados: page-header, status-badge, empty/error/loading, confirm-dialog revisado (Q10), pipes de rótulo (B14). `SharedModule` com Material enxuto (Q2). | `shared/*`, `material/material.module.ts` | 1.1 |
| 1.5 | Lista de produtos redesenhada (card, badges, menu de ações, estados, coluna de ações só ADMIN — B12; cards no mobile). | `product-list.component.*` | 1.3, 1.4 |
| 1.6 | Formulário único de produto (create/edit) redesenhado + validações alinhadas (parte de B7). | `product-create.*`, `product-update.*` → `product-form` | 1.4 |
| 1.7 | Usuários (lista e formulários) redesenhados; login em tela própria sem shell. | `user/*` | 1.3, 1.4 |
| 1.8 | Home por perfil (visitante/CUSTOMER placeholder/ADMIN com indicadores reais de produtos; pedidos entram na Etapa 4). | `home/*` | 1.3 |

### Etapa 2 — Qualidade técnica

| PR | Escopo | Arquivos | Depende |
|---|---|---|---|
| 2.1 | Modelos de API por DTO (request/response), conversão de preço (B10, Q4), constantes de limites. | `core/model/*` → `features/*/api/*`, `core/api/limits.ts` | 1.x |
| 2.2 | Erros centralizados: parser do `ErrorModel`, mensagens por status/contexto, `errorList` → campos (B8, B17), 401 único (B16), remover `console.error` (S8). | `core/http/*`, `snackbar.service.ts`, componentes | 2.1 |
| 2.3 | Lazy loading: rotas por feature, `admin` com guard, redirects das rotas antigas. | `app-routing.module.ts`, `features/*/…-routing.module.ts`, `app.module.ts` | 1.3 |
| 2.4 | Ciclo de vida: `async`/`takeUntil` para breakpoints (B15, Q5); estado de erro nas telas de edição (B18); login estando logado (B19). | listas, `*-update.*`, `user-login.*` | 2.3 |
| 2.5 | Lint com `@angular-eslint` 13 (regras de template, acessibilidade) + Prettier em todo o código (PR só de formatação). | `.eslintrc.json`, `package.json`, `src/**` | 0.3 |

### Etapa 3 — Jornada de compra

| PR | Escopo | Endpoints | Depende |
|---|---|---|---|
| 3.1 | Cadastro de cliente (sign-up) com validações do DTO e login automático após sucesso. | `POST /users/sign-up`, `POST /users/login` | 2.2 |
| 3.2 | Catálogo em grade (CUSTOMER) com paginação e ordenação. | `GET /products` | 2.1, 2.3 |
| 3.3 | `CartStore` + tela do carrinho + badge na topbar (limites, persistência por usuário, revalidação). | `GET /products/{id}` | 3.2 |
| 3.4 | Checkout: criação de pedido com `Idempotency-Key`, retentativas e tratamento 400/409/422/ambíguo (13.3). | `POST /orders` | 3.3 |
| 3.5 | Pagamento: seleção de método, tratamento 201/409/ambíguo, utilitário de polling (13.4). | `POST /payments`, `GET /payments/{orderId}`, `GET /orders/{id}` | 3.4 |
| 3.6 | Meus pedidos (lista + detalhe + timeline + "Comprar novamente"). | `GET /orders`, `GET /orders/{id}`, `GET /payments/{orderId}` | 3.5 |
| 3.7 | Home do CUSTOMER com últimos pedidos. | `GET /orders?size=3` | 3.6 |

### Etapa 4 — Administração

| PR | Escopo | Endpoints | Depende |
|---|---|---|---|
| 4.1 | Admin › Pedidos: lista com filtros status/cliente, detalhe com pagamento. | `GET /admin/orders`, `GET /admin/orders/{id}`, `GET /admin/payments/{orderId}`, `GET /users` | 2.3, 1.4 |
| 4.2 | Indicadores da home do ADMIN (pedidos por status). | `GET /admin/orders?status=…&size=1` | 4.1 |
| 4.3 | Produtos: filtro de status, ordenação por coluna, categorias da API, destaque de estoque baixo. | `GET /admin/products?status&sort`, `GET /categories` | 1.5 |
| 4.4 | Usuários: perfis na criação, nome/e-mail, busca local. | `/users` | 1.7 |

### Etapa 5 — Atualização tecnológica

| PR | Escopo |
|---|---|
| 5.1 | Alinhar versões dentro do 13 (core/cli `13.3.x` = material/cdk), Node 16 → mantém; registrar baseline de testes visuais (screenshots) das telas principais. |
| 5.2 | Angular 13 → 14 (`ng update @angular/core@14 @angular/cli@14 @angular/material@14`), TypeScript 4.7, Node 16/18. Typed forms (opcional, por tela). |
| 5.3 | 14 → 15: **migração MDC do Material** (maior risco visual); revisar tema e classes. Node 18. Standalone opcional. |
| 5.4 | 15 → 16 → 17 (um major por PR): builder `application` (esbuild), control flow (`@if/@for`) opcional, Node 18/20. |
| 5.5 | Seguir até a versão LTS/ativa vigente (Angular 19+ exige Node 18.19+/20/22); atualizar `Dockerfile` (`node:20`/`22`), RxJS 7.8, zone.js, Karma → avaliar Jest/Web Test Runner só se Karma for descontinuado na versão alvo. |

Regra da etapa: **um major por PR**, sempre com CI verde e comparação visual das telas.

---

## 16. Estratégia de testes

| Camada | Ferramenta | O que testar | Quando |
|---|---|---|---|
| Unitário de serviços | Jasmine + `HttpClientTestingModule` | URLs, parâmetros, headers (`Authorization` só para a API, `Idempotency-Key` presente e reaproveitado), conversões de tipo, parser de erro | Etapas 0, 2, 3 |
| Unitário de lógica | Jasmine + `fakeAsync`/`tick` | `CartStore` (limites, soma, persistência por usuário, descarte de chave ao mudar o carrinho), utilitário de polling (backoff, parada em estado final, pausa), mapeamento de status → badge | Etapas 2, 3 |
| Componente | TestBed (com `NoopAnimationsModule`, `SharedModule`) | Estados loading/erro/vazio, botão desabilitado durante envio, colunas por perfil, ações escondidas sem permissão | Etapas 0–4 |
| Guard/interceptor | TestBed | Redirecionamentos, `returnUrl`, 401 único | Etapa 0 |
| Fluxos críticos (E2E) | Playwright (independe da versão do Angular) contra backend em Docker Compose | Login → catálogo → carrinho → pedido → pagamento aprovado; simulador em REJECT → pedido recusado; retry com mesma chave (interceptar e abortar a 1ª resposta) | Etapa 3 (opcional, recomendado) |
| Visual | Screenshots Playwright das telas principais | Proteção contra regressão nas Etapas 1 e 5 | Etapa 1 (baseline) / 5 |
| Acessibilidade | `@axe-core/playwright` ou checagem manual com Lighthouse | Contraste, rótulos, foco | Etapa 1 |

Cenários obrigatórios da jornada de compra (Etapa 3):

1. Timeout no `POST /orders` → nova tentativa usa **a mesma** `Idempotency-Key`.
2. Alterar o carrinho após uma falha ambígua → **nova** chave.
3. 409 em `POST /payments` → consulta `GET /payments/{orderId}` e exibe o estado real.
4. Polling para quando o pedido sai de `PENDING_PAYMENT` e quando o componente é destruído.
5. Nenhuma requisição de pedido/pagamento contém preço, total ou `customerId`.

Meta de cobertura pragmática: ≥ 80% em `core/` e nos serviços/stores de `orders`/`cart`; sem meta global para componentes de apresentação.

---

## 17. Critérios de aceitação por etapa

### Etapa 0
- [ ] `npm ci && ng build && ng test --watch=false` passam localmente e no CI; resultado do `npm audit` registrado.
- [ ] Nenhum formulário/ação envia duas requisições com duplo clique (teste automatizado para criação de produto e usuário).
- [ ] Trocar de página rapidamente sempre mostra os dados da última página pedida; falha de carregamento mostra estado de erro, nunca dados de outra página.
- [ ] O diálogo de estoque abre com o valor atual vindo da API.
- [ ] A própria conta aparece identificada; excluir/rebaixar a si mesmo exige confirmação explícita e atualiza/encerra a sessão.
- [ ] URL inexistente mostra página 404; `/products` redireciona.
- [ ] nginx envia CSP (ao menos Report-Only), `X-Content-Type-Options`, `Referrer-Policy` e `frame-ancestors`; login não envia senha no corpo.

### Etapa 1
- [ ] Nenhuma referência a `purple-green`, `--accent-primary` rosa ou fundo `#303030`.
- [ ] Todas as cores vêm de tokens; pares texto/fundo usados passam AA (verificado com ferramenta).
- [ ] Moeda e datas em pt-BR (`R$ 1.299,90`, `10/12/2026`).
- [ ] Shell novo em desktop, tablet e celular (retrato **e** paisagem), sem footer sobrepondo conteúdo.
- [ ] Todas as listas têm estados carregando, vazio e erro.
- [ ] Nenhum enum cru na interface.
- [ ] Ícones via `<mat-icon>` com `aria-hidden`; botões de ícone com `aria-label`; `lang="pt-BR"`.
- [ ] Nenhuma funcionalidade existente removida (checklist: login, listar/criar/editar/inativar/reativar produto, ajustar estoque, listar/criar/editar/excluir usuário).
- [ ] Build de produção dentro dos budgets.

### Etapa 2
- [ ] Modelos de API espelham os DTOs; preços tratados como número após a fronteira de serviço.
- [ ] Erros 400/409/422 mostram mensagem específica; erros de campo do backend aparecem no campo.
- [ ] Rotas de feature carregadas sob demanda (verificar chunks no build).
- [ ] Nenhuma subscription manual sem término em componentes.
- [ ] Lint com regras Angular passa no CI.

### Etapa 3
- [ ] Cliente cria conta, entra, adiciona produtos, finaliza pedido e paga só escolhendo o método.
- [ ] Requisições de pedido contêm apenas `productId`/`quantity` + `Idempotency-Key`; de pagamento, apenas `orderId`/`method`.
- [ ] Repetir o pedido após timeout não cria pedido duplicado (teste E2E ou de integração com interceptação).
- [ ] Os quatro estados de pedido e de pagamento têm rótulo, cor e ícone; estados transitórios mostram progresso e são atualizados sem recarregar a página.
- [ ] Pedido recusado ou expirado oferece "Comprar novamente".
- [ ] Carrinho não vaza entre usuários no mesmo navegador.

### Etapa 4
- [ ] ADMIN lista pedidos com filtros por status e cliente e vê o pagamento de cada pedido.
- [ ] Indicadores da home usam apenas endpoints existentes.
- [ ] Produtos filtráveis por status; categorias da API.

### Etapa 5
- [ ] Angular em versão com suporte ativo/LTS; Node suportado no Dockerfile.
- [ ] CI verde e screenshots sem regressão não intencional a cada major.

---

## 18. Dependências e riscos

| Risco/dependência | Probabilidade | Impacto | Mitigação |
|---|---|---|---|
| **Migração MDC (Material 15)** quebrar estilos do redesign | Alta (se houver overrides de `.mat-*`) | Alto | Regra 12.3; screenshots de baseline na Etapa 1. |
| Ambiente sem Node (esta máquina) e Node 16 EOL | Certa | Médio | Usar Node 16 via nvm/volta só para este projeto até a Etapa 5, ou build via Docker; CI define a versão. |
| Contrato do backend mudar (MVP em evolução) | Média | Médio | Modelos de API isolados por feature; testes de serviço com payloads reais copiados do backend; revisar `docs/` e Swagger a cada etapa. |
| 409 de pedido sem código distinguível | Certa | Baixo/médio | Estratégia de 13.3 (repetir uma vez com a mesma chave); pedir `code` no `ErrorModel` ao backend. |
| Prazo de pagamento não exposto pela API | Certa | Baixo | Texto aproximado + polling como verdade; sugerir `expiresAt` no `OrderResponseDTO`. |
| Credenciais Basic no navegador (S1) | — | Médio | CSP agora; mudança de autenticação depende do backend. |
| Catálogo exige login | Certa | Médio (UX de loja) | Home de visitante sem dados; decisão de abrir `/products` ao público é do backend. |
| `crypto.randomUUID` indisponível (HTTP sem TLS ou navegador antigo) | Baixa | Médio | Fallback com `getRandomValues`; produção em HTTPS. |
| Escopo visual crescer e atrasar a jornada de compra | Média | Médio | Etapa 1 limitada às telas existentes + shell; telas novas já nascem no padrão. |
| Budgets de CSS do Angular | Média | Baixo | Estilos base no global; ajustar budget conscientemente se preciso. |
| Testes E2E dependem do backend com MongoDB replica set + Redis | Média | Médio | `docker-compose` do backend no CI do frontend, ou E2E só em pipeline noturno. |

---

## 19. Ordem recomendada de execução

```
Etapa 0  0.1 → 0.2 → 0.3 ─┬→ 0.4 → 0.5
                          ├→ 0.6
                          ├→ 0.7
                          └→ 0.8
Etapa 1  1.1 → 1.2
           └→ 1.3 ─┬→ 1.4 → 1.5 → 1.6 → 1.7 → 1.8
Etapa 2  2.1 → 2.2 ; 2.3 → 2.4 ; 2.5 (a qualquer momento após 0.3)
Etapa 3  3.1 ; 3.2 → 3.3 → 3.4 → 3.5 → 3.6 → 3.7
Etapa 4  4.1 → 4.2 ; 4.3 ; 4.4
Etapa 5  5.1 → 5.2 → 5.3 → 5.4 → 5.5
```

Sequência resumida recomendada (≈ 33 PRs):

1. **0.1–0.3** baseline, suíte verde e CI (sem isso, o resto é às cegas).
2. **0.6, 0.7** bugs que corrompem dados (duplicidade, estoque errado).
3. **0.4, 0.5, 0.8** segurança e consistência de sessão.
4. **1.1** tema + tokens + locale → **primeira melhoria visual perceptível** com diff pequeno.
5. **1.3, 1.4** shell e componentes de estado.
6. **1.5–1.8** telas existentes no novo padrão.
7. **2.1–2.4** modelos de API, erros e lazy loading (pré-requisitos da jornada de compra).
8. **3.1–3.7** jornada de compra.
9. **4.1–4.4** administração de pedidos e refinamentos.
10. **2.5** e **5.x** lint completo e atualização do Angular, um major por vez.

---

## Apêndice A — Contratos do backend usados neste plano

Fonte: `order-registration-api` (`src/main/java/com/brotherselectronics/orderregistration`).

| Endpoint | Request | Response | Erros relevantes | Fonte |
|---|---|---|---|---|
| `POST /users/login` | header Basic; corpo ignorado | `SystemUserResponseDTO { id, username, name, email, authorities[], ... }` | 401 | `identity/controllers/UserController.java` |
| `POST /users/sign-up` (público) | `{ username ≤50, password 8–72, name ≤100, email ≤254 }` | 201 `SystemUserResponseDTO` (sempre CUSTOMER) | 400, 409 (username/e-mail já usado, sem dizer qual) | `CustomerSignUpRequestDTO`, `SystemUserService.signUpCustomer` |
| `GET /users` | — | `SystemUserResponseDTO[]` (sem paginação) | | `UserController` |
| `POST /users` | `{ username, password, authorities: Role[] }` | 201 | 409 | `SystemUserCreateRequestDTO` |
| `PUT /users/{id}` | `{ password? (vazio mantém), authorities? (vazio mantém) }` | 200 | 404 | `SystemUserService.update` |
| `DELETE /users/{id}` | — | 204 | 404 | |
| `GET /products` | `page ≥0, size ≥1, sort=name` | `Page<{ id, name, description, unitPurchaseSale: string, category }>` (só ACTIVE) | 422 (parâmetros) | `ProductController`, `CatalogProductResponseDTO` |
| `GET /products/{id}` | — | idem item | 404 | |
| `GET /admin/products` | `page, size, status?, sort` | `Page<{ ..., unitPurchasePrice: string, status }>` | | `AdminProductController`, `ProductResponseDTO` |
| `POST /admin/products`, `PUT /admin/products/{id}` | `{ name*, description, unitPurchasePrice 0–9999.99, unitPurchaseSale* >0–9999.99, category* }` | 201/200 | 400 (`errorList`) | `ProductRequestDTO` |
| `POST /admin/products/{id}/deactivate` \| `/activate` | — | 200 (idempotente) | 404 | |
| `GET /categories` | — | `["ELETRONIC","NOT_DEFINED"]` | | `CategoryController` |
| `GET /admin/inventory?productIds=a,b` | ≤100 ids | `[{ productId, physical, reserved, available }]` | | `AdminInventoryController` |
| `PATCH /admin/inventory/{productId}` | `{ physical: int 0–1.000.000 }` | `InventoryResponseDTO` | 409 (abaixo do reservado) | `InventoryUpdateRequestDTO` |
| `POST /orders` (CUSTOMER) | header `Idempotency-Key` (≤64); `{ items: [{ productId, quantity 1–999 }] }` (1–50) | 201 `{ id, customerId, status, items[{ productId, productName, unitPrice, quantity, subtotal }], total, createdAt }` | 400, 409 (estoque / chave em processamento), 422 (chave com outros itens) | `OrderController`, `OrderService.place`, `OrderLimits` |
| `GET /orders` (CUSTOMER) | `page ≥0, size 1–100` | `Page<OrderResponseDTO>` mais novos primeiro | | `OrderControllerSwagger` |
| `GET /orders/{id}` (CUSTOMER) | — | `OrderResponseDTO` | 404 (inclusive pedido de outro cliente) | |
| `POST /payments` (CUSTOMER) | `{ orderId, method: PIX\|CREDIT_CARD\|DEBIT_CARD }` | 201 `{ orderId, method, amount, status: APPROVED\|REJECTED, createdAt }` | 404, 409 | `PaymentController`, `PaymentService.pay` |
| `GET /payments/{orderId}` (CUSTOMER) | — | `PaymentResponseDTO` | 404 (sem pagamento / outro cliente) | |
| `GET /admin/orders` | `status?, customerId?, page, size 1–100` | `Page<OrderResponseDTO>` | | `AdminOrderController` |
| `GET /admin/orders/{id}` | — | `OrderResponseDTO` | 404 | |
| `GET /admin/payments/{orderId}` | — | `PaymentResponseDTO` | 404 | `AdminPaymentController` |

Erro padrão (`shared/handlers/ErrorModel.java`): `{ httpStatus: "BAD_REQUEST", timestamp, message, details, errorList: [{ field, rejectValue, message }] }`.
Temporizações (`application.yml`): `reservation-ttl: 15m`; reconciliações a cada 1 min; pagamento sem resposta rejeitado após 5 min; chave de idempotência retomável após 1 min (`OrderService.STALE_AFTER`) e válida por 24 h.

---

## Apêndice B — Limitações desta auditoria

- **Nada foi executado.** A máquina usada não tem Node.js instalado; `npm ci`, `ng build`, `ng test`, `npm audit` e lint **não foram rodados**. As afirmações sobre a suíte de testes quebrada (B20/Q15) vêm da leitura das specs, não da execução. A PR 0.1 existe para confirmar.
- A interface não foi aberta no navegador; achados visuais vêm do código (templates/CSS) e das regras de layout do Angular Material 13.
- Os contrastes de cor são estimados e devem ser validados com ferramenta no PR de tokens.
- O backend foi lido na branch `main` local (`51c6466`); mudanças posteriores no contrato devem ser reconciliadas antes da Etapa 3.
- O PDF `docs/especificacao-dominio-e-requisitos-v1.0.pdf` do backend não foi lido; regras de negócio foram extraídas do código, que é a fonte executável.
