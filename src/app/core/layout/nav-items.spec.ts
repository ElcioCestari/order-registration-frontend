import { Role } from '../model/role';
import { navGroupsFor } from './nav-items';

describe('navGroupsFor', () => {
  const labels = (authorities: string[]) =>
    navGroupsFor(authorities).map(group => `${group.label}: ${group.items.map(item => item.label).join(', ')}`);

  it('shows nothing to a visitor: every page needs a login', () => {
    expect(navGroupsFor([])).toEqual([]);
  });

  it('shows the store to a customer', () => {
    expect(labels([Role.CUSTOMER])).toEqual(['Loja: Catálogo, Carrinho, Meus pedidos']);
  });

  it('shows the administration pages to an admin', () => {
    expect(labels([Role.ADMIN])).toEqual(['Administração: Produtos, Usuários, Pedidos']);
  });

  it('shows both groups to a user with both roles, store first', () => {
    expect(labels([Role.CUSTOMER, Role.ADMIN])).toEqual([
      'Loja: Catálogo, Carrinho, Meus pedidos',
      'Administração: Produtos, Usuários, Pedidos'
    ]);
  });

  it('links to section roots, so the item stays active on their inner pages', () => {
    const links = navGroupsFor([Role.ADMIN]).flatMap(group => group.items.map(item => item.link));

    expect(links).toEqual(['/admin/products', '/admin/users', '/admin/orders']);
  });

  it('ignores roles it does not know', () => {
    expect(navGroupsFor(['AUDITOR'])).toEqual([]);
  });
});
