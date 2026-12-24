import { render, screen, within } from '@testing-library/react';
import { BarChart3, Calendar, Timer } from 'lucide-react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  FeatureList,
  type FeatureListDensity,
  type FeatureListItem,
  type FeatureListTone,
} from '@/components/molecules/feature-list';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

const items: FeatureListItem[] = [
  {
    icon: Calendar,
    tone: 'info',
    title: 'Link habits to blocks',
    description: 'Monday to Friday, 8:00 to 12:00.',
  },
  {
    icon: Timer,
    tone: 'streak',
    title: 'Time it with focus sessions',
    description: 'Minutes add up to the habit.',
  },
  { icon: BarChart3, title: 'Planned against logged', description: 'Hours planned and done.' },
];

describe('FeatureList', () => {
  it('renders on the server as a list', () => {
    const html = renderToStaticMarkup(<FeatureList items={items} />);
    expect(html).toContain('<ul');
    expect(html).toContain('Link habits to blocks');
  });

  it('is a named list with one item per point, in order (WCAG 1.3.1)', () => {
    render(<FeatureList aria-label="What the calendar gives you" items={items} />);
    const list = screen.getByRole('list', { name: 'What the calendar gives you' });
    const points = within(list).getAllByRole('listitem');
    expect(points).toHaveLength(3);
    expect(points[0]).toHaveTextContent('Link habits to blocksMonday to Friday, 8:00 to 12:00.');
    expect(points[2]).toHaveTextContent('Planned against logged');
  });

  it('numbers the steps of an ordered list in an ol, the number read before each step (WCAG 1.3.1)', () => {
    const { container } = render(
      <FeatureList ordered aria-label="Install on iPhone" items={items} />,
    );
    const list = screen.getByRole('list', { name: 'Install on iPhone' });
    expect(list.tagName).toBe('OL');
    const steps = within(list).getAllByRole('listitem');
    expect(steps.map((step) => step.querySelector('[data-part="number"]')?.textContent)).toEqual([
      '1',
      '2',
      '3',
    ]);
    expect(steps[1]).toHaveTextContent('2Time it with focus sessions');
    expect(container.querySelector('ul')).toBeNull();
  });

  it.each<[FeatureListDensity, string]>([
    ['comfortable', 'h-control-sm'],
    ['compact', 'h-(--mk-size-feature-tile-sm)'],
  ])(
    'lines the %s step number up with its tile, in the muted colour (WCAG 1.4.3)',
    (density, height) => {
      const { container } = render(<FeatureList ordered density={density} items={items} />);
      const number = container.querySelector('[data-part="number"]');
      expect(number).toHaveClass(height, 'text-fg-muted', 'tabular-nums', 'shrink-0');
    },
  );

  it('is an unordered list with no numbers by default', () => {
    const { container } = render(<FeatureList items={items} />);
    expect(container.querySelector('ol')).toBeNull();
    expect(container.querySelector('[data-part="number"]')).toBeNull();
  });

  it('hides every icon from assistive technology, since the words carry each point (WCAG 1.1.1)', () => {
    const { container } = render(<FeatureList items={items} />);
    const icons = container.querySelectorAll('svg');
    expect(icons).toHaveLength(3);
    for (const icon of icons) expect(icon).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('shows the description in the muted text colour under a semibold title', () => {
    render(<FeatureList items={items} />);
    expect(screen.getByText('Link habits to blocks')).toHaveClass(
      'font-(weight:--mk-font-weight-semibold)',
    );
    expect(screen.getByText('Monday to Friday, 8:00 to 12:00.')).toHaveClass('text-fg-muted');
  });

  it.each<[FeatureListTone, string]>([
    ['action', 'bg-action-subtle'],
    ['info', 'bg-info-subtle'],
    ['reward', 'bg-reward-subtle'],
    ['streak', 'bg-streak-subtle'],
    ['success', 'bg-success-subtle'],
  ])('tints the %s tile with %s', (tone, background) => {
    const { container } = render(
      <FeatureList items={[{ icon: Calendar, tone, title: 'Point', description: 'Why.' }]} />,
    );
    const tile = container.querySelector(`[data-tone="${tone}"]`);
    expect(tile).toHaveClass(background, `text-${tone}-text`, 'rounded-control');
  });

  it('says every point in words, so a tile tone never carries meaning alone (WCAG 1.4.1)', () => {
    render(<FeatureList items={items} />);
    for (const point of screen.getAllByRole('listitem'))
      expect(point.textContent?.trim().length).toBeGreaterThan(0);
  });

  it('keeps the title and the description at 4.5:1 on surface and bg, in light and dark (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const) {
      const color = tokens.color[mode];
      for (const text of ['fg', 'fg-muted'] as const)
        for (const background of ['surface', 'bg'] as const)
          expect(
            contrastRatio(color[text], color[background]),
            `${text} on ${background} in ${mode}`,
          ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('uses the action tile when an item has no tone', () => {
    const { container } = render(
      <FeatureList items={[{ icon: Calendar, title: 'Point', description: 'Why.' }]} />,
    );
    expect(container.querySelector('[data-tone="action"]')).toHaveClass('bg-action-subtle');
  });

  it.each<[FeatureListDensity, string, string, string, string]>([
    [
      'comfortable',
      'size-control-sm',
      'size-(--mk-size-icon-md)',
      'text-style-body',
      'gap-feature-list',
    ],
    [
      'compact',
      'size-(--mk-size-feature-tile-sm)',
      'size-(--mk-size-icon-sm)',
      'text-style-label',
      'gap-stack',
    ],
  ])(
    'sizes the %s density: tile %s, icon %s, title %s, gap %s',
    (density, tile, icon, title, gap) => {
      const { container } = render(<FeatureList density={density} items={items} />);
      expect(screen.getByRole('list')).toHaveAttribute('data-density', density);
      expect(screen.getByRole('list')).toHaveClass(gap);
      expect(container.querySelector('[data-tone="info"]')).toHaveClass(tile);
      expect(container.querySelector('svg')).toHaveClass(icon);
      expect(screen.getByText('Link habits to blocks')).toHaveClass(title);
      expect(screen.getByText('Monday to Friday, 8:00 to 12:00.')).toHaveClass(
        'text-style-caption',
      );
    },
  );

  it('is comfortable by default', () => {
    render(<FeatureList items={items} />);
    expect(screen.getByRole('list')).toHaveAttribute('data-density', 'comfortable');
  });

  it('has no focusable element, since it is text and not a control', () => {
    const { container } = render(<FeatureList items={items} />);
    expect(container.querySelector('a, button, input, [tabindex]')).toBeNull();
  });

  it('passes the remaining attributes to the list', () => {
    render(<FeatureList items={items} id="calendar-points" className="mt-4" />);
    expect(screen.getByRole('list')).toHaveAttribute('id', 'calendar-points');
    expect(screen.getByRole('list')).toHaveClass('mt-4');
  });
});
