import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Disclosure } from '@/components/molecules/disclosure';

const content = (
  <ul>
    <li>Buy running shoes</li>
    <li>
      <input aria-label="Note" />
    </li>
  </ul>
);

describe('Disclosure', () => {
  it('renders collapsed on the server, with the region hidden', () => {
    const html = renderToStaticMarkup(<Disclosure label="Done">{content}</Disclosure>);
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('hidden=""');
  });

  it('ties the button to a region it labels and controls', () => {
    render(
      <Disclosure label="Done" defaultOpen>
        {content}
      </Disclosure>,
    );
    const button = screen.getByRole('button', { name: 'Done' });
    const region = screen.getByRole('region', { name: 'Done' });
    expect(button).toHaveAttribute('aria-controls', region.id);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(region).toBeVisible();
  });

  it('shows and hides the content on click, Enter and Space, keeping it mounted', async () => {
    const user = userEvent.setup();
    render(<Disclosure label="Done">{content}</Disclosure>);
    const button = screen.getByRole('button', { name: 'Done' });
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    expect(screen.getByText('Buy running shoes')).not.toBeVisible();
    await user.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    await user.type(screen.getByLabelText('Note'), 'kept');
    button.focus();
    await user.keyboard('{Enter}');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('Buy running shoes')).not.toBeVisible();
    await user.keyboard(' ');
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByLabelText('Note')).toHaveValue('kept');
  });

  it('formats the count with the locale and reads it with the label', () => {
    render(
      <Disclosure label="Done" count={1234} locale="es-CO">
        {content}
      </Disclosure>,
    );
    expect(screen.getByRole('button', { name: 'Done 1.234' })).toBeInTheDocument();
  });

  it('shows no number without a count or with one that is not a number', () => {
    render(
      <Disclosure label="Done" count={Number.NaN}>
        {content}
      </Disclosure>,
    );
    expect(screen.getByRole('button', { name: 'Done' })).toBeInTheDocument();
  });

  it('wraps the button in a heading of the given level', () => {
    render(
      <Disclosure label="Done" headingLevel={3}>
        {content}
      </Disclosure>,
    );
    const heading = screen.getByRole('heading', { level: 3, name: 'Done' });
    expect(heading).toContainElement(screen.getByRole('button', { name: 'Done' }));
  });

  it('follows a controlled state and reports what the person asks for', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    const { rerender } = render(
      <Disclosure label="Done" open={false} onOpenChange={onOpenChange}>
        {content}
      </Disclosure>,
    );
    const button = screen.getByRole('button', { name: 'Done' });
    await user.click(button);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    expect(button).toHaveAttribute('aria-expanded', 'false');
    rerender(
      <Disclosure label="Done" open onOpenChange={onOpenChange}>
        {content}
      </Disclosure>,
    );
    expect(button).toHaveAttribute('aria-expanded', 'true');
  });
});
