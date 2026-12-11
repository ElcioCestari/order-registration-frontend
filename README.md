# OrderRegistrationFrontend

## This project is frontend from [order-registration-api](https://github.com/ElcioCestari/order-registration-api)

<br>

And was generated with [Angular CLI](https://github.com/angular/angular-cli) version 13.1.4.

## Development server

Run `ng serve` for a dev server. Navigate to `http://localhost:4200/`. The app will automatically reload if you change any of the source files.

## Code scaffolding

Run `ng generate component component-name` to generate a new component. You can also use `ng generate directive|pipe|service|class|guard|interface|enum|module`.

## Build

Run `ng build` to build the project. The build artifacts will be stored in the `dist/` directory.

## Running unit tests

Run `ng test` to execute the unit tests via [Karma](https://karma-runner.github.io).

## Docker

```bash
docker build -t order-registration-frontend .
docker run -p 4200:80 -e API_URL=http://localhost:8080 order-registration-frontend
```

`API_URL` is read when the container starts (`docker/40-runtime-config.sh`), so one image serves any
environment. It must be a plain `http(s)://host[:port][/path]` URL; anything else stops the container.
A production build without it (served outside this image, with no `assets/config.json`) shows a
configuration message instead of starting.

nginx sends security headers on every response: `Content-Security-Policy-Report-Only`,
`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` and `Permissions-Policy`. The CSP only
**reports** for now: open the browser console and look for `[Report Only]` messages while using the app.
Once a release shows none, the header can be renamed to `Content-Security-Policy` to enforce it.
`sh docker/smoke-test.sh` (run in CI) checks the headers on each kind of route.

## Production: HTTPS is required

The app authenticates with HTTP Basic: every request carries the username and password, only Base64
encoded. Over plain HTTP anyone on the network path can read them. Outside local development, serve
**both** this frontend and the API over HTTPS (for example behind a reverse proxy that terminates TLS;
the API redirects to HTTPS when it sees `X-Forwarded-Proto`). Browsers also offer some APIs only on
secure origins, such as `crypto.randomUUID()`, planned for the idempotency keys of orders.

## Running end-to-end tests

Run `ng e2e` to execute the end-to-end tests via a platform of your choice. To use this command, you need to first add a package that implements end-to-end testing capabilities.

## Further help

To get more help on the Angular CLI use `ng help` or go check out the [Angular CLI Overview and Command Reference](https://angular.io/cli) page.
