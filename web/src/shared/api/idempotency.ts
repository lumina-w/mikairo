/** A fresh `Idempotency-Key` for an operation with a cost (coin purchase, import, sync push). */
export function newIdempotencyKey(): string {
  return crypto.randomUUID();
}
