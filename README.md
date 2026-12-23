# order-registration-frontend

Web app of **Order Registration**, a small shop with orders, stock and simulated payment.
The backend is [order-registration-api](https://github.com/ElcioCestari/order-registration-api). The interface is in
Brazilian Portuguese.

Built with Angular 22 and Angular Material.

## Screens

| Catalog | Order waiting for payment |
|---------|---------------------------|
| ![Catalog with products, prices and add to cart buttons](docs/screenshots/catalogo.png) | ![Order detail with status timeline and pay button](docs/screenshots/pedido.png) |

| Admin: orders | Admin: products and stock |
|---------------|---------------------------|
| ![List of orders with customer, total and status](docs/screenshots/admin-pedidos.png) | ![Product list with cost, price, stock and status](docs/screenshots/admin-produtos.png) |

<p align="center">
  <img src="docs/screenshots/catalogo-celular.png" alt="Catalog on a phone" width="300">
</p>

## What you can do

| Profile    | Screens                                                                                         |
|------------|-------------------------------------------------------------------------------------------------|
| Visitor    | sign up and log in                                                                              |
| `CUSTOMER` | browse the catalog, fill a cart, place an order, pay it, follow its status and buy again        |
| `ADMIN`    | manage products and stock, manage users, see every order by status and customer, with its payment |

## Points worth a look

* **No double order:** a retry reuses the same `Idempotency-Key`; a changed cart gets a new one.
* **Prices are never sent:** the order request carries only product ids and quantities.
* **Cart per user:** it does not leak between accounts in the same browser.
* **One image for every environment:** the API address is read when the container starts.
* **CI:** format, lint (accessibility rules included), unit tests, production build and a smoke test of the Docker
  image with its security headers.

## Run it

First start the API, as described in its [README](https://github.com/ElcioCestari/order-registration-api#how-to-run).
Then, with Docker:

```bash
docker compose up --build
```

The app is at `http://localhost`. It calls the API at `/api`, which nginx forwards to the `api` service on
the Docker network of the API's `docker-compose`, so start the whole API with it first (`docker compose up -d`).

To call an API elsewhere (for example one running outside Docker), set `API_URL`:
`API_URL=http://localhost:8080 docker compose up --build`, and start that API with `ALLOWED_HOST=http://localhost` so
that it accepts this origin. `API_URL` must be `/api` or a plain
`http(s)://host[:port][/path]` URL; anything else stops the container. A production build
served outside this image, with no `assets/config.json`, shows a configuration message instead of starting.

## Development

Requires Node 22.22.3 or newer and Chrome (for the unit tests).

```bash
npm ci
npm start          # dev server on http://localhost:4200
npm run test:ci    # unit tests (Karma/Jasmine, headless)
npm run lint
npm run format:check
```

End-to-end tests (Playwright) run locally against a disposable API and database: see [`e2e/README.md`](e2e/README.md).

## Security

The app authenticates with HTTP Basic: every request carries the username and password, only Base64 encoded. Outside
local development, serve **both** this frontend and the API over HTTPS (for example behind a reverse proxy that
terminates TLS; the API redirects to HTTPS when it sees `X-Forwarded-Proto`).

nginx sends security headers on every response: `Content-Security-Policy-Report-Only`, `X-Content-Type-Options`,
`X-Frame-Options`, `Referrer-Policy` and `Permissions-Policy`. The CSP only **reports** for now.

## License

Copyright (C) 2022-2026 Elcio Cestari Taira

This project is licensed under the [GNU Affero General Public License v3.0](LICENSE) (`AGPL-3.0-only`).
