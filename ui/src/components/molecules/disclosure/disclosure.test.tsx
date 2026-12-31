import { readFileSync } from 'node:fs';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Disclosure } from '@/components/molecules/disclosure';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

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

  it('ties the button to a region it labels and controls (WCAG 1.3.1)', () => {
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

  it('shows and hides the content on click, Enter and Space, keeping it mounted (WCAG 2.1.1)', async () => {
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

  it('names the button with the label and the count, formatted with the locale (WCAG 4.1.2)', () => {
    render(
      <Disclosure label="Done" count={1234} locale="es-CO">
        {content}
      </Disclosure>,
    );
    expect(screen.getByRole('button', { name: 'Done 1.234' })).toBeInTheDocument();
  });

  it('keeps the button at least 44 px high (WCAG 2.5.8)', () => {
    render(<Disclosure label="Done">{content}</Disclosure>);
    expect(screen.getByRole('button', { name: 'Done' })).toHaveClass('min-h-control-md', 'w-full');
  });

  it('turns the chevron over with no movement and keeps a short fade under reduced motion (WCAG 2.3.3)', () => {
    const theme = readFileSync('src/styles/theme.css', 'utf8');
    const transition = /@utility transition-control \{\s*transition-property: ([^;]+);/.exec(
      theme,
    )?.[1];
    expect(transition).toBeDefined();
    expect(transition).not.toMatch(/rotate|transform|all/);
    const reduced = theme.split('@media (prefers-reduced-motion: reduce)')[1] ?? '';
    expect(reduced).toMatch(
      /\.animate-fade-in \{\s*animation: fade-in var\(--mk-motion-reduced-fade\) linear;/,
    );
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

  it('puts a help on the information surface, closed and open, and nothing else by default', async () => {
    const user = userEvent.setup();
    const { container, rerender } = render(
      <Disclosure label="How to read it" tone="info">
        {content}
      </Disclosure>,
    );
    const root = container.firstElementChild;
    const button = screen.getByRole('button', { name: 'How to read it' });
    expect(root).toHaveClass('bg-info-subtle', 'rounded-card');
    expect(button.querySelector('.lucide-info')).toHaveAttribute('aria-hidden', 'true');
    await user.click(button);
    expect(root).toHaveClass('bg-info-subtle');
    expect(root).toContainElement(screen.getByRole('region', { name: 'How to read it' }));
    rerender(<Disclosure label="How to read it">{content}</Disclosure>);
    expect(root).not.toHaveClass('bg-info-subtle');
    expect(container.querySelector('.lucide-info')).toBeNull();
  });

  it('keeps its text at 4.5:1 on the information surface and under the pointer, in both themes (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const)
      for (const ink of ['fg', 'fg-muted'] as const)
        for (const fill of ['info-subtle', 'surface'] as const)
          expect(
            contrastRatio(tokens.color[mode][ink], tokens.color[mode][fill]),
          ).toBeGreaterThanOrEqual(4.5);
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
