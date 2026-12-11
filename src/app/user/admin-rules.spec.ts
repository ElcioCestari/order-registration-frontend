import { Role } from '../core/model/role';
import { UserSystem } from '../core/model/user-system';
import { isLastAdmin } from './admin-rules';

function user(username: string, ...authorities: Role[]): UserSystem {
  return { username, password: '', authorities };
}

describe('isLastAdmin', () => {
  it('is true for the only ADMIN', () => {
    expect(isLastAdmin([user('ana', Role.ADMIN), user('bia', Role.CUSTOMER)], 'ana')).toBeTrue();
  });

  it('is false when another ADMIN exists', () => {
    expect(isLastAdmin([user('ana', Role.ADMIN), user('caio', Role.CUSTOMER, Role.ADMIN)], 'ana')).toBeFalse();
  });

  it('is false for a user who is not ADMIN', () => {
    expect(isLastAdmin([user('ana', Role.ADMIN), user('bia', Role.CUSTOMER)], 'bia')).toBeFalse();
  });
});
