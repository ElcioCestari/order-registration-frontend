import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorIntl, MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatRadioModule } from '@angular/material/radio';
import { MatSelectModule } from '@angular/material/select';
import { MatSortModule } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { PageHeaderModule } from './page-header.module';
import { PortuguesePaginatorIntl } from './paginator-intl';
import { CategoryLabelPipe, RoleLabelPipe } from './pipes/label.pipes';
import { ConfirmDialogComponent } from './ui/confirm-dialog.component';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from './ui/screen-states.component';
import { StatusBadgeComponent } from './ui/status-badge.component';
import { IntegerValidatorDirective } from './validators';

/**
 * The Material modules the features use (Q2: the old MaterialModule re-exported ~50, from datepicker to
 * drag-drop), plus the shared components and pipes. A feature imports this and nothing else from
 * Material; a module joins the list when a template starts using it. Only for lazy modules: AppModule
 * lists the few it needs itself, or all of these would be in the first download.
 */
const MATERIAL = [
  MatButtonModule,
  MatCheckboxModule,
  MatDialogModule,
  MatIconModule,
  MatInputModule, // includes the form field
  MatMenuModule,
  MatPaginatorModule,
  MatProgressBarModule,
  MatRadioModule,
  MatSelectModule,
  MatSortModule,
  MatTableModule,
  MatTooltipModule
];

const SHARED = [
  StatusBadgeComponent,
  LoadingComponent,
  EmptyStateComponent,
  ErrorStateComponent,
  ConfirmDialogComponent,
  CategoryLabelPipe,
  RoleLabelPipe,
  IntegerValidatorDirective
];

@NgModule({
  declarations: SHARED,
  imports: [CommonModule, ...MATERIAL],
  exports: [CommonModule, PageHeaderModule, ...MATERIAL, ...SHARED],
  providers: [{ provide: MatPaginatorIntl, useClass: PortuguesePaginatorIntl }]
})
export class SharedModule {}
