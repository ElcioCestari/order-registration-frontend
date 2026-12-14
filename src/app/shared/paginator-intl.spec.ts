import { PortuguesePaginatorIntl } from './paginator-intl';

describe('PortuguesePaginatorIntl', () => {
  const { getRangeLabel } = new PortuguesePaginatorIntl();

  it('says which items are on the page, up to the last one', () => {
    expect(getRangeLabel(0, 12, 30)).toBe('1 – 12 de 30');
    expect(getRangeLabel(2, 12, 30)).toBe('25 – 30 de 30');
    expect(getRangeLabel(0, 12, 0)).toBe('0 de 0');
  });
});
