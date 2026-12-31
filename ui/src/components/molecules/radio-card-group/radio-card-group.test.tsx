import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { RadioCardGroup, type RadioCardOption } from '@/components/molecules/radio-card-group';

const options: RadioCardOption[] = [
  { value: 'build', label: 'Build habits', description: 'Start routines that move you forward' },
  { value: 'quit', label: 'Quit habits', description: 'Leave behind what holds you back' },
  { value: 'both', label: 'Both' },
];

describe('RadioCardGroup', () => {
  it('renders on the server as a fieldset named by its legend', () => {
    const html = renderToStaticMarkup(
      <RadioCardGroup legend="What do you want to do?" options={options} />,
    );
    expect(html).toContain('<fieldset');
    expect(html).toContain('<legend');
    expect(html).toContain('role="radiogroup"');
  });

  it('names each radio by its title and describes it by its description (WCAG 1.3.1)', () => {
    render(<RadioCardGroup legend="What do you want to do?" options={options} />);
    expect(screen.getByRole('radiogroup', { name: 'What do you want to do?' })).toBeInTheDocument();
    const build = screen.getByRole('radio', { name: 'Build habits' });
    expect(build).toHaveAccessibleDescription('Start routines that move you forward');
    expect(screen.getByRole('radio', { name: 'Both' })).not.toHaveAttribute('aria-describedby');
  });

  it('checks a card from its title, stretched over the card, and marks it selected (WCAG 2.5.8)', async () => {
    const onValueChange = vi.fn();
    render(
      <RadioCardGroup
        legend="What do you want to do?"
        options={options}
        onValueChange={onValueChange}
      />,
    );
    // jsdom does no hit testing: the title is clicked, and its overlay covering the card is checked.
    await userEvent.click(screen.getByText('Quit habits'));
    expect(screen.getByText('Quit habits').closest('label')?.className).toContain('after:inset-0');
    const quit = screen.getByRole('radio', { name: 'Quit habits' });
    expect(quit).toBeChecked();
    expect(onValueChange).toHaveBeenCalledWith('quit');
    expect(quit.closest('[data-tone]')).toHaveAttribute('data-tone', 'selected');
    expect(
      screen.getByRole('radio', { name: 'Build habits' }).closest('[data-tone]'),
    ).toHaveAttribute('data-tone', 'default');
  });

  it('moves the choice with the arrow keys behind one tab stop (WCAG 2.1.1)', async () => {
    render(
      <>
        <RadioCardGroup legend="What do you want to do?" options={options} defaultValue="build" />
        <button type="button">Continue</button>
      </>,
    );
    await userEvent.tab();
    expect(screen.getByRole('radio', { name: 'Build habits' })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown>}');
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Quit habits' })).toHaveFocus());
    await userEvent.keyboard('{/ArrowDown}');
    expect(screen.getByRole('radio', { name: 'Quit habits' })).toBeChecked();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Continue' })).toHaveFocus();
  });

  it('reads the hint then the error with the group and marks it invalid (WCAG 3.3.1)', () => {
    render(
      <RadioCardGroup
        legend="What do you want to do?"
        options={options}
        required
        hint="You can change it later"
        error="Choose what you want to do to continue"
      />,
    );
    const group = screen.getByRole('radiogroup', { name: 'What do you want to do?' });
    expect(group).toHaveAttribute('aria-invalid', 'true');
    expect(group).toHaveAttribute('aria-required', 'true');
    expect(group).toHaveAccessibleDescription(
      'You can change it later Choose what you want to do to continue',
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Choose what you want to do to continue');
    for (const radio of screen.getAllByRole('radio'))
      expect(radio).toHaveAttribute('aria-invalid', 'true');
  });

  it('marks the legend of a required and of an optional group (WCAG 3.3.2)', () => {
    const { container, rerender } = render(
      <RadioCardGroup legend="Horizon" options={options} required />,
    );
    expect(screen.getByRole('radiogroup', { name: 'Horizon' })).toBeInTheDocument();
    expect(container.querySelector('legend [data-required]')).not.toBeNull();
    rerender(<RadioCardGroup legend="Horizon" options={options} optionalLabel="(optional)" />);
    expect(screen.getByRole('radiogroup', { name: 'Horizon (optional)' })).toBeInTheDocument();
  });

  it('keeps a disabled card focusable, unchosen and says why only in its tooltip (WCAG 4.1.2)', async () => {
    render(
      <RadioCardGroup
        legend="What do you want to do?"
        defaultValue="build"
        options={[
          options[0] as RadioCardOption,
          { value: 'both', label: 'Both', disabled: true, disabledReason: 'Not available yet' },
        ]}
      />,
    );
    const both = screen.getByRole('radio', { name: 'Both' });
    expect(both).toHaveAttribute('aria-disabled', 'true');
    expect(both).toHaveAccessibleDescription('Not available yet');
    expect(screen.queryByText('Not available yet', { selector: 'p' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByText('Both'));
    expect(both).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Build habits' })).toBeChecked();
  });

  it('disables every card with the group reason', () => {
    render(
      <RadioCardGroup
        legend="What do you want to do?"
        options={options}
        disabled
        disabledReason="Fixed once your plan is ready"
      />,
    );
    for (const radio of screen.getAllByRole('radio'))
      expect(radio).toHaveAttribute('aria-disabled', 'true');
  });

  it('keeps the legend for assistive technology when it is hidden', () => {
    render(<RadioCardGroup legend="What do you want to do?" options={options} legendHidden />);
    expect(screen.getByRole('radiogroup', { name: 'What do you want to do?' })).toBeInTheDocument();
    expect(screen.getByText('What do you want to do?')).toHaveClass('sr-only');
  });

  it('lays the cards in two columns from md and rings the card on keyboard focus (WCAG 2.4.7)', () => {
    render(<RadioCardGroup legend="What do you want to do?" options={options} columns={2} />);
    expect(screen.getByRole('radiogroup').className).toContain('@regular:grid-cols-2');
    const card = screen.getByRole('radio', { name: 'Both' }).closest('[data-tone]');
    expect(card?.className).toContain('has-[:focus-visible]:outline-action');
  });

  it('lays three short answers in one row', () => {
    render(<RadioCardGroup legend="What do you want to do?" options={options} columns={3} />);
    expect(screen.getByRole('radiogroup').className).toContain('@regular:grid-cols-3');
  });

  it('shows the radio dot on the chosen card, so the choice is not told by colour alone (WCAG 1.4.1)', () => {
    render(
      <RadioCardGroup legend="What do you want to do?" options={options} defaultValue="quit" />,
    );
    const quit = screen.getByRole('radio', { name: 'Quit habits' });
    expect(quit).toBeChecked();
    expect(quit.querySelector('[data-part="dot"]')).not.toBeNull();
    const build = screen.getByRole('radio', { name: 'Build habits' });
    expect(build.querySelector('[data-part="dot"]')).toBeNull();
  });
});
