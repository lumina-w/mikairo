import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { MetricRow, type MetricRowProps } from '@/components/molecules/metric-row';

const labels = { start: 'Start', minimum: 'Minimum', target: 'Target' };

const weight: MetricRowProps = {
  title: 'Weight',
  locale: 'en-US',
  unit: 'kg',
  labels,
  start: 80,
  minimum: 75,
  target: 70,
  value: 76,
  progress: 40,
  progressText: '76 kg, 40% of the way to 70 kg',
};

describe('MetricRow', () => {
  it('renders on the server with its title, value and facts', () => {
    const html = renderToStaticMarkup(<MetricRow {...weight} />);
    expect(html).toContain('Weight');
    expect(html).toContain('76 kg');
    expect(html).toContain('data-reached="none"');
    expect(html).not.toContain('<button');
  });

  it('lists the start, the minimum and the target as terms and values (WCAG 1.3.1)', () => {
    const { container } = render(<MetricRow {...weight} />);
    const terms = Array.from(container.querySelectorAll('dt'), (term) => term.textContent);
    const values = Array.from(container.querySelectorAll('dd'), (value) => value.textContent);
    expect(terms).toEqual(['Start', 'Minimum', 'Target']);
    expect(values).toEqual(['80 kg', '75 kg', '70 kg']);
  });

  it('leaves the start out of a process metric and measures its bar from 0', () => {
    const { container } = render(
      <MetricRow
        title="Reading compliance"
        description="From the habit Read 20 pages"
        locale="en-US"
        numberFormat={{ style: 'unit', unit: 'percent' }}
        labels={{ minimum: 'Minimum', target: 'Target' }}
        minimum={60}
        target={80}
        value={45}
        progress={56.25}
        progressText="45%, 56% of the way to 80%"
      />,
    );
    expect(Array.from(container.querySelectorAll('dt'), (term) => term.textContent)).toEqual([
      'Minimum',
      'Target',
    ]);
    expect(screen.getByText('45%')).toBeInTheDocument();
    expect(screen.getByText('From the habit Read 20 pages')).toBeInTheDocument();
    expect(container.querySelector('[data-part="minimum"]')).toHaveStyle({ left: '75%' });
  });

  it('writes the value as a headline in lg', () => {
    const { container, rerender } = render(<MetricRow {...weight} />);
    const value = () => container.querySelector('[data-part="value"]');
    expect(value()).toHaveClass('text-style-title');
    rerender(<MetricRow {...weight} size="lg" />);
    expect(value()).toHaveClass('text-style-heading-1');
  });

  it('places the minimum marker between the start and the target of a metric that goes down', () => {
    const { container } = render(<MetricRow {...weight} />);
    expect(container.querySelector('[data-part="minimum"]')).toHaveStyle({ left: '50%' });
  });

  it('exposes the bar as a progressbar named by the title with the progress in words', () => {
    render(<MetricRow {...weight} />);
    const bar = screen.getByRole('progressbar', { name: 'Weight' });
    expect(bar).toHaveAttribute('aria-valuenow', '40');
    expect(bar).toHaveAttribute('aria-valuemax', '100');
    expect(bar).toHaveAttribute('aria-valuetext', '76 kg, 40% of the way to 70 kg');
    expect(bar).toHaveAttribute('data-tone', 'action');
  });

  it('formats every number with the locale and the number format', () => {
    render(
      <MetricRow
        {...weight}
        locale="es-CO"
        unit={undefined}
        numberFormat={{ style: 'currency', currency: 'COP', maximumFractionDigits: 0 }}
        start={0}
        minimum={1500000}
        target={2000000}
        value={1250000}
      />,
    );
    expect(screen.getByText(/1\.250\.000/)).toBeInTheDocument();
  });

  it('shows the minimum reached in words, with a success bar (WCAG 1.4.1)', () => {
    render(<MetricRow {...weight} value={74} reached="minimum" reachedLabel="Minimum reached" />);
    expect(screen.getByText('Minimum reached')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('data-tone', 'success');
  });

  it('shows the target reached in words, with an achievement bar', () => {
    const { container } = render(
      <MetricRow {...weight} value={70} reached="target" reachedLabel="Target reached" />,
    );
    expect(screen.getByText('Target reached')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('data-tone', 'achievement');
    expect(container.firstElementChild).toHaveAttribute('data-reached', 'target');
  });

  it('says there is no value yet when the value is null', () => {
    render(<MetricRow {...weight} value={null} noValueLabel="No value yet" />);
    expect(screen.getByText('No value yet')).toBeInTheDocument();
  });

  it('adds a value from a button named by its text and the title, reached with Tab (WCAG 2.1.1, 4.1.2)', async () => {
    const user = userEvent.setup();
    const onAddValue = vi.fn();
    render(<MetricRow {...weight} addValueLabel="Add value" onAddValue={onAddValue} />);
    const button = screen.getByRole('button', { name: 'Add value Weight' });
    expect(button).toHaveTextContent('Add value');
    await user.tab();
    expect(button).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onAddValue).toHaveBeenCalledTimes(1);
  });

  it('keeps a 44 px hit area on the small "Add value" button (WCAG 2.5.8)', () => {
    render(<MetricRow {...weight} addValueLabel="Add value" onAddValue={() => undefined} />);
    expect(screen.getByRole('button', { name: 'Add value Weight' })).toHaveClass(
      'h-control-sm',
      'before:h-tap',
    );
  });

  it('blocks "Add value" with its reason while it stays focusable', async () => {
    const user = userEvent.setup();
    const onAddValue = vi.fn();
    render(
      <MetricRow
        {...weight}
        addValueLabel="Add value"
        onAddValue={onAddValue}
        addDisabled
        addDisabledReason="You are offline"
      />,
    );
    const button = screen.getByRole('button', { name: 'Add value Weight' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    await user.tab();
    expect(button).toHaveFocus();
    await user.keyboard('{Enter}');
    await user.click(button);
    expect(onAddValue).not.toHaveBeenCalled();
    expect(button).toHaveAccessibleDescription('You are offline');
  });

  it('dims the bar of a closed goal', () => {
    const { container } = render(<MetricRow {...weight} closed />);
    expect(container.querySelector('[role="progressbar"]')).toHaveAttribute('data-disabled');
  });

  it('renders as a list item with a divider', () => {
    render(
      <ul>
        <MetricRow {...weight} as="li" divider />
        <MetricRow {...weight} as="li" divider title="Waist" />
      </ul>,
    );
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[1]).toHaveClass('not-first:border-t');
  });
});
