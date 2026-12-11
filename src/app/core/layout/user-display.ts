import { Role } from '../model/role';

/**
 * Letters for the avatar. The session only has the username, so it is split on the usual separators:
 * "elcio.taira" gives "ET", "admin" gives "A".
 */
export function initials(username: string): string {
  return username
    .split(/[\s._-]+/)
    .filter(part => part.length > 0)
    .slice(0, 2)
    .map(part => part.charAt(0).toUpperCase())
    .join('');
}

/** The role as people read it; the highest one when there are several. */
export function roleLabel(authorities: readonly string[]): string {
  if (authorities.includes(Role.ADMIN)) {
    return 'Administrador';
  }
  if (authorities.includes(Role.CUSTOMER)) {
    return 'Cliente';
  }
  return '';
}
