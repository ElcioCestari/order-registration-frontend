export interface UserSystem {
  id?: string;
  username: string;
  password: string;
  authorities: string[];
  /** Only accounts from the public sign-up have them; the ADMIN's create form does not ask. */
  name?: string | null;
  email?: string | null;
}
