import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '@/components/atoms/button/button';
import {
  StepDialog,
  StepDialogFields,
  type StepDialogProps,
} from '@/components/organisms/step-dialog';

const at = (step: number, name: string) => ({
  name: 'Goal steps',
  label: `Step ${String(step)} of 3: ${name}`,
  step,
  total: 3,
});

const base: StepDialogProps = {
  open: true,
  title: 'New goal',
  closeLabel: 'Close',
  progress: at(2, 'Goal'),
  back: { label: 'Back', onBack: () => undefined },
  onClose: () => undefined,
  onSubmit: (event) => event.preventDefault(),
  children: <input aria-label="Title" />,
  actions: (
    <Button type="submit" icon={ArrowRight}>
      Next
    </Button>
  ),
};

function Harness(props: Partial<StepDialogProps>) {
  const [open, setOpen] = useState(false);
  const [progress, setProgress] = useState(at(1, 'Period'));
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <StepDialog
        {...base}
        {...props}
        open={open}
        progress={progress}
        onSubmit={(event) => {
          event.preventDefault();
          setProgress(at(2, 'Goal'));
        }}
        onClose={() => {
          props.onClose?.();
          setOpen(false);
        }}
      />
    </>
  );
}

async function openDialog(props: Partial<StepDialogProps> = {}) {
  const user = userEvent.setup();
  render(<Harness {...props} />);
  await user.click(screen.getByRole('button', { name: 'Open' }));
  return { user, dialog: await screen.findByRole('dialog', { name: 'New goal' }) };
}

describe('StepDialog', () => {
  it('renders nothing while closed and an inline card on the server', () => {
    expect(renderToStaticMarkup(<StepDialog {...base} open={false} />)).toBe('');
    expect(renderToStaticMarkup(<StepDialog {...base} inline />)).toContain('role="dialog"');
  });

  it('is a named modal dialog with the step in words and no tabs (WCAG 1.3.1, 4.1.2)', async () => {
    const { dialog } = await openDialog();
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByRole('heading', { level: 2, name: 'New goal' })).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.getByRole('progressbar', { name: 'Goal steps' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Step 1 of 3: Period' })).toContainElement(
      screen.getByRole('textbox', { name: 'Title' }),
    );
  });

  it('starts the focus on the card and gives it back to the control that opened it (WCAG 2.1.2, 2.4.3)', async () => {
    const onClose = vi.fn();
    const { dialog, user } = await openDialog({ onClose });
    expect(dialog).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus();
  });

  it('moves the focus to the new step on submit (WCAG 2.4.3)', async () => {
    const { user } = await openDialog();
    await user.type(screen.getByRole('textbox', { name: 'Title' }), 'Run{Enter}');
    expect(screen.getByRole('group', { name: 'Step 2 of 3: Goal' })).toHaveFocus();
  });

  it('reads the step in words in its progress bar', () => {
    render(<StepDialog {...base} inline />);
    const bar = screen.getByRole('progressbar', { name: 'Goal steps' });
    expect(bar).toHaveAttribute('aria-valuetext', 'Step 2 of 3: Goal');
    expect(bar).toHaveAttribute('aria-valuenow', '2');
  });

  it('keeps no room for a back button beside the steps, since Back is in the footer', () => {
    render(<StepDialog {...base} inline />);
    const row = document.querySelector('[data-part="progress"]')?.firstElementChild;
    expect(row).toHaveClass('min-h-0');
    expect(row).not.toHaveClass('min-h-tap');
  });

  it('closes with the X and stays open on a click on the scrim', async () => {
    const onClose = vi.fn();
    const { user } = await openDialog({ onClose });
    await user.click(document.querySelector('[data-part="scrim"]') as Element);
    expect(onClose).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('goes back with its button, and has none on the first step', async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    const { rerender } = render(<StepDialog {...base} inline back={{ label: 'Back', onBack }} />);
    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(onBack).toHaveBeenCalledOnce();
    rerender(<StepDialog {...base} inline back={undefined} />);
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
  });

  it('has one size from 768 px, lower only in a low window, and follows its step on a phone', async () => {
    const { dialog } = await openDialog();
    expect(dialog).toHaveClass(
      'md:max-w-(--mk-size-dialog-lg)',
      'md:h-[min(var(--mk-size-step-dialog-height),calc(100dvh-2*var(--mk-space-12)))]',
      'inset-x-0',
      'max-h-[calc(100dvh-var(--mk-space-2))]',
    );
    // No height without the breakpoint: the sheet is as tall as its step.
    expect(dialog.className).not.toMatch(/(^|\s)h-/);
  });

  it('keeps the same size on every step', async () => {
    const { dialog, user } = await openDialog();
    const size = dialog.className;
    await user.type(screen.getByRole('textbox', { name: 'Title' }), 'Run{Enter}');
    expect(screen.getByRole('group', { name: 'Step 2 of 3: Goal' })).toBeInTheDocument();
    expect(screen.getByRole('dialog').className).toBe(size);
  });

  it('draws the preview at the same size, and the one of a phone as tall as its step', () => {
    const { rerender } = render(<StepDialog {...base} inline />);
    expect(screen.getByRole('dialog')).toHaveClass(
      'h-(--mk-size-step-dialog-height)',
      'max-w-(--mk-size-dialog-lg)',
    );
    rerender(<StepDialog {...base} inline="sheet" />);
    expect(screen.getByRole('dialog')).not.toHaveClass('h-(--mk-size-step-dialog-height)');
  });

  it('gives the free room to the fields, so the footer stays at the bottom', async () => {
    const { dialog } = await openDialog();
    const body = dialog.querySelector('[data-part="body"]');
    for (let box = body; box && box !== dialog; box = box.parentElement)
      expect(box).toHaveClass('min-h-0', 'flex-auto');
    expect(dialog.querySelector('[data-part="footer"]')).toHaveClass('shrink-0');
  });

  it('blocks closing and the fields while it saves', async () => {
    const onClose = vi.fn();
    const { user } = await openDialog({ onClose, busy: true, closeDisabledReason: 'Saving' });
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).not.toHaveBeenCalled();
    expect(document.querySelector('[data-part="body"]')).toHaveAttribute('inert');
  });

  it('keeps a border under forced colors and 44 px targets (WCAG 1.4.11, 2.5.8)', async () => {
    const { dialog } = await openDialog();
    expect(dialog.firstElementChild).toHaveClass(
      'forced-colors:border',
      'forced-colors:border-[CanvasText]',
    );
    expect(screen.getByRole('button', { name: 'Close' })).toHaveClass('size-tap');
    expect(screen.getByRole('button', { name: 'Next' })).toHaveClass('h-control-md');
  });

  it('scrolls its content only as the fallback for enlarged text (WCAG 1.4.4)', () => {
    render(<StepDialog {...base} inline />);
    const body = document.querySelector('[data-part="body"]');
    expect(body).toHaveClass('overflow-y-auto');
    expect(body).not.toContainElement(screen.getByRole('button', { name: 'Next' }));
  });
});

describe('StepDialogFields', () => {
  it.each([
    [2, false, '@regular:grid-cols-2'],
    [3, false, '@regular:grid-cols-3'],
    [2, true, 'grid-cols-2'],
    [3, true, 'grid-cols-3'],
  ] as const)('lays %s columns, kept on a phone: %s', (columns, keepColumns, name) => {
    const { container } = render(
      <StepDialogFields columns={columns} keepColumns={keepColumns}>
        <input aria-label="Minimum" />
      </StepDialogFields>,
    );
    expect(container.firstElementChild).toHaveClass(name);
  });

  it('keeps a field alone in its column, half the row', () => {
    const { container } = render(
      <StepDialogFields>
        <input aria-label="Deadline" />
      </StepDialogFields>,
    );
    expect(container.firstElementChild).toHaveClass('grid', '@regular:grid-cols-2');
    expect(screen.getByRole('textbox').className).not.toContain('col-span');
  });

  it('is a list when its children are list items (WCAG 1.3.1)', () => {
    render(
      <StepDialogFields as="ul">
        <li>Minimum</li>
      </StepDialogFields>,
    );
    expect(screen.getByRole('list')).toContainElement(screen.getByRole('listitem'));
  });

  it('rises from the bottom edge on a phone and is centred from 768 px', async () => {
    const { dialog } = await openDialog();
    expect(dialog).toHaveClass('inset-x-0', 'bottom-0', 'animate-sheet-in', 'md:top-1/2');
    expect(dialog.firstElementChild).toHaveClass('rounded-t-sheet', 'md:rounded-sheet');
  });

  it('closes with a swipe down on the handle, which the X replaces (WCAG 2.5.1, 2.5.7)', async () => {
    const onClose = vi.fn();
    const { dialog } = await openDialog({ onClose });
    const handle = dialog.querySelector('[data-part="handle"]') as Element;
    const swipe = (distance: number) => {
      fireEvent.pointerDown(handle, { clientY: 100, pointerId: 1 });
      fireEvent.pointerUp(handle, { clientY: 100 + distance, pointerId: 1 });
    };
    swipe(30);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
    swipe(100);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('ignores the swipe while it saves', async () => {
    const onClose = vi.fn();
    const { dialog } = await openDialog({ onClose, closeDisabledReason: 'Saving' });
    const handle = dialog.querySelector('[data-part="handle"]') as Element;
    const swipe = (distance: number) => {
      fireEvent.pointerDown(handle, { clientY: 100, pointerId: 1 });
      fireEvent.pointerUp(handle, { clientY: 100 + distance, pointerId: 1 });
    };
    swipe(100);
    expect(onClose).not.toHaveBeenCalled();
  });
});
