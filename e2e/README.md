# E2E (Playwright) do Order Registration

Testes de ponta a ponta que rodam LOCAL contra uma API e um banco descartáveis. Os `@smoke` respondem "o sistema está
de pé e o principal funciona?" (login, cadastro, permissões, catálogo, pedido idempotente, pagamento, fluxo do cliente,
listas do admin, celular). Os casos vêm de `../../qa/suite.md` (seção 3).

## Rodar o smoke (um comando)

    e2e/run-smoke.sh

O script confere Mongo (27017) e Redis (6379) (não sobe nem derruba), sobe a API em `E2E_API_URL` com o banco
`e2e-<data>-<hora>` e o `ng serve` na porta de `E2E_BASE_URL`, roda `playwright test --grep @smoke` e para só o que
ele subiu. Se uma porta já estiver em uso, avisa e sai sem matar nada. Argumentos extras vão para o Playwright
(`e2e/run-smoke.sh -g S11`). Logs em `e2e/logs/`.

Pré-requisitos: containers do Mongo e Redis no ar (`docker compose up -d` na pasta da API), jar da API em
`order-registration-api/target/` (`./mvnw package -DskipTests`), `npm ci` na raiz do front, Node 22 e
`cd e2e && PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm i`.

## Variáveis

| Variável                                               | Padrão                                                                     |
| ------------------------------------------------------ | -------------------------------------------------------------------------- |
| `E2E_API_URL`                                          | `http://localhost:8081` (nunca 8080: é a API do desenvolvimento)           |
| `E2E_BASE_URL`                                         | `http://localhost:4300` (a API sobe com `ALLOWED_HOST` igual a este valor) |
| `E2E_ADMIN_USER` / `E2E_ADMIN_PASSWORD`                | `admin` / `Baseline-Admin-123`                                             |
| `CHROME_BIN`                                           | Chrome/chrome-headless-shell a usar; sem ele vale o Chromium do Playwright |
| `E2E_NODE_BIN`, `E2E_API_JAR`, `E2E_DB`, `E2E_LOG_DIR` | só para o script                                                           |

O front compilado chama `http://localhost:8080`; o fixture `helpers/fixtures.ts` reescreve essas chamadas para
`E2E_API_URL`. Se o Chrome precisar de bibliotecas fora do sistema, exporte `LD_LIBRARY_PATH` antes.

## Rodar sem o script (API e front já no ar)

    cd e2e && npx playwright test --grep @smoke      # ou --grep @full

## Convenções

Cada teste cria os próprios dados (nomes e usuários únicos), não depende de ordem, espera por elementos e não usa
pausas fixas. `@smoke` no título para o essencial e `@full` para o resto. Falha por defeito real do sistema entra
como `test.fail()` com o ID do defeito.
