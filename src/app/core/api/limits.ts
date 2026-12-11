// The backend's validation limits, repeated here so a form refuses what the API would answer 400 to (B7).
// Each one names the DTO it comes from: change both together.

/** Highest price, sale or cost: @DecimalMax("9999.99") in ProductRequestDTO. */
export const PRICE_MAX = 9999.99;

/** Highest physical quantity: @Max(1_000_000) in InventoryUpdateRequestDTO; integers only. */
export const STOCK_MAX = 1_000_000;
