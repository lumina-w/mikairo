import { fireEvent, render, screen, within } from '@testing-library/react';
import { Briefcase } from 'lucide-react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  MainObjectiveCard,
  type MainObjectiveCardProps,
  MainObjectiveCards,
} from '@/components/organisms/main-objective-card';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

const shop: MainObjectiveCardProps = {
  area: { name: 'Work', color: 'indigo', icon: Briefcase },
  badge: 'Main objective',
  title: 'Sell every week',
  link: <a href="/goal">Sell every week</a>,
  progress: 42,
  progressText: '42%',
  monthsLabel: 'Progress by month',
  months: [
    { key: '2027-01', label: 'Jan', value: 80, valueText: '80%' },
    { key: '2027-02', label: 'Feb', value: 0, valueText: '0%' },
    { key: '2027-03', label: 'Mar', value: null, valueText: 'To come' },
  ],
};

const part = (container: HTMLElement, name: string) =>
  container.querySelector(`[data-part="${name}"]`);

/** What a colour looks like at 10% over an opaque one. */
const tinted = (color: string, surface: string) => {
  const channel = (hex: string, index: number) =>
    parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16);
  return `#${[0, 1, 2]
    .map((index) =>
      Math.round(channel(color, index) * 0.1 + channel(surface, index) * 0.9)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
};

describe('MainObjectiveCard', () => {
  it('renders on the server', () => {
    expect(renderToStaticMarkup(<MainObjectiveCard {...shop} />)).toContain('Main objective');
  });

  it('titles the card with a heading and lists its months (WCAG 1.3.1)', () => {
    const { rerender } = render(<MainObjectiveCard {...shop} />);
    expect(screen.getByRole('heading', { level: 3, name: 'Sell every week' })).toBeVisible();
    const months = within(screen.getByRole('list', { name: 'Progress by month' }));
    expect(months.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Jan 80%',
      'Feb 0%',
      'Mar To come',
    ]);
    rerender(<MainObjectiveCard {...shop} headingLevel={2} />);
    expect(screen.getByRole('heading', { level: 2 })).toBeVisible();
  });

  it('draws a bar for a month with a figure and none for one without', () => {
    const { container } = render(<MainObjectiveCard {...shop} />);
    const bars = [...container.querySelectorAll('[data-part="bar"]')];
    expect(bars).toHaveLength(2);
    expect(bars[0]).toHaveStyle({ height: '80%' });
  });

  it('opens the objective through one link that covers the card (WCAG 2.4.4)', () => {
    render(<MainObjectiveCard {...shop} action={<button type="button">Record</button>} />);
    const link = screen.getByRole('link', { name: 'Sell every week' });
    expect(link).toHaveAttribute('href', '/goal');
    expect(link).toHaveClass('after:absolute', 'after:inset-0');
    expect(link).not.toContainElement(screen.getByRole('button', { name: 'Record' }));
  });

  it('draws its focus around the card, since the title is cut (WCAG 2.4.7)', () => {
    render(<MainObjectiveCard {...shop} />);
    expect(screen.getByRole('link')).toHaveClass('focus-visible:after:outline-action');
  });

  it('names the ring by the title, with its value in words (WCAG 4.1.2)', () => {
    render(<MainObjectiveCard {...shop} />);
    const ring = screen.getByRole('progressbar', { name: 'Sell every week' });
    expect(ring).toHaveAttribute('aria-valuenow', '42');
    expect(ring).toHaveAttribute('aria-valuetext', '42%');
  });

  it('says what today expects and what needs a look in words (WCAG 1.4.1)', () => {
    render(
      <MainObjectiveCard
        {...shop}
        expectedText="50% expected today"
        notices={[
          { label: 'Behind', tone: 'warning' },
          { label: '2 late tasks', tone: 'warning' },
        ]}
      />,
    );
    for (const text of ['50% expected today', 'Behind', '2 late tasks'])
      expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('turns green once it is met', () => {
    const { container } = render(<MainObjectiveCard {...shop} reached progress={100} />);
    expect(container.querySelector('[data-tone="success"]')).toBeInTheDocument();
    expect(part(container, 'bar')).toHaveClass('bg-success');
  });

  it('takes the colour of its area and, without an image, its icon', () => {
    const { container } = render(<MainObjectiveCard {...shop} />);
    expect(part(container, 'tint')).toHaveClass('bg-category-indigo/10');
    expect(part(container, 'image')).toHaveClass('bg-category-indigo');
    expect(part(container, 'image')?.querySelector('svg')).toBeInTheDocument();
  });

  it('falls back to the area when the image fails', () => {
    const { container } = render(<MainObjectiveCard {...shop} image="/gone.jpg" />);
    const image = part(container, 'image')?.querySelector('img');
    expect(image).toHaveAttribute('alt', '');
    if (image) fireEvent.error(image);
    expect(part(container, 'image')?.querySelector('img')).not.toBeInTheDocument();
    expect(part(container, 'image')).toHaveClass('bg-category-indigo');
  });

  it('cuts the title and the reason at two lines, and leaves out what it does not have', () => {
    const { container, rerender } = render(
      <MainObjectiveCard {...shop} description="To pay the rent" yearObjective="For: My shop" />,
    );
    expect(screen.getByRole('heading')).toHaveClass('line-clamp-2');
    expect(part(container, 'description')).toHaveClass('line-clamp-2');
    expect(screen.getByText('For: My shop')).toBeInTheDocument();
    rerender(<MainObjectiveCard {...shop} />);
    expect(part(container, 'description')).not.toBeInTheDocument();
    expect(part(container, 'expected')).not.toBeInTheDocument();
    expect(part(container, 'action')).not.toBeInTheDocument();
  });

  it('is an item of a list', () => {
    render(
      <ul aria-label="Main objectives">
        <MainObjectiveCard {...shop} as="li" />
      </ul>,
    );
    const list = screen.getByRole('list', { name: 'Main objectives' });
    expect(list.querySelector(':scope > li')).toBeInTheDocument();
  });

  it('sits beside the others in a named list of one, two or three columns', () => {
    render(
      <>
        <h2 id="main">Main objectives</h2>
        <MainObjectiveCards aria-labelledby="main">
          <MainObjectiveCard {...shop} as="li" />
          <MainObjectiveCard {...shop} as="li" title="Learn to sail" />
        </MainObjectiveCards>
      </>,
    );
    const list = screen.getByRole('list', { name: 'Main objectives' });
    expect(list.querySelectorAll(':scope > li')).toHaveLength(2);
    expect(list).toHaveClass('grid-cols-1', '@regular:grid-cols-2', '@tablet:grid-cols-3');
  });

  it('keeps its texts at 4.5:1 on the tint of every area, in light and dark (WCAG 1.4.3)', () => {
    const areas = Object.entries(tokens.color.palette).filter(([name]) =>
      name.startsWith('category'),
    );
    expect(areas).toHaveLength(12);
    for (const mode of ['light', 'dark'] as const)
      for (const [name, color] of areas)
        for (const text of ['fg', 'fg-muted'] as const)
          expect(
            contrastRatio(tokens.color[mode][text], tinted(color, tokens.color[mode].surface)),
            `${text} on ${name}, ${mode}`,
          ).toBeGreaterThanOrEqual(4.5);
  });
});
