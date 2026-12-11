import { Role } from '../model/role';
import { initials, roleLabel } from './user-display';

describe('user display', () => {
  describe('initials', () => {
    it('takes the first letter of the first two parts of the username', () => {
      expect(initials('elcio.taira')).toBe('ET');
      expect(initials('ana_maria-souza')).toBe('AM');
      expect(initials('joão silva')).toBe('JS');
    });

    it('takes one letter from a single-word username', () => {
      expect(initials('admin')).toBe('A');
    });

    it('survives separators at the edges and an empty name', () => {
      expect(initials('.bia.')).toBe('B');
      expect(initials('')).toBe('');
    });
  });

  describe('roleLabel', () => {
    it('names the role in Portuguese instead of showing the enum (no raw enum in the UI)', () => {
      expect(roleLabel([Role.ADMIN])).toBe('Administrador');
      expect(roleLabel([Role.CUSTOMER])).toBe('Cliente');
    });

    it('prefers Administrador when the user has both roles', () => {
      expect(roleLabel([Role.CUSTOMER, Role.ADMIN])).toBe('Administrador');
    });

    it('is empty for unknown roles', () => {
      expect(roleLabel(['AUDITOR'])).toBe('');
    });
  });
});
