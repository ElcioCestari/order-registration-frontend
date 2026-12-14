/**
 * A user as the app shows it: what UserResponse (user/api/user-api.ts) brings, without the account flags
 * no screen uses. It has no password: the API never sends one back.
 */
export interface User {
  id?: string;
  username: string;
  authorities: string[];
  /** Only accounts from the public sign-up have them; the ADMIN's create form does not ask. */
  name?: string | null;
  email?: string | null;
}
