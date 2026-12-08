import examples from '@/mocks/examples.gen.json';

type Examples = Record<
  string,
  { method: string; path: string; responses: Record<string, unknown> }
>;

/** A deep copy of the contract example of an operation's response (default 200). */
export function example<T = unknown>(operationId: string, status = '200'): T {
  const entry = (examples as Examples)[operationId];
  const value = entry?.responses[status];
  if (value === undefined) throw new Error(`No contract example for ${operationId} ${status}`);
  return structuredClone(value) as T;
}
