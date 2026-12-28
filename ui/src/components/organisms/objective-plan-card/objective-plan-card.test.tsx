import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Hourglass, ListChecks } from 'lucide-react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  ObjectivePlanCard,
  type ObjectivePlanCardGroup,
  type ObjectivePlanCardProps,
} from '@/components/organisms/objective-plan-card';

const quarter: ObjectivePlanCardGroup = {
  id: 'first',
  period: 'First quarter',
  expected: '$600,000',
  status: { icon: Hourglass, label: 'Open', tone: 'info' },
  lines: [
    {
      id: 'tasks',
      icon: ListChecks,
      label: 'Tasks',
      detail: '3 of 5 done',
      alert: '2 late',
      link: <a href="#tasks">{null}</a>,
    },
  ],
};
const base: ObjectivePlanCardProps = {
  title: 'Buy a guitar',
  area: { color: 'orange', name: 'Leisure' },
  progressText: '25% done, 11% expected',
  link: <a href="#objective">Buy a guitar</a>,
  groups: [quarter],
};

describe('ObjectivePlanCard', () => {
  it('names the objective in a heading and its plans in a list (WCAG 1.3.1)', () => {
    render(<ObjectivePlanCard {...base} />);
    expect(screen.getByRole('heading', { level: 3, name: 'Buy a guitar' })).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'First quarter' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByText('$600,000')).toBeInTheDocument();
  });

  it('leads to the objective and to each plan by its name (WCAG 2.4.4)', () => {
    render(<ObjectivePlanCard {...base} />);
    expect(screen.getByRole('link', { name: 'Buy a guitar' })).toHaveAttribute(
      'href',
      '#objective',
    );
    expect(screen.getByRole('link', { name: /Tasks/ })).toHaveAttribute('href', '#tasks');
  });

  it('says the state and what is late in words, not only by colour (WCAG 1.4.1)', () => {
    render(<ObjectivePlanCard {...base} />);
    expect(screen.getByText('Open')).toBeInTheDocument();
    expect(screen.getByText('2 late')).toBeInTheDocument();
  });

  it('goes through its links with the keyboard (WCAG 2.1.1)', async () => {
    render(<ObjectivePlanCard {...base} />);
    await userEvent.tab();
    expect(screen.getByRole('link', { name: 'Buy a guitar' })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole('link', { name: /Tasks/ })).toHaveFocus();
  });

  it('says that a checkpoint has nothing planned', () => {
    render(
      <ObjectivePlanCard
        {...base}
        groups={[{ ...quarter, lines: [], emptyLabel: 'Nothing planned yet' }]}
      />,
    );
    expect(screen.getByText('Nothing planned yet')).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('is an item of a list at the level the page asks for', () => {
    const html = renderToStaticMarkup(
      <ul>
        <ObjectivePlanCard {...base} as="li" headingLevel={2} />
      </ul>,
    );
    expect(html).toContain('<li');
    expect(html).toContain('<h2');
  });
});
