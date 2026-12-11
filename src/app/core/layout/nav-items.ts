import { Role } from '../model/role';

export interface NavItem {
  label: string;
  /** Material Symbols name, drawn with the Outlined icon font. */
  icon: string;
  link: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

// Links point at section roots (/products redirects to its list): routerLinkActive then keeps the item
// highlighted on the section's inner pages too, such as /products/update/42.
const STORE: NavGroup = {
  label: 'Loja',
  items: [{ label: 'Catálogo', icon: 'storefront', link: '/products' }]
};

const ADMINISTRATION: NavGroup = {
  label: 'Administração',
  items: [
    { label: 'Produtos', icon: 'inventory_2', link: '/products' },
    { label: 'Usuários', icon: 'group', link: '/user' }
  ]
};

/**
 * The sidebar's groups for a user's roles. Only shows what the route guards allow, and nothing to a
 * visitor: every page but the login needs a session. Cart and orders join the store group in step 3.
 */
export function navGroupsFor(authorities: readonly string[]): NavGroup[] {
  const groups: NavGroup[] = [];
  if (authorities.includes(Role.CUSTOMER)) {
    groups.push(STORE);
  }
  if (authorities.includes(Role.ADMIN)) {
    groups.push(ADMINISTRATION);
  }
  return groups;
}
