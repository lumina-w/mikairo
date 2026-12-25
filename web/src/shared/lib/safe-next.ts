/**
 * Only same-origin paths are followed after sign-in (open redirect guard):
 * `//host` and `/\host` are protocol-relative in browsers, so both are refused.
 */
export function safeNext(value: string | null | undefined, fallback = '/today'): string {
  if (!value?.startsWith('/')) return fallback;
  if (value.startsWith('//') || value.startsWith('/\\')) return fallback;
  return value;
}
