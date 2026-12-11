import { HttpClientTestingModule } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatIconModule, MatIconRegistry } from '@angular/material/icon';
import { AppComponent } from './app.component';

describe('AppComponent', () => {
  it('makes <mat-icon> use the self-hosted Outlined icon font', () => {
    TestBed.configureTestingModule({ imports: [MatIconModule, HttpClientTestingModule] });
    const registry = TestBed.inject(MatIconRegistry);

    new AppComponent(registry);

    // the class that outlined.css (material-icons package) styles; "material-icons" would need a second font
    expect(registry.getDefaultFontSetClass()).toBe('material-icons-outlined');
  });
});
