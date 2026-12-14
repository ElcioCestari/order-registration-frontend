/*
 * The users API as the backend writes it. Requests and responses differ: the password only ever goes
 * out (the API never returns it), and name and e-mail only come back (the ADMIN's form does not set them).
 */

/** SystemUserResponseDTO: GET /users, GET /users/{id}, POST /users/login. */
export interface UserResponse {
  id: string;
  username: string;
  /** Only accounts from the public sign-up have them. */
  name: string | null;
  email: string | null;
  authorities: string[];
  accountNonExpired: boolean;
  accountNonLocked: boolean;
  credentialsNonExpired: boolean;
  enabled: boolean;
}

/** SystemUserCreateRequestDTO: POST /users, an ADMIN creating any account. */
export interface UserCreateRequest {
  username: string;
  password: string;
  authorities: string[];
}

/** CustomerSignUpRequestDTO: POST /users/sign-up, public. No roles: the API always creates a CUSTOMER. */
export interface SignUpRequest {
  username: string;
  password: string;
  name: string;
  email: string;
}

/** SystemUserUpdateRequestDTO: PUT /users/{id}. The id is in the URL, and the username never changes. */
export interface UserUpdateRequest {
  /** Left out to keep the current password: the API only changes it when it has text. */
  password?: string;
  authorities: string[];
}

/** What POST /users/login checks, sent in the Authorization header, never in the body. */
export interface Credentials {
  username: string;
  password: string;
}

/** The body of an edit: a blank password is left out, so it reads "keep it" rather than "set it to empty". */
export function toUserUpdateRequest(password: string, authorities: string[]): UserUpdateRequest {
  return password ? { password, authorities } : { authorities };
}
