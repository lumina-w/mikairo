import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TrendingUp } from 'lucide-react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { SummaryCard } from '@/components/molecules/summary-card';

describe('SummaryCard', () => {
  it('renders on the server as a section named by its heading', () => {
    const html = renderToStaticMarkup(
      <SummaryCard icon={TrendingUp} title="Your level" value="Beginner" />,
    );
    expect(html).toContain('<section');
    expect(html).toContain('<h3');
    expect(html).toContain('aria-labelledby');
  });

  it('is a region named by its title, with the value and the detail (WCAG 1.3.1)', () => {
    render(
      <SummaryCard
        icon={TrendingUp}
        title="Your level"
        value="Beginner"
        detail="Start with one habit"
      />,
    );
    const region = screen.getByRole('region', { name: 'Your level' });
    expect(screen.getByRole('heading', { level: 3, name: 'Your level' })).toBeInTheDocument();
    expect(region).toHaveTextContent('Beginner');
    expect(region).toHaveTextContent('Start with one habit');
  });

  it('takes a level 2 heading and renders as a list item', () => {
    render(
      <ul>
        <SummaryCard
          as="li"
          headingLevel={2}
          icon={TrendingUp}
          title="Your level"
          value="Beginner"
        />
      </ul>,
    );
    expect(screen.getByRole('listitem')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Your level' })).toBeInTheDocument();
  });

  it('renders a link action with its full name, starting with its visible label (WCAG 2.4.6, 2.5.3)', () => {
    render(
      <SummaryCard
        icon={TrendingUp}
        title="Your level"
        value="Beginner"
        action={{ label: 'Change level', ariaLabel: 'Change level: your level', href: '#level' }}
      />,
    );
    const link = screen.getByRole('link', { name: 'Change level: your level' });
    expect(link).toHaveAttribute('href', '#level');
    expect(link).toHaveTextContent('Change level');
    expect('Change level: your level'.startsWith(link.textContent ?? '')).toBe(true);
  });

  it('renders a button action that acts in place', async () => {
    const onClick = vi.fn();
    render(
      <SummaryCard
        icon={TrendingUp}
        title="Your level"
        value="Beginner"
        action={{ label: 'Change level', onClick }}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Change level' }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('draws skeletons while loading, marks itself busy and hides the action (WCAG 4.1.2)', () => {
    const { container } = render(
      <SummaryCard
        loading
        icon={TrendingUp}
        title="Your level"
        detail=""
        action={{ label: 'Change level', href: '#level' }}
      />,
    );
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(container.querySelectorAll('[data-shape="line"]')).toHaveLength(2);
    expect(screen.getByRole('heading', { name: 'Your level' })).toBeInTheDocument();
    expect(screen.queryByRole('link')).toBeNull();
  });

  const day = {
    title: 'Your day',
    value: '3 of 5 at their minimum',
    detail: '2 still to go',
    progress: { value: 0.6, text: '60%' },
    breakdown: [
      { id: 'build', label: 'Habits to build', done: 1, total: 3, valueText: '1 of 3' },
      { id: 'quit', label: 'Habits to quit', done: 2, total: 2, valueText: '2 of 2' },
    ],
  };

  it('draws the progress as a decorative ring in place of the icon', () => {
    const { container, rerender } = render(<SummaryCard {...day} breakdown={undefined} />);
    const ring = container.querySelector('[data-size="sm"]');
    expect(ring).toHaveAttribute('data-tone', 'action');
    expect(screen.getByText('60%')).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('.lucide')).toBeNull();
    expect(screen.queryByRole('progressbar')).toBeNull();
    rerender(<SummaryCard {...day} breakdown={undefined} progress={{ value: 1, text: '100%' }} />);
    expect(ring).toHaveAttribute('data-tone', 'success');
  });

  it('lists the breakdown as bars that say their count in words (WCAG 1.3.1, 1.4.1)', () => {
    render(<SummaryCard {...day} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    const build = screen.getByRole('progressbar', { name: 'Habits to build' });
    const quit = screen.getByRole('progressbar', { name: 'Habits to quit' });
    expect(build).toHaveAttribute('aria-valuetext', '1 of 3');
    expect(build).toHaveAttribute('data-tone', 'action');
    expect(quit).toHaveAttribute('aria-valuetext', '2 of 2');
    expect(quit).toHaveAttribute('data-tone', 'success');
    // The visible copy of the words is hidden, so each count is read once.
    expect(screen.getByText('1 of 3').closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it('stacks the breakdown in a narrow card and sets it beside the summary in a wide one (WCAG 1.4.10)', () => {
    const { container } = render(<SummaryCard {...day} />);
    expect(screen.getByRole('region', { name: 'Your day' })).toHaveClass('@container');
    const list = container.querySelector('[data-part="breakdown"]');
    expect(list).toHaveClass('grid-cols-1', '@regular:grid-flow-col');
    expect(list?.parentElement).toHaveClass('flex-col', '@tablet:flex-row');
  });

  it('shows no figure of the ring or the breakdown while loading (WCAG 4.1.2)', () => {
    const { container } = render(<SummaryCard {...day} loading />);
    expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(1);
    expect(container.querySelector('[data-part="arc"]')).toBeNull();
    expect(screen.getByRole('region', { name: 'Your day' })).not.toHaveTextContent(/\d/);
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('takes the sunken tone', () => {
    render(<SummaryCard tone="sunken" icon={TrendingUp} title="Your level" value="Beginner" />);
    expect(screen.getByRole('region', { name: 'Your level' })).toHaveAttribute(
      'data-tone',
      'sunken',
    );
  });
});
