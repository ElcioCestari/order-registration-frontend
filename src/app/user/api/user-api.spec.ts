import { Role } from '../../core/model/role';
import { toUserUpdateRequest } from './user-api';

describe('user API', () => {
  it('leaves a blank password out of an edit, so the current one stays', () => {
    expect(toUserUpdateRequest('', [Role.ADMIN])).toEqual({ authorities: [Role.ADMIN] });
  });

  it('sends a new password when there is one', () => {
    expect(toUserUpdateRequest('segredo123', [Role.CUSTOMER])).toEqual({
      password: 'segredo123',
      authorities: [Role.CUSTOMER]
    });
  });
});
