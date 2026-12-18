import { enableProdMode, provideZoneChangeDetection } from '@angular/core';
import { platformBrowserDynamic } from '@angular/platform-browser-dynamic';

import { AppModule } from './app/app.module';
import { environment } from './environments/environment';

if (environment.production) {
  enableProdMode();
}

/** Replaces the page with a plain message. textContent, not innerHTML: nothing in it is parsed as HTML. */
function showStartupError(message: string): void {
  const paragraph = document.createElement('p');
  paragraph.textContent = message;
  document.body.replaceChildren(paragraph);
}

// assets/config.json is written by the Docker image at startup (see docker/40-runtime-config.sh)
// and overrides the build-time environment. When it is missing (e.g. `ng serve`), the
// environment file is used as is.
fetch('assets/config.json', { cache: 'no-store' })
  .then(response => (response.ok ? response.json() : {}))
  .catch(() => ({}))
  .then(config => Object.assign(environment, config))
  .then(() => {
    if (!environment.apiUrl) {
      // A production build has no API URL of its own: it must come from config.json
      showStartupError('Configuração ausente: defina API_URL ao iniciar a imagem Docker (assets/config.json).');
      throw new Error('No API URL: assets/config.json is missing or has no apiUrl');
    }
    return platformBrowserDynamic().bootstrapModule(AppModule, {
      applicationProviders: [provideZoneChangeDetection()]
    });
  })
  .catch(err => console.error(err));
