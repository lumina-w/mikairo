import { env } from '@/app/env/env';
import { apiFetch } from '@/shared/api/client';
import { toApiError } from '@/shared/api/problem';
import type { paths } from '@/shared/api/schema.gen';

/**
 * django-allauth headless (`browser` client) endpoints of the contract. Their
 * bodies follow the allauth headless specification of the version pinned in
 * the API (documented exception: `AllauthEnvelope`), so they are typed here
 * instead of in the generated schema.
 */
export type AuthPath = Extract<keyof paths, `/auth/browser/v1/${string}`>;

export interface AllauthFlow {
  id: string;
  is_pending?: boolean;
  provider?: { id: string };
}

export interface AllauthEnvelope {
  status: number;
  data?: {
    user?: { id?: number | string; email?: string; display?: string };
    flows?: AllauthFlow[];
    email?: string;
    /** What Google sent for the account about to be created (`provider/signup`). */
    profile?: { display_name: string; email: string };
  };
  meta?: { is_authenticated?: boolean };
}

export interface AllauthResult {
  status: number;
  authenticated: boolean;
  pendingFlow: string | null;
  envelope: AllauthEnvelope;
}

/**
 * Calls an allauth endpoint. Success (200) and "authentication pending" (401
 * with flows) both resolve; validation errors, rate limits and server errors
 * throw an ApiError normalized from the allauth envelope.
 */
export async function allauth(
  method: 'GET' | 'POST' | 'DELETE',
  path: AuthPath,
  body?: Record<string, unknown>,
  headers: Record<string, string> = {},
): Promise<AllauthResult> {
  const response = await apiFetch(
    new Request(new URL(`${env.apiBaseUrl}${path}`, location.origin), {
      method,
      headers: { 'Content-Type': 'application/json', ...headers },
      body: body ? JSON.stringify(body) : undefined,
    }),
  );
  const envelope = (await response
    .json()
    .catch(() => ({ status: response.status }))) as AllauthEnvelope;
  if (response.ok || response.status === 401) {
    const pending = envelope.data?.flows?.find((flow) => flow.is_pending)?.id ?? null;
    return {
      status: response.status,
      authenticated: envelope.meta?.is_authenticated === true,
      pendingFlow: pending,
      envelope,
    };
  }
  throw toApiError(envelope, response);
}

/**
 * Google sign-in starts with a browser form post (allauth `provider/redirect`),
 * so the provider and the callback happen in the top-level window.
 */
export function submitGoogleRedirect(csrfToken: string, callbackPath = '/today'): void {
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = `${env.apiBaseUrl}/auth/browser/v1/auth/provider/redirect`;
  const fields = {
    provider: 'google',
    process: 'login',
    callback_url: new URL(callbackPath, location.origin).toString(),
    csrfmiddlewaretoken: csrfToken,
  };
  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = name;
    input.value = value;
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
}
