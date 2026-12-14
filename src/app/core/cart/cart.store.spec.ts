import { Category } from '../model/category';
import { Product } from '../model/product';
import { Role } from '../model/role';
import { AuthService, Session } from '../services/auth.service';
import { CartStore, totalOf } from './cart.store';

const session = (username: string, ...authorities: Role[]): Session => ({ username, authorities, authHeader: 'x' });
const ana = session('ana', Role.CUSTOMER);
const bia = session('bia', Role.CUSTOMER);

const product = (id: string, unitPurchaseSale = 10): Product => ({
  id,
  name: `Product ${id}`,
  unitPurchaseSale,
  category: Category.ELETRONIC
});

describe('CartStore', () => {
  let auth: AuthService;
  let cart: CartStore;

  const quantities = () => cart.lines.map(line => [line.productId, line.quantity]);
  /** What a reload of the page does: everything is built again from the storage. */
  const reload = () => {
    auth = new AuthService();
    cart = new CartStore(auth);
  };

  beforeEach(() => {
    sessionStorage.clear();
    reload();
    auth.start(ana);
  });
  afterEach(() => sessionStorage.clear());

  describe('adding', () => {
    it('adds up the units of a product it already has, in the same line and with the latest price', () => {
      cart.add(product('a', 10));
      cart.add(product('b'));
      expect(cart.add(product('a', 12), 2)).toBe('added');

      expect(quantities()).toEqual([
        ['a', 3],
        ['b', 1]
      ]);
      expect(cart.lines[0].unitPrice).toBe(12);
    });

    it('takes 999 units of a product and refuses one more, keeping what it had', () => {
      cart.add(product('a'), 998);
      expect(cart.add(product('a'), 2)).toBe('too-many-units');
      expect(cart.add(product('a'))).toBe('added');
      expect(cart.add(product('a'))).toBe('too-many-units');

      expect(quantities()).toEqual([['a', 999]]);
    });

    it('takes 50 different products, and after that only more units of them', () => {
      for (let i = 0; i < 50; i++) {
        expect(cart.add(product(`p${i}`))).toBe('added');
      }

      expect(cart.add(product('one more'))).toBe('too-many-products');
      expect(cart.add(product('p0'))).toBe('added');
      expect(cart.lines.length).toBe(50);
    });
  });

  it('changes the quantity, but not to one an order could not have', () => {
    cart.add(product('a'));
    cart.setQuantity('a', 5);
    [0, -1, 1.5, 1000, NaN].forEach(invalid => cart.setQuantity('a', invalid));

    expect(quantities()).toEqual([['a', 5]]);
  });

  it('removes a product', () => {
    cart.add(product('a'));
    cart.add(product('b'));
    cart.remove('a');

    expect(quantities()).toEqual([['b', 1]]);
  });

  it('refreshes the name and the price, without bringing back a product that was removed', () => {
    cart.add(product('a', 10), 3);
    cart.refresh({ ...product('a', 8), name: 'New name' });
    cart.refresh(product('removed'));

    expect(cart.lines).toEqual([{ productId: 'a', name: 'New name', unitPrice: 8, quantity: 3 }]);
  });

  it('tells how many units it has as they change', () => {
    const units: number[] = [];
    cart.units$.subscribe(value => units.push(value));
    cart.add(product('a'), 2);
    cart.add(product('b'));

    expect(units).toEqual([0, 2, 3]);
  });

  it('adds up in cents, so no cent is lost or made up', () => {
    cart.add(product('a', 0.1));
    cart.add(product('b', 0.2));
    cart.add(product('c', 1.1), 3);

    expect(totalOf(cart.lines)).toBe(3.6);
  });

  describe('the key of its order', () => {
    beforeEach(() => {
      cart.add(product('a'), 2);
      cart.add(product('b'));
    });

    it('is the same for the same items, whatever their price, their order or a reload', () => {
      const key = cart.orderKey(cart.lines);
      expect(key).toMatch(/^[0-9a-f]{32}$/);

      cart.refresh(product('a', 99));
      expect(cart.orderKey([...cart.lines].reverse())).toBe(key);
      reload();
      expect(cart.orderKey(cart.lines)).toBe(key);
    });

    it('is another one for other items: the API refuses a key used for something else', () => {
      const key = cart.orderKey(cart.lines);
      cart.setQuantity('a', 3);
      const changed = cart.orderKey(cart.lines);

      expect(changed).not.toBe(key);
      expect(cart.orderKey(cart.lines.slice(1))).not.toBe(changed);
    });

    it('is another one after the order is placed: buying the same again is a new order', () => {
      const lines = cart.lines;
      const key = cart.orderKey(lines);
      cart.ordered(lines);
      expect(cart.lines).toEqual([]);

      cart.add(product('a'), 2);
      cart.add(product('b'));
      expect(cart.orderKey(cart.lines)).not.toBe(key);
    });

    it('is not handed to the next user', () => {
      const key = cart.orderKey(cart.lines);
      auth.start(bia);
      cart.add(product('a'), 2);
      cart.add(product('b'));

      expect(cart.orderKey(cart.lines)).not.toBe(key);
    });
  });

  it('keeps what was added while the order was on its way', () => {
    cart.add(product('a'), 2);
    const sent = cart.lines;
    cart.add(product('a'));
    cart.add(product('b'));
    cart.ordered(sent);

    expect(quantities()).toEqual([
      ['a', 1],
      ['b', 1]
    ]);
  });

  describe('whose it is', () => {
    beforeEach(() => cart.add(product('a'), 2));

    it('comes back after a reload', () => {
      reload();

      expect(quantities()).toEqual([['a', 2]]);
    });

    it('is erased on logout', () => {
      auth.end();

      expect(cart.lines).toEqual([]);
      expect(sessionStorage.getItem('cart')).toBeNull();

      auth.start(ana);
      expect(cart.lines).toEqual([]);
    });

    it('is not shown to who signs in next, even without a logout', () => {
      auth.start(bia);

      expect(cart.lines).toEqual([]);
      expect(sessionStorage.getItem('cart')).toBeNull();
    });

    it('is not shown to who signs in next when the store was not there to see the change', () => {
      new AuthService().start(bia);
      reload();

      expect(cart.lines).toEqual([]);
    });

    it('stays when the same session is renewed, as after a password change', () => {
      auth.start({ ...ana, authHeader: 'new password' });

      expect(quantities()).toEqual([['a', 2]]);
    });

    it('is nobody’s without a customer: an ADMIN does not buy', () => {
      auth.start(session('root', Role.ADMIN));
      cart.add(product('a'));

      expect(cart.lines).toEqual([]);
      expect(sessionStorage.getItem('cart')).toBeNull();
    });
  });

  describe('a stored cart that makes no sense', () => {
    it('is ignored when it is not JSON', () => {
      sessionStorage.setItem('cart', '{"username":');
      reload();

      expect(cart.lines).toEqual([]);
    });

    it('keeps only the lines that are whole', () => {
      const good = { productId: 'a', name: 'A', unitPrice: 1, quantity: 1 };
      const lines = [good, null, { ...good, quantity: 0 }, { ...good, unitPrice: '1.00' }, { name: 'no id' }];
      sessionStorage.setItem('cart', JSON.stringify({ username: 'ana', lines }));
      reload();

      expect(cart.lines).toEqual([good]);
    });
  });
});
