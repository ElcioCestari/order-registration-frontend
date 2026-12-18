import { Component, ChangeDetectionStrategy } from '@angular/core';
import { MatIconRegistry } from '@angular/material/icon';
import { NavigationError, Router } from '@angular/router';
import { filter } from 'rxjs';
import { SnackbarService } from './core/services/snackbar.service';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class AppComponent {
  constructor(iconRegistry: MatIconRegistry, router: Router, snackBar: SnackbarService) {
    // Every <mat-icon> uses the Outlined set, the only icon font the app ships (material-icons package);
    // the default class, "material-icons", would point at a font that is not loaded
    iconRegistry.setDefaultFontSetClass('material-icons-outlined');

    // A lazy page's file can fail to download: no connection, or a deploy replaced it since this tab
    // opened. Without a message the click would simply do nothing. No automatic reload: offline, it would
    // trade a working page for the browser's error page.
    router.events
      .pipe(filter((event): event is NavigationError => event instanceof NavigationError))
      .subscribe(event => {
        if (event.error?.name === 'ChunkLoadError') {
          snackBar.show('Não foi possível abrir a página. Verifique a conexão e recarregue o site.', false);
        }
      });
  }
}
