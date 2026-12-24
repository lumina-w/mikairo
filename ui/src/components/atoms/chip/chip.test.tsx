import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Briefcase, HeartPulse } from 'lucide-react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Chip, type ChipSize } from '@/components/atoms/chip';

describe('Chip', () => {
  it('renders on the server as a toggle button, not pressed by default', () => {
    const html = renderToStaticMarkup(<Chip>Work</Chip>);
    expect(html).toContain('<button');
    expect(html).toContain('type="button"');
    expect(html).toContain('aria-pressed="false"');
  });

  it('toggles with the pointer, Space and Enter while uncontrolled (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const onSelectedChange = vi.fn();
    render(<Chip onSelectedChange={onSelectedChange}>Work</Chip>);
    const chip = screen.getByRole('button', { name: 'Work' });
    expect(chip).toHaveAttribute('aria-pressed', 'false');
    await user.click(chip);
    expect(chip).toHaveAttribute('aria-pressed', 'true');
    expect(onSelectedChange).toHaveBeenLastCalledWith(true);
    await user.keyboard(' ');
    expect(chip).toHaveAttribute('aria-pressed', 'false');
    await user.keyboard('{Enter}');
    expect(chip).toHaveAttribute('aria-pressed', 'true');
    expect(onSelectedChange).toHaveBeenCalledTimes(3);
  });

  it('is reached with Tab and draws the shared focus outline (WCAG 2.4.7)', async () => {
    const user = userEvent.setup();
    render(<Chip>Work</Chip>);
    await user.tab();
    const chip = screen.getByRole('button', { name: 'Work' });
    expect(chip).toHaveFocus();
    for (const name of [
      'focus-visible:outline-action',
      'focus-visible:outline-(length:--mk-border-width-focus)',
      'focus-visible:outline-offset-(--mk-offset-focus)',
    ])
      expect(chip.className).toContain(name);
  });

  it('follows a controlled value and only reports the change', async () => {
    const user = userEvent.setup();
    const onSelectedChange = vi.fn();
    render(
      <Chip selected onSelectedChange={onSelectedChange}>
        Work
      </Chip>,
    );
    const chip = screen.getByRole('button', { name: 'Work' });
    await user.click(chip);
    expect(onSelectedChange).toHaveBeenCalledWith(false);
    expect(chip).toHaveAttribute('aria-pressed', 'true');
  });

  it('paints the selected chip with the action-subtle fill and a clear border', () => {
    render(
      <>
        <Chip defaultSelected>Selected</Chip>
        <Chip>Rest</Chip>
      </>,
    );
    const selected = screen.getByRole('button', { name: 'Selected' });
    for (const name of ['bg-action-subtle', 'text-action-text', 'border-transparent'])
      expect(selected.className).toContain(name);
    const rest = screen.getByRole('button', { name: 'Rest' });
    for (const name of ['border-border', 'bg-surface', 'text-fg', 'hover:bg-surface-sunken'])
      expect(rest.className).toContain(name);
  });

  it('draws the emphasis action border on a selected outlined chip only', () => {
    render(
      <>
        <Chip outlined selected>
          Health
        </Chip>
        <Chip outlined>Learning</Chip>
      </>,
    );
    const selected = screen.getByRole('button', { name: 'Health' });
    expect(selected.className).toContain('border-(length:--mk-border-width-emphasis)');
    expect(selected.className).toContain('border-action');
    const rest = screen.getByRole('button', { name: 'Learning' });
    expect(rest.className).not.toContain('border-action');
    expect(rest.className).toContain('border-border');
  });

  it('shows a decorative leading icon, replaced by a check mark once selected (WCAG 1.1.1)', async () => {
    const user = userEvent.setup();
    render(<Chip icon={Briefcase}>Work</Chip>);
    const chip = screen.getByRole('button', { name: 'Work' });
    const before = chip.querySelector('svg');
    expect(before).toHaveAttribute('aria-hidden', 'true');
    expect(before?.getAttribute('class')).toContain('lucide-briefcase');
    await user.click(chip);
    const after = chip.querySelector('svg');
    expect(after?.getAttribute('class')).toContain('lucide-check');
    expect(after).toHaveAttribute('aria-hidden', 'true');
    expect(chip).toHaveTextContent(/^Work$/);
  });

  it('always shows the check mark once selected, so the selection never rests on colour alone (WCAG 1.4.1)', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Chip selected>Plain</Chip>
        <Chip outlined selected>
          Outlined
        </Chip>
        <Chip size="md" defaultSelected>
          Setup
        </Chip>
        <Chip>Off</Chip>
      </>,
    );
    for (const name of ['Plain', 'Outlined', 'Setup']) {
      const check = screen.getByRole('button', { name }).querySelector('svg');
      expect(check?.getAttribute('class')).toContain('lucide-check');
      expect(check).toHaveAttribute('aria-hidden', 'true');
    }
    const off = screen.getByRole('button', { name: 'Off' });
    expect(off.querySelector('svg')).toBeNull();
    await user.click(off);
    expect(off.querySelector('svg')?.getAttribute('class')).toContain('lucide-check');
    await user.click(off);
    expect(off.querySelector('svg')).toBeNull();
  });

  it.each<[ChipSize, string[]]>([
    ['sm', ['h-control-sm', 'text-caption', 'before:h-tap']],
    ['md', ['h-control-md', 'text-sm', 'font-(weight:--mk-font-weight-semibold)']],
  ])('has the %s size', (size, classes) => {
    render(<Chip size={size}>25/5</Chip>);
    const chip = screen.getByRole('button', { name: '25/5' });
    for (const name of classes) expect(chip.className).toContain(name);
  });

  it('keeps a 44 px hit area on the small chip and is 44 px tall at md (WCAG 2.5.8)', () => {
    render(
      <>
        <Chip>Filter</Chip>
        <Chip size="md">Custom</Chip>
      </>,
    );
    expect(screen.getByRole('button', { name: 'Filter' }).className).toContain('before:h-tap');
    const md = screen.getByRole('button', { name: 'Custom' }).className;
    expect(md).toContain('h-control-md');
    expect(md).not.toContain('before:h-tap');
  });

  it('stays focusable but inert when disabled, and gives its reason (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    const onSelectedChange = vi.fn();
    const onClick = vi.fn();
    render(
      <Chip
        disabled
        disabledReason="Pick a category first"
        onSelectedChange={onSelectedChange}
        onClick={onClick}
      >
        Work
      </Chip>,
    );
    const chip = screen.getByRole('button', { name: 'Work' });
    expect(chip).toHaveAttribute('aria-disabled', 'true');
    expect(chip).not.toBeDisabled();
    expect(chip).toHaveAccessibleDescription('Pick a category first');
    expect(chip.className).toContain('opacity-(--mk-opacity-disabled)');
    expect(chip.className).not.toContain('hover:bg-surface-sunken');
    await user.tab();
    expect(chip).toHaveFocus();
    expect(
      await screen.findByText('Pick a category first', { selector: '[data-side]' }),
    ).toBeVisible();
    await user.click(chip);
    await user.keyboard(' ');
    expect(chip).toHaveAttribute('aria-pressed', 'false');
    expect(onSelectedChange).not.toHaveBeenCalled();
    expect(onClick).not.toHaveBeenCalled();
  });

  it('lets an onClick that prevents the default keep the state', async () => {
    const user = userEvent.setup();
    const onSelectedChange = vi.fn();
    render(
      <Chip onClick={(event) => event.preventDefault()} onSelectedChange={onSelectedChange}>
        Work
      </Chip>,
    );
    const chip = screen.getByRole('button', { name: 'Work' });
    await user.click(chip);
    expect(chip).toHaveAttribute('aria-pressed', 'false');
    expect(onSelectedChange).not.toHaveBeenCalled();
  });

  it('renders a static chip as plain text that is never pressed or focused', async () => {
    const user = userEvent.setup();
    render(
      <Chip kind="static" icon={HeartPulse}>
        Health
      </Chip>,
    );
    expect(screen.queryByRole('button')).toBeNull();
    const chip = screen.getByText('Health');
    expect(chip.tagName).toBe('SPAN');
    expect(chip).not.toHaveAttribute('aria-pressed');
    expect(chip).not.toHaveAttribute('tabindex');
    expect(chip.className).not.toContain('hover:');
    expect(chip.className).not.toContain('before:h-tap');
    expect(chip.className).toContain('border-border');
    expect(chip.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    await user.tab();
    expect(document.body).toHaveFocus();
  });

  it('closes the reason with Escape and keeps the focus on the chip (WCAG 1.4.13)', async () => {
    const user = userEvent.setup();
    render(
      <Chip disabled disabledReason="Pick a category first">
        Work
      </Chip>,
    );
    await user.tab();
    expect(
      await screen.findByText('Pick a category first', { selector: '[data-side]' }),
    ).toBeVisible();
    await user.keyboard('{Escape}');
    expect(screen.queryByText('Pick a category first', { selector: '[data-side]' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Work' })).toHaveFocus();
  });
});
