import { Pipe, PipeTransform } from '@angular/core';
import { categoryLabel, rolesLabel } from '../labels';

/** {{ product.category | categoryLabel }} → "Eletrônicos" */
@Pipe({
  name: 'categoryLabel',
  standalone: false
})
export class CategoryLabelPipe implements PipeTransform {
  transform(category: string | null | undefined): string {
    return categoryLabel(category);
  }
}

/** {{ user.authorities | roleLabel }} → "Administrador, Cliente"; also takes a single role */
@Pipe({
  name: 'roleLabel',
  standalone: false
})
export class RoleLabelPipe implements PipeTransform {
  transform(roles: string | readonly string[] | null | undefined): string {
    return rolesLabel(roles);
  }
}
