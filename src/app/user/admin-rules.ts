import { Role } from '../core/model/role';
import { UserSystem } from '../core/model/user-system';

/**
 * Whether `username` is the only ADMIN in `users`. Deleting that account, or taking its ADMIN role away,
 * would leave nobody able to manage users and products. The API does not refuse it, so the screens do.
 */
export function isLastAdmin(users: UserSystem[], username: string): boolean {
  const admins = users.filter(user => user.authorities.includes(Role.ADMIN));
  return admins.length === 1 && admins[0].username === username;
}
