/**
 * CSRF token held in memory only (never in storage). Fetched from the contract
 * endpoint `GET /auth/csrf`, which also sets the `csrftoken` cookie, and sent
 * as `X-CSRFToken` on every unsafe request.
 */
let token: string | null = null;
let inflight: Promise<string> | null = null;

export const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export async function getCsrfToken(
  baseUrl: string,
  fetcher: typeof fetch = fetch,
): Promise<string> {
  if (token) return token;
  inflight ??= fetcher(`${baseUrl}/auth/csrf`, {
    credentials: 'include',
    headers: { Accept: 'application/json' },
  })
    .then(async (response) => {
      if (!response.ok) throw new Error(`CSRF token request failed with ${response.status}`);
      const body = (await response.json()) as { csrf_token: string };
      token = body.csrf_token;
      return token;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

export function resetCsrfToken(): void {
  token = null;
}
