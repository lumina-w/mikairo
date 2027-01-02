import { act, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useTimerLockStore } from '@/app/layout/timer-lock-store';
import { UpdatePrompt } from '@/app/layout/update-prompt';
import { useSessionStore } from '@/features/sessions/session-store';
import { renderUi } from '@/test/render';

const updateServiceWorker = vi.fn();

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [true, vi.fn()],
    offlineReady: [false, vi.fn()],
    updateServiceWorker,
  }),
}));

describe('UpdatePrompt', () => {
  afterEach(() => {
    useSessionStore.setState({ active: null });
    updateServiceWorker.mockClear();
  });

  it('offers the new version and applies it on Update now', async () => {
    const { user } = renderUi(<UpdatePrompt />);
    expect(screen.getByRole('region', { name: 'Hay una versión nueva' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Actualizar ahora' }));
    expect(updateServiceWorker).toHaveBeenCalledWith(true);
  });

  it('keeps Update now waiting with its reason while a focus session runs', async () => {
    useSessionStore.setState({
      active: {} as NonNullable<ReturnType<typeof useSessionStore.getState>['active']>,
    });
    const { user } = renderUi(<UpdatePrompt />);
    const update = screen.getByRole('button', { name: 'Actualizar ahora' });
    expect(update).toHaveAttribute('aria-disabled', 'true');
    expect(update).toHaveAccessibleDescription('Se actualizará al terminar tu sesión de enfoque.');
    await user.click(update);
    expect(updateServiceWorker).not.toHaveBeenCalled();
  });

  it('waits while a timer locks the app', () => {
    useTimerLockStore.setState({
      timers: { run: { startedAt: new Date().toISOString(), leave: () => Promise.resolve() } },
    });
    renderUi(<UpdatePrompt />);
    expect(screen.queryByRole('region', { name: 'Hay una versión nueva' })).toBeNull();
    act(() => useTimerLockStore.setState({ timers: {} }));
    expect(screen.getByRole('region', { name: 'Hay una versión nueva' })).toBeInTheDocument();
  });

  it('goes away on Later', async () => {
    const { user } = renderUi(<UpdatePrompt />);
    await user.click(screen.getByRole('button', { name: 'Más tarde' }));
    expect(screen.queryByRole('button', { name: 'Actualizar ahora' })).toBeNull();
  });
});
