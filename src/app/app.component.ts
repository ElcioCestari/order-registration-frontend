import { Component } from '@angular/core';
import { MatIconRegistry } from '@angular/material/icon';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent {
  constructor(iconRegistry: MatIconRegistry) {
    // Every <mat-icon> uses the Outlined set, the only icon font the app ships (material-icons package);
    // the default class, "material-icons", would point at a font that is not loaded
    iconRegistry.setDefaultFontSetClass('material-icons-outlined');
  }
}
