import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatRippleModule } from '@angular/material/core';
import { MatDialogModule } from '@angular/material/dialog';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { CategoryLabelPipe, RoleLabelPipe } from './pipes/label.pipes';
import { ConfirmDialogComponent } from './ui/confirm-dialog.component';
import { PageHeaderComponent } from './ui/page-header.component';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from './ui/screen-states.component';
import { StatusBadgeComponent } from './ui/status-badge.component';
import { IntegerValidatorDirective } from './validators';

/**
 * The Material modules the app really uses (Q2: the old MaterialModule re-exported ~50, from datepicker
 * to drag-drop), plus the shared components and pipes. A feature imports this and nothing else from
 * Material; a module joins the list when a template starts using it.
 */
const MATERIAL = [
  MatButtonModule,
  MatCardModule,
  MatCheckboxModule,
  MatDialogModule,
  MatDividerModule,
  MatIconModule,
  MatInputModule, // includes the form field
  MatMenuModule,
  MatPaginatorModule,
  MatProgressBarModule,
  MatRippleModule,
  MatSelectModule,
  MatSidenavModule,
  MatSnackBarModule,
  MatTableModule,
  MatTooltipModule
];

const SHARED = [
  PageHeaderComponent,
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
  exports: [CommonModule, ...MATERIAL, ...SHARED]
})
export class SharedModule {}
