import { readFileSync } from 'node:fs';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  MilestoneDialog,
  type MilestoneDialogConsolidatedProps,
  type MilestoneDialogProps,
} from '@/components/organisms/milestone-dialog';

const base = {
  open: true,
  closeLabel: 'Close',
  kicker: 'Milestone · 7 days',
  title: '7 days in a row of Water',
  message: '7 days in a row. Keep going!',
  locale: 'en-US',
  continueLabel: 'Keep going',
  onContinue: () => undefined,
  onClose: () => undefined,
} satisfies MilestoneDialogProps;

const consolidated = {
  ...base,
  continueLabel: undefined,
  onContinue: undefined,
  variant: 'consolidated',
  kicker: 'Consolidated habit',
  title: 'Reading is part of you now',
  noteTitle: 'It moves to the Archive as consolidated.',
  note: 'It leaves Today to make room for new habits.',
  archiveLabel: 'See it in the Archive',
  keepLabel: 'Keep logging it in Today',
  onArchive: () => undefined,
  onKeep: () => undefined,
} satisfies MilestoneDialogProps & MilestoneDialogConsolidatedProps;

function Harness(props: Partial<MilestoneDialogProps> & { onSeen?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <MilestoneDialog
        {...base}
        {...(props as object)}
        open={open}
        onContinue={() => {
          props.onSeen?.();
          setOpen(false);
        }}
        onClose={() => {
          props.onClose?.();
          setOpen(false);
        }}
      />
    </>
  );
}

async function openDialog(props: Partial<MilestoneDialogProps> & { onSeen?: () => void } = {}) {
  const user = userEvent.setup();
  render(<Harness {...props} />);
  const opener = screen.getByRole('button', { name: 'Open' });
  await user.click(opener);
  return {
    user,
    opener,
    dialog: await screen.findByRole('dialog', { name: '7 days in a row of Water' }),
  };
}

describe('MilestoneDialog', () => {
  it('renders nothing while closed and an inline card on the server', () => {
    expect(renderToStaticMarkup(<MilestoneDialog {...base} open={false} />)).toBe('');
    const html = renderToStaticMarkup(<MilestoneDialog {...base} inline />);
    expect(html).toContain('role="dialog"');
    expect(html).toContain('data-variant="build"');
  });

  it('is a modal dialog named by the title and described by the message (WCAG 1.3.1, 2.4.3)', async () => {
    const { dialog } = await openDialog();
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleDescription('7 days in a row. Keep going!');
    expect(dialog).toHaveFocus();
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('7 days in a row of Water');
    expect(screen.getByText('Milestone · 7 days')).toBeInTheDocument();
  });

  it('takes the heading level from headingLevel', () => {
    render(<MilestoneDialog {...base} inline headingLevel="h1" />);
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
  });

  it('hides the art from assistive technology (WCAG 1.3.1)', () => {
    const { container } = render(<MilestoneDialog {...base} inline />);
    expect(container.querySelector('[data-part="art"]')).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('[data-part="disc"]')).toHaveClass('animate-milestone-disc');
  });

  it.each([
    ['build', 'bg-streak'],
    ['quit', 'bg-success'],
  ] as const)('paints the %s disc with %s', (variant, fill) => {
    const { container } = render(<MilestoneDialog {...base} inline variant={variant} />);
    expect(container.querySelector('[data-variant]')).toHaveAttribute('data-variant', variant);
    expect(container.querySelector('[data-part="disc"]')).toHaveClass(fill);
  });

  it('closes with its only action, then gives the focus back to the opener (WCAG 2.4.3)', async () => {
    const onSeen = vi.fn();
    const { user, opener } = await openDialog({ onSeen });
    await user.click(screen.getByRole('button', { name: 'Keep going' }));
    expect(onSeen).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(opener).toHaveFocus();
  });

  it('closes with the X and with Escape (WCAG 2.1.2)', async () => {
    const onClose = vi.fn();
    const { user } = await openDialog({ onClose });
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Open' }));
    await user.click(await screen.findByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('keeps the focus inside, from the X to the action (WCAG 2.1.2, 2.4.3)', async () => {
    const { user } = await openDialog();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Keep going' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
  });

  it('shows the coins and the next milestone in the locale', () => {
    render(
      <MilestoneDialog
        {...base}
        inline
        locale="de-DE"
        coins={{ amount: 1000, label: '1000 coins earned' }}
        next="Next milestone: 14 days"
      />,
    );
    const coins = screen.getByRole('img', { name: '1000 coins earned' });
    expect(coins).toHaveTextContent('+1.000');
    expect(screen.getByText('Next milestone: 14 days')).toBeInTheDocument();
  });

  it('leaves the pills out without coins and next', () => {
    const { container } = render(<MilestoneDialog {...base} inline />);
    expect(container.querySelector('[data-part="pills"]')).toBeNull();
  });

  it('shows the queue line only when more than one milestone waits', () => {
    const label = (position: string, total: string) => `${position} of ${total}`;
    const { rerender } = render(
      <MilestoneDialog {...base} inline queue={{ position: 1, total: 1, label }} />,
    );
    expect(screen.queryByText('1 of 1')).toBeNull();
    rerender(<MilestoneDialog {...base} inline queue={{ position: 2, total: 3, label }} />);
    expect(screen.getByText('2 of 3')).toBeInTheDocument();
  });

  it('shows the Archive note and two actions when consolidated', async () => {
    const onArchive = vi.fn();
    const onKeep = vi.fn();
    const user = userEvent.setup();
    const { container } = render(
      <MilestoneDialog {...consolidated} inline onArchive={onArchive} onKeep={onKeep} />,
    );
    expect(container.querySelector('[data-part="disc"]')).toHaveClass('bg-achievement');
    expect(screen.getByText('It moves to the Archive as consolidated.').tagName).toBe('STRONG');
    expect(screen.getByText(/It leaves Today/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Keep going' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'See it in the Archive' }));
    expect(onArchive).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Keep logging it in Today' }));
    expect(onKeep).toHaveBeenCalledTimes(1);
  });

  it('has actions and an X at least 44 px high (WCAG 2.5.8)', () => {
    render(<MilestoneDialog {...base} inline />);
    expect(screen.getByRole('button', { name: 'Keep going' })).toHaveClass('h-control-md');
    expect(screen.getByRole('button', { name: 'Close' })).toHaveClass('size-tap');
  });

  it('says the kind of milestone in the kicker and the title, not by the disc colour alone (WCAG 1.4.1)', () => {
    const { container } = render(
      <MilestoneDialog
        {...base}
        inline
        variant="quit"
        kicker="Milestone · 30 days"
        title="30 days without Smoking"
      />,
    );
    expect(screen.getByText('Milestone · 30 days')).toBeVisible();
    expect(screen.getByRole('heading', { name: '30 days without Smoking' })).toBeVisible();
    expect(container.querySelector('[data-part="art"]')).toHaveAttribute('aria-hidden', 'true');
  });

  it('only fades the disc, the sparks and the card under reduced motion (WCAG 2.3.3)', () => {
    const { container } = render(<MilestoneDialog {...base} inline />);
    expect(container.querySelector('[data-part="disc"]')).toHaveClass('animate-milestone-disc');
    expect(container.querySelectorAll('[data-part="art"] .animate-fade-in')).toHaveLength(3);
    const theme = readFileSync('src/styles/theme.css', 'utf8');
    const reduced = theme.split('@media (prefers-reduced-motion: reduce)')[1] ?? '';
    expect(reduced).toMatch(
      /\.animate-milestone-disc,[\s\S]*?\{\s*animation: fade-in var\(--mk-motion-reduced-fade\) linear;/,
    );
    expect(reduced).toMatch(/\.animate-dialog-in,/);
  });
});
