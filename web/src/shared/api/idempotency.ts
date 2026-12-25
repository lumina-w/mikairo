/** A fresh `Idempotency-Key` for an operation with a cost or a create a retry must not repeat (coin purchase, export, sync push, habit). */
export function newIdempotencyKey(): string {
  return crypto.randomUUID();
}
