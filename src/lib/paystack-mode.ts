/** Paystack on its test keys (no real money): the coin shop stays shut for players, so nobody mints free coins with
 * the test card (owner, 3 Dec 2026: going live on the test keys, not charging anyone yet). Server only. */
export const testKeys = () => (process.env.PAYSTACK_SECRET_KEY ?? "").startsWith("sk_test_");

/** Coins can be bought: live keys, or the owner trying the shop. */
export const coinShopOpen = (isAdmin: boolean) => !testKeys() || isAdmin;
