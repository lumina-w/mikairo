import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LogoutDialog } from '@/features/auth/logout-dialog';
import { useSyncStore } from '@/shared/offline/sync-store';

afterEach(() => {
  useSyncStore.setState({ pendingCount: 0 });
  vi.restoreAllMocks();
});

describe('sign out dialog', () => {
  it.each([0, 2])('renders valid markup with %i pending changes', (pendingCount) => {
    useSyncStore.setState({ pendingCount });
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <LogoutDialog onClose={() => undefined} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription();
    expect(error).not.toHaveBeenCalled();
  });
});
