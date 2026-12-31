import { fireEvent, render, screen } from '@testing-library/react';
import { Compass } from 'lucide-react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ObjectiveCard, type ObjectiveCardProps } from '@/components/organisms/objective-card';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

const trip: ObjectiveCardProps = {
  area: { name: 'Leisure', color: 'orange', icon: Compass },
  title: 'Travel to the coast',
  link: <a href="/objective">Travel to the coast</a>,
  figure: '$600,000 of $2,400,000',
  progress: 25,
  expected: 20,
  progressText: '25%, expected 20%',
  statusLabel: 'Active',
};

const imagePart = (container: HTMLElement) => container.querySelector('[data-part="image"]');

describe('ObjectiveCard', () => {
  it('renders on the server', () => {
    const html = renderToStaticMarkup(<ObjectiveCard {...trip} />);
    expect(html).toContain('Travel to the coast');
    expect(html).toContain('$600,000 of $2,400,000');
  });

  it('titles the card with a heading at the level of its place (WCAG 1.3.1)', () => {
    const { rerender } = render(<ObjectiveCard {...trip} />);
    expect(screen.getByRole('heading', { level: 3, name: 'Travel to the coast' })).toBeVisible();
    rerender(<ObjectiveCard {...trip} headingLevel={2} />);
    expect(screen.getByRole('heading', { level: 2 })).toBeVisible();
  });

  it('opens the objective through one link that covers the card (WCAG 2.4.4)', () => {
    render(<ObjectiveCard {...trip} />);
    const link = screen.getByRole('link', { name: 'Travel to the coast' });
    expect(link).toHaveAttribute('href', '/objective');
    expect(link).toHaveClass('after:absolute', 'after:inset-0');
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });

  it('names the bar by the title, with its value in words (WCAG 4.1.2)', () => {
    render(<ObjectiveCard {...trip} />);
    const bar = screen.getByRole('progressbar', { name: 'Travel to the coast' });
    expect(bar).toHaveAttribute('aria-valuenow', '25');
    expect(bar).toHaveAttribute('aria-valuetext', '25%, expected 20%');
  });

  it('marks the pace of an active objective and warns behind it, the figures in words (WCAG 1.4.1)', () => {
    const { container } = render(
      <ObjectiveCard
        {...trip}
        behind
        progress={10}
        expected={40}
        progressText="10%, expected 40%"
      />,
    );
    expect(container.querySelector('[data-part="pace"]')).toHaveStyle({ left: '40%' });
    expect(screen.getByRole('progressbar')).toHaveAttribute('data-tone', 'warning');
    expect(screen.getByText('10%, expected 40%')).toBeInTheDocument();
  });

  it('leaves being behind to the product, and only while active', () => {
    const { rerender } = render(<ObjectiveCard {...trip} progress={10} expected={15} />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('data-tone', 'action');
    rerender(<ObjectiveCard {...trip} behind status="achieved" />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('data-tone', 'success');
  });

  it('shows the colour and the icon of the area without an image', () => {
    const { container } = render(<ObjectiveCard {...trip} />);
    expect(imagePart(container)).toHaveClass('bg-category-orange');
    expect(imagePart(container)?.querySelector('svg')).toBeInTheDocument();
  });

  it('falls back to the area when the image fails', () => {
    const { container } = render(<ObjectiveCard {...trip} image="/gone.jpg" />);
    const image = imagePart(container)?.querySelector('img');
    expect(image).toHaveAttribute('alt', '');
    if (image) fireEvent.error(image);
    expect(imagePart(container)?.querySelector('img')).not.toBeInTheDocument();
    expect(imagePart(container)).toHaveClass('bg-category-orange');
  });

  it('has one image ratio and keeps the room of every part, whatever it says', () => {
    const { container, rerender } = render(<ObjectiveCard {...trip} figure={undefined} />);
    const room = () =>
      ['figure', 'next', 'last'].map(
        (part) => container.querySelector(`[data-part="${part}"]`)?.className,
      );
    const empty = room();
    expect(imagePart(container)).toHaveClass('aspect-video');
    expect(empty[0]).toContain('min-h-[1lh]');
    expect(empty[1]).toContain('min-h-[2lh]');
    expect(empty[2]).toContain('min-h-control-md');
    rerender(
      <ObjectiveCard
        {...trip}
        priorityLabel="High priority"
        next="Next: $1,200,000, by June 30"
        deadline="By December"
        status="achieved"
      />,
    );
    expect(imagePart(container)).toHaveClass('aspect-video');
    expect(room()).toEqual(empty);
  });

  it('cuts a long title at two lines and keeps all of it in the link', () => {
    const title = 'Travel along the whole coast with my family, stopping in every town';
    render(<ObjectiveCard {...trip} title={title} />);
    expect(screen.getByRole('heading')).toHaveClass('line-clamp-2', 'min-h-[2lh]');
    expect(screen.getByRole('link', { name: title })).toBeInTheDocument();
  });

  it('draws its focus around the card, since the title is cut (WCAG 2.4.7)', () => {
    render(<ObjectiveCard {...trip} />);
    expect(screen.getByRole('link')).toHaveClass('focus-visible:after:outline-action');
  });

  it('says a high priority in words, across from the area', () => {
    const { container, rerender } = render(<ObjectiveCard {...trip} />);
    expect(container.querySelector('[data-part="priority"]')).not.toBeInTheDocument();
    rerender(<ObjectiveCard {...trip} priorityLabel="High priority" />);
    expect(screen.getByText('High priority')).toBeInTheDocument();
    expect(container.querySelector('[data-part="priority"]')).toHaveClass('end-3', 'bottom-3');
    expect(container.querySelector('[data-part="area"]')).toHaveClass('start-3', 'top-3');
  });

  it('keeps the area on its own surface over the image', () => {
    const { container } = render(<ObjectiveCard {...trip} image="/coast.jpg" />);
    expect(container.querySelector('[data-part="area"]')).toHaveClass('bg-surface');
    expect(screen.getByText('Leisure')).toBeInTheDocument();
  });

  it('has no pace and no warning before it starts', () => {
    const { container } = render(
      <ObjectiveCard {...trip} status="planned" progress={0} progressText="Not started" />,
    );
    expect(container.querySelector('[data-part="pace"]')).not.toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('data-tone', 'action');
  });

  it('says what comes next only when the product passes it', () => {
    const { container, rerender } = render(<ObjectiveCard {...trip} />);
    expect(container.querySelector('[data-part="next"]')).toBeEmptyDOMElement();
    rerender(<ObjectiveCard {...trip} next="Next: $1,200,000, by June 30" />);
    expect(screen.getByText('Next: $1,200,000, by June 30')).toBeInTheDocument();
  });

  it('shows the deadline and an action outside the link', () => {
    render(
      <ObjectiveCard
        {...trip}
        deadline="By December"
        action={<button type="button">Move Travel to the coast</button>}
      />,
    );
    expect(screen.getByText('By December')).toBeInTheDocument();
    const action = screen.getByRole('button', { name: 'Move Travel to the coast' });
    expect(screen.getByRole('link')).not.toContainElement(action);
  });

  it.each([
    ['achieved', 'Achieved', 'success', false],
    ['dropped', 'Dropped', 'action', true],
  ] as const)('says it is %s and drops the pace', (status, statusLabel, tone, dimmed) => {
    const { container } = render(
      <ObjectiveCard {...trip} status={status} statusLabel={statusLabel} progress={10} />,
    );
    expect(screen.getByText(statusLabel)).toBeInTheDocument();
    const bar = screen.getByRole('progressbar');
    expect(bar).toHaveAttribute('data-tone', tone);
    expect(bar.hasAttribute('data-disabled')).toBe(dimmed);
    expect(container.querySelector('[data-part="pace"]')).not.toBeInTheDocument();
  });

  it('is an item of a list', () => {
    render(
      <ul>
        <ObjectiveCard {...trip} as="li" />
      </ul>,
    );
    expect(screen.getByRole('listitem')).toBeInTheDocument();
  });

  it('keeps its texts at 4.5:1, in light and dark (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const)
      for (const text of ['fg', 'fg-muted'] as const)
        expect(
          contrastRatio(tokens.color[mode][text], tokens.color[mode].surface),
        ).toBeGreaterThanOrEqual(4.5);
  });
});
