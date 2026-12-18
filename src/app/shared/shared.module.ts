import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { MatLegacyButtonModule as MatButtonModule } from '@angular/material/legacy-button';
import { MatLegacyCheckboxModule as MatCheckboxModule } from '@angular/material/legacy-checkbox';
import { MatLegacyDialogModule as MatDialogModule } from '@angular/material/legacy-dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatLegacyInputModule as MatInputModule } from '@angular/material/legacy-input';
import { MatLegacyMenuModule as MatMenuModule } from '@angular/material/legacy-menu';
import {
  MatLegacyPaginatorIntl as MatPaginatorIntl,
  MatLegacyPaginatorModule as MatPaginatorModule
} from '@angular/material/legacy-paginator';
import { MatLegacyProgressBarModule as MatProgressBarModule } from '@angular/material/legacy-progress-bar';
import { MatLegacyRadioModule as MatRadioModule } from '@angular/material/legacy-radio';
import { MatLegacySelectModule as MatSelectModule } from '@angular/material/legacy-select';
import { MatSortModule } from '@angular/material/sort';
import { MatLegacyTableModule as MatTableModule } from '@angular/material/legacy-table';
import { MatLegacyTooltipModule as MatTooltipModule } from '@angular/material/legacy-tooltip';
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
