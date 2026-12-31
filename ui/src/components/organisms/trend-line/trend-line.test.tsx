import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TrendLine } from '@/components/organisms/trend-line';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

const points = [
  { label: 'W1', text: 'Week 1: 5', value: 5 },
  { label: 'W2', text: 'Week 2: 10', value: 10 },
  { label: 'W3', text: 'Week 3: 0', value: 0 },
];
const props = {
  label: 'Water per week',
  max: 10,
  points,
  tableHeaders: { period: 'Week', value: 'Total' },
};

describe('TrendLine', () => {
  it('is an image named by its label over a line of the points (WCAG 1.1.1)', () => {
    const { container } = render(<TrendLine {...props} />);
    expect(screen.getByRole('img', { name: 'Water per week' })).toBeInTheDocument();
    expect(container.querySelector('[data-part="line"]')).toHaveAttribute(
      'points',
      '0,50 50,0 100,100',
    );
  });

  it('draws each guide dashed at its value, with its name (WCAG 1.4.1)', () => {
    const { container } = render(
      <TrendLine {...props} guides={[{ label: 'Minimum', value: 8 }]} />,
    );
    const guide = container.querySelector('[data-part="guide"]');
    expect(guide).toHaveAttribute('y1', '20');
    expect(guide).toHaveAttribute('stroke-dasharray', '3 3');
    expect(container.querySelector('[data-part="legend"]')).toHaveTextContent('Minimum');
  });

  it('names the guides in a legend under the chart, each key drawn with its own dash', () => {
    const { container } = render(
      <TrendLine
        {...props}
        guides={[
          { label: 'Minimum', value: 8 },
          { label: 'Target', value: 10 },
        ]}
      />,
    );
    const chart = screen.getByRole('img');
    const legend = container.querySelector('[data-part="legend"]')!;
    expect(chart).not.toHaveTextContent('Minimum');
    expect([...legend.children].map((item) => item.textContent)).toEqual(['Minimum', 'Target']);
    const lines = [...container.querySelectorAll('[data-part="guide"]')].map((line) =>
      line.getAttribute('stroke-dasharray'),
    );
    const keys = [...legend.querySelectorAll('[data-part="legend-key"]')].map((line) =>
      line.getAttribute('stroke-dasharray'),
    );
    expect(keys).toEqual(lines);
    expect(new Set(lines).size).toBe(2);
  });

  it('reaches a running period with a dashed segment and a hollow point (WCAG 1.4.1)', () => {
    const { container } = render(
      <TrendLine {...props} points={[...points.slice(0, 2), { ...points[2]!, open: true }]} />,
    );
    expect(container.querySelector('[data-part="line"]')).toHaveAttribute('points', '0,50 50,0');
    expect(container.querySelector('[data-part="open"]')).toHaveAttribute('points', '50,0 100,100');
    expect(container.querySelector('[data-part="point"]')).toHaveAttribute('data-open');
  });

  it('shows every nth label from the newest', () => {
    render(<TrendLine {...props} labelEvery={2} />);
    const labels = screen.getAllByText(/^W\d$/, { selector: '[aria-hidden] span' });
    expect(labels.map((label) => label.textContent)).toEqual(['W1', 'W3']);
  });

  it('repeats every period in a table (WCAG 1.1.1)', () => {
    render(<TrendLine {...props} />);
    const table = screen.getByRole('table', { name: 'Water per week' });
    expect(table.parentElement).toHaveClass('sr-only');
    expect(screen.getByRole('cell', { name: 'Week 2: 10' })).toBeInTheDocument();
  });

  it('says each guide in the table, in words when it has them (WCAG 1.1.1)', () => {
    render(
      <TrendLine
        {...props}
        guides={[
          { label: 'Minimum', text: '8 liters', value: 8 },
          { label: 'Target', value: 10 },
        ]}
      />,
    );
    expect(screen.getByRole('row', { name: 'Minimum 8 liters' })).toBeInTheDocument();
    expect(screen.getByRole('row', { name: 'Target 10' })).toBeInTheDocument();
  });

  const scale = [0, 50, 100].map((value) => ({ label: `${value} %`, value }));
  const topOf = (text: string, part: string) =>
    Number.parseFloat(screen.getByText(text, { selector: `[data-part="${part}"]` }).style.top);

  it('names the scale outside the image, each value with a line at its height', () => {
    const { container } = render(<TrendLine {...props} max={100} scale={scale} />);
    const axis = container.querySelector('[data-part="axis"]')!;
    expect(axis).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByRole('img')).not.toContainElement(axis as HTMLElement);
    expect(['0 %', '50 %', '100 %'].map((text) => topOf(text, 'scale-label'))).toEqual([
      140, 70, 0,
    ]);
    expect(
      [...container.querySelectorAll('[data-part="scale"]')].map((line) => line.getAttribute('y1')),
    ).toEqual(['100', '50', '0']);
  });

  it('names a guide on the axis at its height, clear of the scale, its line in place', () => {
    const guide = (value: number) => [{ label: 'Minimum', onAxis: true as const, value }];
    const { container, rerender } = render(
      <TrendLine {...props} max={100} scale={scale} guides={guide(75)} />,
    );
    expect(topOf('Minimum', 'guide-label')).toBe(35);
    rerender(<TrendLine {...props} max={100} scale={scale} guides={guide(90)} />);
    expect(topOf('Minimum', 'guide-label')).toBe(16);
    expect(container.querySelector('[data-part="guide"]')).toHaveAttribute('y1', '10');
  });

  it('draws the guides over the area with a scale, and has no axis without one', () => {
    const guides = [{ label: 'Minimum', value: 8 }];
    const { container, rerender } = render(<TrendLine {...props} guides={guides} />);
    const order = () =>
      [...container.querySelectorAll('[role="img"] [data-part]')].map((node) =>
        node.getAttribute('data-part'),
      );
    expect(order()).toEqual(['guide', 'area', 'line', 'point']);
    expect(container.querySelector('[data-part="axis"]')).toBeNull();
    rerender(<TrendLine {...props} guides={guides} scale={[{ label: '0', value: 0 }]} />);
    expect(order()).toEqual(['area', 'scale', 'guide', 'line', 'point']);
  });

  it('keeps the guides at 3:1 on the surface and on the area, in both themes (WCAG 1.4.11)', () => {
    const { container } = render(
      <TrendLine {...props} guides={[{ label: 'Minimum', value: 8 }]} />,
    );
    expect(container.querySelector('[data-part="guide"]')).toHaveClass('stroke-fg-subtle');
    expect(container.querySelector('[data-part="legend-key"]')).toHaveClass('stroke-fg-subtle');
    for (const mode of ['light', 'dark'] as const)
      for (const under of ['surface', 'action-subtle'] as const)
        expect(
          contrastRatio(tokens.color[mode]['fg-subtle'], tokens.color[mode][under]),
          `guide on ${under} in ${mode}`,
        ).toBeGreaterThanOrEqual(3);
  });

  it('keeps the line at 3:1 against the surface, in both themes (WCAG 1.4.11)', () => {
    const { container } = render(<TrendLine {...props} />);
    expect(container.querySelector('[data-part="line"]')).toHaveClass('stroke-action');
    for (const mode of ['light', 'dark'] as const)
      expect(
        contrastRatio(tokens.color[mode].action, tokens.color[mode].surface),
        `action line on surface in ${mode}`,
      ).toBeGreaterThanOrEqual(3);
  });
});
