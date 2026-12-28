import { describe, expect, it } from 'vitest';
import apiTypes from '@/shared/api/schema.gen.ts?raw';
import { PERSIST_BUSTER } from '@/shared/offline/query-persister';

describe('the persisted cache', () => {
  it('is dropped when the API types change, even within one version', async () => {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(apiTypes));
    const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0'));
    const hash = hex.join('').slice(0, 12);
    expect(PERSIST_BUSTER.split(':').slice(0, 2)).toEqual([__APP_VERSION__, hash]);
  });
});
