// The backend's validation limits, repeated here so a form refuses what the API would answer 400 to (B7).
// Each one names the DTO it comes from: change both together.

/** Highest price, sale or cost: @DecimalMax("9999.99") in ProductRequestDTO. */
export const PRICE_MAX = 9999.99;

/** Highest physical quantity: @Max(1_000_000) in InventoryUpdateRequestDTO; integers only. */
export const STOCK_MAX = 1_000_000;

// Users. The ADMIN's create endpoint takes any non-blank value, but the public sign-up
// (CustomerSignUpRequestDTO) has these, and the plan asks for one rule on both screens.
/** @Size(max = 50) on username. */
export const USERNAME_MAX = 50;
/** @Size(max = 100) on name. */
export const NAME_MAX = 100;
/** @Size(max = 254) on email. */
export const EMAIL_MAX = 254;
/**
 * @Size(min = 8, max = 72) on password. The DTO counts characters, but BCrypt refuses more than 72 bytes
 * and the API then answers 500, so the forms count bytes (see maxBytes): "ç" is two, an emoji four.
 */
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;

// One order, from OrderLimits. The cart stops at them, so it never holds what could not be ordered.
/** Different products: MAX_ITEMS. */
export const ORDER_PRODUCTS_MAX = 50;
/** Units of one product: MAX_QUANTITY. */
export const ORDER_UNITS_MAX = 999;
