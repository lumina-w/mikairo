import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '@/test/axe';
import { renderUi } from '@/test/render';
import { Dialog } from '@/shared/ui/organisms/dialog';
import { UpdateBanner } from '@/shared/ui/organisms/update-banner';

// jsdom lacks the modal dialog API.
HTMLDialogElement.prototype.showModal ??= function showModal(this: HTMLDialogElement) {
  this.setAttribute('open', '');
};
HTMLDialogElement.prototype.close ??= function close(this: HTMLDialogElement) {
  this.removeAttribute('open');
};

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
