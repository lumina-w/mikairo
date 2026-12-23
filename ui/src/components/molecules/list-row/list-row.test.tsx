import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Globe, RefreshCw } from 'lucide-react';
import { type ComponentProps, useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '@/components/atoms/button';
import { CategoryDot } from '@/components/atoms/category-dot';
import { ListRow } from '@/components/molecules/list-row';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

/** A stand-in for a router's Link: it renders an `a` from its `to`. */
function RouterLink({ children, to, ...props }: ComponentProps<'a'> & { to: string }) {
  return (
    <a href={to} data-router="" {...props}>
      {children}
    </a>
  );
}

describe('ListRow', () => {
  it('renders on the server as a static row with its title, description and value', () => {
    const html = renderToStaticMarkup(
      <ListRow title="Time zone" description="Your days follow it" value="Bogotá" />,
    );
    expect(html).toContain('data-control="none"');
    expect(html).toContain('Time zone');
    expect(html).toContain('Your days follow it');
    expect(html).toContain('Bogotá');
    expect(html).not.toContain('<a');
    expect(html).not.toContain('<button');
  });

  it('is at least 44 px high (WCAG 2.5.8)', () => {
    const { container } = render(<ListRow title="Last sync" value="Today, 9:38" />);
    expect(container.querySelector('[data-control] > div')).toHaveClass('min-h-tap');
  });

  it('draws the icon on a tile, hidden from assistive technology', () => {
    const { container } = render(<ListRow title="Language" icon={Globe} />);
    const tile = container.querySelector('[data-part="icon"]');
    expect(tile).toHaveClass('size-control-sm', 'bg-surface-sunken');
    expect(tile?.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('places another leading element, such as a CategoryDot', () => {
    const { container } = render(
      <ListRow title="Work" leading={<CategoryDot color="blue" label="Blue" />} />,
    );
    expect(container.querySelector('[data-part="leading"]')).not.toBeNull();
    expect(screen.getByRole('img', { name: 'Blue' })).toBeInTheDocument();
  });

  it('makes the whole row a link with a chevron', () => {
    render(<ListRow control="chevron" href="#language" title="Language" value="Español" />);
    const link = screen.getByRole('link', { name: /Language/ });
    expect(link).toHaveAttribute('href', '#language');
    expect(link).toHaveTextContent('Español');
    expect(link).toHaveClass('min-h-tap', 'hover:bg-surface-sunken');
    expect(link.querySelector('svg.lucide-chevron-right')).toHaveAttribute('aria-hidden', 'true');
  });

  it('draws the focus outline of a row that navigates inside its edges (WCAG 2.4.7)', async () => {
    const user = userEvent.setup();
    render(<ListRow control="chevron" href="#language" title="Language" />);
    await user.tab();
    const link = screen.getByRole('link', { name: /Language/ });
    expect(link).toHaveFocus();
    expect(link).toHaveClass(
      'focus-visible:outline-offset-[calc(var(--mk-border-width-focus)*-1)]',
    );
  });

  it('keeps the title, the description and the value at 4.5:1, at rest and on hover, in light and dark (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const) {
      const color = tokens.color[mode];
      for (const text of ['fg', 'fg-muted'] as const)
        for (const background of ['surface', 'surface-sunken'] as const)
          expect(
            contrastRatio(color[text], color[background]),
            `${text} on ${background} in ${mode}`,
          ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('renders a router link as the row with asChild', () => {
    render(
      <ListRow control="chevron" asChild title="Language">
        <RouterLink to="/settings/language" />
      </ListRow>,
    );
    const link = screen.getByRole('link', { name: 'Language' });
    expect(link).toHaveAttribute('href', '/settings/language');
    expect(link).toHaveAttribute('data-router');
    expect(link).toHaveClass('min-h-tap');
  });

  it('makes the whole row a button with onClick, reached with Tab and run with Enter (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<ListRow control="chevron" onClick={onClick} title="Profile" />);
    const button = screen.getByRole('button', { name: 'Profile' });
    expect(button).toHaveAttribute('type', 'button');
    await user.tab();
    expect(button).toHaveFocus();
    await user.keyboard('{Enter}');
    await user.click(button);
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('opens an external link in a new tab and says so to assistive technology (WCAG 2.4.4)', () => {
    render(
      <ListRow
        control="external"
        href="https://example.com"
        externalLabel="(opens in a new tab)"
        title="Privacy policy"
      />,
    );
    const link = screen.getByRole('link', { name: 'Privacy policy (opens in a new tab)' });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(link.querySelector('svg.lucide-external-link')).not.toBeNull();
  });

  it('adds a switch named by the title and described by the description (WCAG 1.3.1, 4.1.2)', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(
      <ListRow
        control="switch"
        title="Reminders"
        description="10:00 and 15:00"
        onCheckedChange={onCheckedChange}
      />,
    );
    const toggle = screen.getByRole('switch', { name: 'Reminders' });
    expect(toggle).toHaveAccessibleDescription('10:00 and 15:00');
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    await user.tab();
    expect(toggle).toHaveFocus();
    await user.keyboard(' ');
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(onCheckedChange).toHaveBeenLastCalledWith(true);
    await user.click(screen.getByText('Reminders'));
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(onCheckedChange).toHaveBeenLastCalledWith(false);
  });

  it('follows checked when the switch is controlled', async () => {
    const user = userEvent.setup();
    function Controlled() {
      const [on, setOn] = useState(true);
      return <ListRow control="switch" title="Reminders" checked={on} onCheckedChange={setOn} />;
    }
    render(<Controlled />);
    const toggle = screen.getByRole('switch', { name: 'Reminders' });
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-checked', 'false');
  });

  it('adds a checkbox named by the title only, toggled by a click on the title', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(
      <ListRow
        control="checkbox"
        leading={<CategoryDot color="blue" />}
        title="Personal"
        description="5 events this week"
        defaultChecked
        onCheckedChange={onCheckedChange}
      />,
    );
    const box = screen.getByRole('checkbox', { name: 'Personal' });
    expect(box).toHaveAccessibleDescription('5 events this week');
    expect(box).toBeChecked();
    await user.click(screen.getByText('Personal'));
    expect(box).not.toBeChecked();
    expect(onCheckedChange).toHaveBeenLastCalledWith(false);
    await user.keyboard(' ');
    expect(onCheckedChange).toHaveBeenLastCalledWith(true);
  });

  it('sends a checkbox with a form', () => {
    const { container } = render(
      <form>
        <ListRow control="checkbox" title="Personal" name="calendar" defaultChecked />
      </form>,
    );
    const data = new FormData(container.querySelector('form') ?? undefined);
    expect(data.get('calendar')).toBe('on');
  });

  it('places the button the product passes at the end of a static row', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <ListRow
        control="button"
        title="Sync now"
        action={
          <Button variant="secondary" size="sm" icon={RefreshCw} onClick={onClick}>
            Sync
          </Button>
        }
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Sync' }));
    expect(onClick).toHaveBeenCalledOnce();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('renders as a list item with as="li" and draws a divider except on the first row', () => {
    render(
      <ul>
        <ListRow as="li" divider title="Language" />
        <ListRow as="li" divider title="Time zone" />
      </ul>,
    );
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    for (const item of items) expect(item).toHaveClass('not-first:border-t', 'border-border');
  });

  it('draws no divider by default', () => {
    const { container } = render(<ListRow title="Language" />);
    expect(container.firstElementChild?.tagName).toBe('DIV');
    expect(container.firstElementChild).not.toHaveClass('not-first:border-t');
  });
});
