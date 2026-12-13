import { act, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '@/test/axe';
import { renderUi } from '@/test/render';
import { BottomNav } from '@/shared/ui/organisms/bottom-nav';
import { Dialog } from '@/shared/ui/organisms/dialog';
import { HeaderBar } from '@/shared/ui/organisms/header-bar';
import { SideNav } from '@/shared/ui/organisms/side-nav';
import { ToastRegion } from '@/shared/ui/organisms/toast-region';
import { toast, useToastStore } from '@/shared/ui/organisms/toast-store';
import { UpdateBanner } from '@/shared/ui/organisms/update-banner';

// jsdom lacks the modal dialog API.
HTMLDialogElement.prototype.showModal ??= function showModal(this: HTMLDialogElement) {
  this.setAttribute('open', '');
};
HTMLDialogElement.prototype.close ??= function close(this: HTMLDialogElement) {
  this.removeAttribute('open');
};

describe('HeaderBar', () => {
  it('shows the week, the sync state and the coins with accessible names', async () => {
    const onSync = vi.fn();
    const { container, user } = renderUi(
      <HeaderBar
        locale="es"
        theme="system"
        preferencesPending={false}
        onLocaleChange={() => undefined}
        onThemeChange={() => undefined}
        weekTitle="Semana 46"
        weekRange="9 al 15 nov"
        coins={145}
        sync={{ state: 'pending', online: false, pendingCount: 2 }}
        onSyncClick={onSync}
      />,
    );
    expect(screen.getByText('Semana 46')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '145 monedas' })).toHaveAttribute('href', '/shop');
    await user.click(screen.getByRole('button', { name: 'Sin conexión, 2 pendientes' }));
    expect(onSync).toHaveBeenCalled();
    await expectNoAxeViolations(container);
  });
});

describe('navigation', () => {
  it('marks the current page and opens More with the secondary destinations', async () => {
    const { user, container } = renderUi(<BottomNav />, { route: '/today' });
    expect(screen.getByRole('link', { name: 'Hoy' })).toHaveAttribute('aria-current', 'page');
    await user.click(screen.getByRole('button', { name: 'Más' }));
    expect(screen.getByRole('dialog', { name: 'Más' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Tienda' })).toHaveAttribute('href', '/shop');
    await expectNoAxeViolations(container);
  });

  it('lists primary and secondary sidebar items', async () => {
    const { container } = renderUi(
      <SideNav profile={{ displayName: 'Ana', email: 'ana@example.com' }} />,
      { route: '/week' },
    );
    expect(screen.getByRole('link', { name: 'Semana' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getAllByRole('list')).toHaveLength(2);
    expect(screen.getByRole('link', { name: /Ana/ })).toHaveAttribute('href', '/settings');
    await expectNoAxeViolations(container);
  });
});

describe('Dialog', () => {
  it('focuses the heading, closes with the close button and labels itself', async () => {
    const onClose = vi.fn();
    const { user } = renderUi(
      <Dialog open onClose={onClose} title="Título" description="Detalle">
        <p>Contenido</p>
      </Dialog>,
    );
    const dialog = screen.getByRole('dialog', { name: 'Título' });
    expect(dialog).toHaveAccessibleDescription('Detalle');
    expect(screen.getByRole('heading', { name: 'Título' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('uses alertdialog without a close button for confirmations', () => {
    renderUi(
      <Dialog
        kind="alert"
        open
        onClose={vi.fn()}
        title="¿Seguro?"
        footer={<button type="button">Sí</button>}
      />,
    );
    expect(screen.getByRole('alertdialog', { name: '¿Seguro?' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cerrar' })).not.toBeInTheDocument();
  });
});

describe('ToastRegion', () => {
  it('announces one toast at a time and runs its action', async () => {
    const undo = vi.fn();
    const { user } = renderUi(<ToastRegion />);
    act(() => toast.success('Primero'));
    act(() =>
      toast.show({
        message: 'Agua registrado',
        tone: 'success',
        coins: 5,
        action: { label: 'Deshacer', onAction: undo },
      }),
    );
    expect(screen.getByRole('status')).toHaveTextContent('Agua registrado');
    expect(screen.queryByText('Primero')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Deshacer' }));
    expect(undo).toHaveBeenCalled();
    expect(useToastStore.getState().current).toBeNull();
    act(() => toast.error('Falló'));
    expect(screen.getByRole('alert')).toHaveTextContent('Falló');
  });
});

describe('UpdateBanner', () => {
  it('offers the update and waits while a session runs', async () => {
    const onUpdate = vi.fn();
    const { user, rerender, container } = renderUi(
      <UpdateBanner onUpdate={onUpdate} onDismiss={vi.fn()} />,
    );
    await user.click(screen.getByRole('button', { name: 'Actualizar ahora' }));
    expect(onUpdate).toHaveBeenCalledTimes(1);
    rerender(<UpdateBanner waitingForSession onUpdate={onUpdate} onDismiss={vi.fn()} />);
    expect(
      screen.getByText('Se actualizará al terminar tu sesión de enfoque.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Actualizar ahora' }));
    expect(onUpdate).toHaveBeenCalledTimes(1);
    await expectNoAxeViolations(container);
  });
});
