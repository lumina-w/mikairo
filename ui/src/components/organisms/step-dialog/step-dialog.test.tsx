import { render, screen } from '@testing-library/react';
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
  type StepDialogStep,
} from '@/components/organisms/step-dialog';

const lock = 'Complete the previous steps first';
const steps: StepDialogStep[] = [
  { value: 'period', label: 'Period', doneLabel: 'done' },
  { value: 'goal', label: 'Goal' },
  { value: 'metrics', label: 'Metrics', disabled: true, disabledReason: lock },
];

const base: StepDialogProps = {
  open: true,
  title: 'New goal',
  closeLabel: 'Close',
  steps,
  step: 'goal',
  progress: { name: 'Goal steps', label: 'Step 2 of 3: Goal' },
  back: { label: 'Back', onBack: () => undefined },
  onClose: () => undefined,
  onStepChange: () => undefined,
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
  const [step, setStep] = useState('period');
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <StepDialog
        {...base}
        {...props}
        open={open}
        step={step}
        onStepChange={setStep}
        onSubmit={(event) => {
          event.preventDefault();
          setStep('goal');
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

  it('is a named modal dialog with a tab per step and the panel of the current one (WCAG 1.3.1, 4.1.2)', async () => {
    const { dialog } = await openDialog();
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByRole('heading', { level: 2, name: 'New goal' })).toBeInTheDocument();
    expect(screen.getByRole('tablist', { name: 'Goal steps' })).toBeInTheDocument();
    expect(screen.getAllByRole('tab')).toHaveLength(3);
    expect(screen.getByRole('tab', { name: 'Period, done' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('tabpanel', { name: 'Period, done' })).toContainElement(
      screen.getByRole('textbox', { name: 'Title' }),
    );
  });

  it('keeps a locked step closed and says why (WCAG 4.1.2)', async () => {
    const { user } = await openDialog();
    const metrics = screen.getByRole('tab', { name: 'Metrics' });
    expect(metrics).toHaveAttribute('aria-disabled', 'true');
    await user.click(metrics);
    expect(metrics).toHaveAttribute('aria-selected', 'false');
    expect(metrics).toHaveAccessibleDescription(lock);
  });

  it('starts the focus on the card and gives it back to the control that opened it (WCAG 2.1.2, 2.4.3)', async () => {
    const onClose = vi.fn();
    const { dialog, user } = await openDialog({ onClose });
    expect(dialog).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus();
  });

  it('moves the focus to the new step on submit and leaves it on a picked tab (WCAG 2.4.3)', async () => {
    const { user } = await openDialog();
    await user.type(screen.getByRole('textbox', { name: 'Title' }), 'Run{Enter}');
    expect(screen.getByRole('tabpanel', { name: 'Goal' })).toHaveFocus();
    await user.click(screen.getByRole('tab', { name: 'Period, done' }));
    expect(screen.getByRole('tab', { name: 'Period, done' })).toHaveFocus();
  });

  it('reads the step in words in its progress bar', () => {
    render(<StepDialog {...base} inline />);
    const bar = screen.getByRole('progressbar', { name: 'Goal steps' });
    expect(bar).toHaveAttribute('aria-valuetext', 'Step 2 of 3: Goal');
    expect(bar).toHaveAttribute('aria-valuenow', '2');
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

  it('blocks closing, the tabs and the fields while it saves', async () => {
    const onClose = vi.fn();
    const { user } = await openDialog({ onClose, busy: true, closeDisabledReason: 'Saving' });
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).not.toHaveBeenCalled();
    expect(document.querySelector('[data-part="body"]')).toHaveAttribute('inert');
    expect(document.querySelector('[role="tablist"]')).toHaveAttribute('inert');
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
    [2, false, '@wide:grid-cols-2'],
    [3, false, '@wide:grid-cols-3'],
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
});
