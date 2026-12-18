import { Category } from '../core/model/category';
import { Role } from '../core/model/role';
import { categoryLabel, paymentMethodLabel, rolesLabel, statusDisplay } from './labels';

describe('labels', () => {
  describe('categoryLabel (B14)', () => {
    it('uses the same words as the backend enum', () => {
      expect(categoryLabel(Category.ELETRONIC)).toBe('Eletrônicos');
      expect(categoryLabel(Category.NOT_DEFINED)).toBe('Sem categoria');
    });

    it('shows an unknown key as it came, rather than hiding it', () => {
      expect(categoryLabel('BOOKS')).toBe('BOOKS');
    });

    it('shows nothing for a missing value', () => {
      expect(categoryLabel(undefined)).toBe('');
      expect(categoryLabel(null)).toBe('');
    });
  });

  describe('paymentMethodLabel', () => {
    it('names the methods in Portuguese and leaves an unknown one as it came', () => {
      expect(paymentMethodLabel('PIX')).toBe('Pix');
      expect(paymentMethodLabel('CREDIT_CARD')).toBe('Cartão de crédito');
      expect(paymentMethodLabel('DEBIT_CARD')).toBe('Cartão de débito');
      expect(paymentMethodLabel('BOLETO')).toBe('BOLETO');
      expect(paymentMethodLabel(undefined)).toBe('');
    });
  });

  describe('rolesLabel (B14)', () => {
    it('lists the roles in words instead of "ADMIN,CUSTOMER"', () => {
      expect(rolesLabel([Role.ADMIN, Role.CUSTOMER])).toBe('Administrador, Cliente');
      expect(rolesLabel([Role.CUSTOMER])).toBe('Cliente');
    });

    it('accepts a single role', () => {
      expect(rolesLabel(Role.ADMIN)).toBe('Administrador');
    });

    it('is empty without roles', () => {
      expect(rolesLabel([])).toBe('');
      expect(rolesLabel(undefined)).toBe('');
    });
  });

  describe('statusDisplay (plan table 9.3)', () => {
    it('describes product statuses', () => {
      expect(statusDisplay('product', 'ACTIVE')).toEqual({ label: 'Ativo', tone: 'success' });
      expect(statusDisplay('product', 'INACTIVE')).toEqual({ label: 'Inativo', tone: 'neutral' });
    });

    it('describes order statuses, with icons', () => {
      expect(statusDisplay('order', 'PENDING_PAYMENT')).toEqual({
        label: 'Aguardando pagamento',
        tone: 'warning',
        icon: 'schedule'
      });
      expect(statusDisplay('order', 'PAYMENT_FAILED')).toEqual({
        label: 'Pagamento recusado',
        tone: 'error',
        icon: 'cancel'
      });
    });

    it('describes payment statuses', () => {
      expect(statusDisplay('payment', 'PROCESSING')).toEqual({ label: 'Processando', tone: 'info', icon: 'sync' });
      expect(statusDisplay('payment', 'APPROVED')).toEqual({
        label: 'Aprovado',
        tone: 'success',
        icon: 'check_circle'
      });
    });

    it('keeps the domains apart: EXPIRED exists in both orders and payments', () => {
      expect(statusDisplay('order', 'EXPIRED').label).toBe('Expirado');
      expect(statusDisplay('payment', 'EXPIRED').label).toBe('Expirado');
      expect(statusDisplay('product', 'EXPIRED')).toEqual({ label: 'EXPIRED', tone: 'neutral' });
    });

    it('shows an unknown status as it came, in neutral, so a new backend value is still visible', () => {
      expect(statusDisplay('order', 'ON_HOLD')).toEqual({ label: 'ON_HOLD', tone: 'neutral' });
    });
  });
});
