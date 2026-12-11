import { isApiUrl } from './api-url';

describe('isApiUrl', () => {
  const PAGE = 'http://localhost:4200/products/list';

  describe('API at the root of a host', () => {
    const API = 'http://localhost:8080';

    it('accepts URLs of the API', () => {
      expect(isApiUrl('http://localhost:8080/products', API, PAGE)).toBeTrue();
      expect(isApiUrl('http://localhost:8080/users/login?x=1', API, PAGE)).toBeTrue();
      expect(isApiUrl('http://localhost:8080', API, PAGE)).toBeTrue();
    });

    it('accepts the host in another letter case (hosts are case-insensitive)', () => {
      expect(isApiUrl('http://LOCALHOST:8080/products', API, PAGE)).toBeTrue();
    });

    it('rejects hosts that only start with the same characters', () => {
      expect(isApiUrl('http://localhost:8080.evil.com/products', API, PAGE)).toBeFalse();
      expect(isApiUrl('http://localhost:8080@evil.com/products', API, PAGE)).toBeFalse();
    });

    it('rejects another port or scheme of the same host', () => {
      expect(isApiUrl('http://localhost:9090/products', API, PAGE)).toBeFalse();
      expect(isApiUrl('https://localhost:8080/products', API, PAGE)).toBeFalse();
    });

    it('treats relative URLs as the frontend itself', () => {
      expect(isApiUrl('assets/config.json', API, PAGE)).toBeFalse();
      expect(isApiUrl('/products', API, PAGE)).toBeFalse();
    });

    it('rejects what cannot be parsed', () => {
      expect(isApiUrl('http://', API, PAGE)).toBeFalse();
      expect(isApiUrl('http://localhost:8080/products', 'not a url', 'not a url either')).toBeFalse();
    });
  });

  describe('API under a path', () => {
    const API = 'https://example.com/api';

    it('accepts URLs inside the path', () => {
      expect(isApiUrl('https://example.com/api', API, PAGE)).toBeTrue();
      expect(isApiUrl('https://example.com/api/products', API, PAGE)).toBeTrue();
      expect(isApiUrl('https://example.com/api/products', `${API}/`, PAGE)).toBeTrue();
    });

    it('rejects paths that only start with the same characters, or are outside it', () => {
      expect(isApiUrl('https://example.com/api-admin/users', API, PAGE)).toBeFalse();
      expect(isApiUrl('https://example.com/other', API, PAGE)).toBeFalse();
    });
  });

  it('with the API on the same origin as the page, accepts its relative URLs', () => {
    expect(isApiUrl('/products', '', 'https://shop.example.com/home')).toBeTrue();
    expect(isApiUrl('https://evil.com/products', '', 'https://shop.example.com/home')).toBeFalse();
  });
});
