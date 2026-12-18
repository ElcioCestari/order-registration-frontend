// Portuguese words for the API's enum values (B14): the screen never shows ELETRONIC or ADMIN,CUSTOMER.
// An unknown value is shown as it came: a value the backend added later is still visible, and easy to spot.

const CATEGORIES: Record<string, string> = {
  // same words as the backend's Category enum
  ELETRONIC: 'Eletrônicos',
  NOT_DEFINED: 'Sem categoria'
};

const ROLES: Record<string, string> = {
  ADMIN: 'Administrador',
  CUSTOMER: 'Cliente'
};

const PAYMENT_METHODS: Record<string, string> = {
  PIX: 'Pix',
  CREDIT_CARD: 'Cartão de crédito',
  DEBIT_CARD: 'Cartão de débito'
};

export function categoryLabel(category: string | null | undefined): string {
  return category ? CATEGORIES[category] ?? category : '';
}

export function roleLabel(role: string): string {
  return ROLES[role] ?? role;
}

export function paymentMethodLabel(method: string | null | undefined): string {
  return method ? PAYMENT_METHODS[method] ?? method : '';
}

/** "Administrador, Cliente" for ["ADMIN", "CUSTOMER"]. */
export function rolesLabel(roles: string | readonly string[] | null | undefined): string {
  if (!roles) {
    return '';
  }
  return (typeof roles === 'string' ? [roles] : roles).map(roleLabel).join(', ');
}

/** The colors of the tokens' state palette: text, background and border of each. */
export type StatusTone = 'success' | 'warning' | 'error' | 'info' | 'neutral';
export type StatusKind = 'product' | 'order' | 'payment';

export interface StatusDisplay {
  label: string;
  tone: StatusTone;
  /** Material icon; the badge never relies on color alone, the label is always there. */
  icon?: string;
}

// Plan table 9.3. Orders and payments arrive in step 3; their statuses live here so every screen agrees.
const STATUSES: Record<StatusKind, Record<string, StatusDisplay>> = {
  product: {
    ACTIVE: { label: 'Ativo', tone: 'success' },
    INACTIVE: { label: 'Inativo', tone: 'neutral' }
  },
  order: {
    PENDING_PAYMENT: { label: 'Aguardando pagamento', tone: 'warning', icon: 'schedule' },
    CONFIRMED: { label: 'Confirmado', tone: 'success', icon: 'check_circle' },
    PAYMENT_FAILED: { label: 'Pagamento recusado', tone: 'error', icon: 'cancel' },
    EXPIRED: { label: 'Expirado', tone: 'neutral', icon: 'timer_off' }
  },
  payment: {
    PROCESSING: { label: 'Processando', tone: 'info', icon: 'sync' },
    APPROVED: { label: 'Aprovado', tone: 'success', icon: 'check_circle' },
    REJECTED: { label: 'Recusado', tone: 'error', icon: 'cancel' },
    EXPIRED: { label: 'Expirado', tone: 'neutral', icon: 'timer_off' }
  }
};

export function statusDisplay(kind: StatusKind, value: string): StatusDisplay {
  return STATUSES[kind][value] ?? { label: value, tone: 'neutral' };
}
