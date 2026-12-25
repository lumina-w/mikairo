/** The error codes the OAuth callback can send back (flow 12); any other one is generic. */
export const CALLBACK_ERROR_CODES = [
  'invalid_state',
  'access_denied',
  'invalid_scope',
  'invalid_grant',
  'rate_limited',
  'provider_error',
  'sync_token_expired',
] as const;
export type CallbackErrorCode = (typeof CALLBACK_ERROR_CODES)[number] | 'generic';

export type ConnectResult = { kind: 'connected' } | { kind: 'error'; code: CallbackErrorCode };

/** Reads `?result=connected|error&code=<code>` of the callback redirect. */
export function readConnectResult(params: URLSearchParams): ConnectResult | null {
  const result = params.get('result');
  if (result === 'connected') return { kind: 'connected' };
  if (result !== 'error') return null;
  const code = params.get('code');
  const known = CALLBACK_ERROR_CODES.find((item) => item === code);
  return { kind: 'error', code: known ?? 'generic' };
}
