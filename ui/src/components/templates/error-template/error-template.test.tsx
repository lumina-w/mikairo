import { composeStories } from '@storybook/react-vite';
import { render, screen } from '@testing-library/react';
import { Compass, TriangleAlert } from 'lucide-react';
import { type ComponentType, createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ErrorTemplate } from '@/components/templates/error-template';
import * as stories from '@/components/templates/error-template/error-template.stories';

const base = {
  productName: 'Product',
  icon: Compass,
  title: 'Page not found',
  body: 'The link may be old.',
  actions: <button type="button">Go to Today</button>,
};

const reference = { label: 'Support reference', value: '3f2b8c1e-7d4a-4e9b-a6c2-91d05e7f3a18' };

describe('ErrorTemplate', () => {
  it('renders on the server with one h1 inside the main landmark (WCAG 1.3.1)', () => {
    const html = renderToStaticMarkup(<ErrorTemplate {...base} />);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain('<main');
  });

  it('names the logo, titles the page and hides the decorative icon (WCAG 1.1.1, 2.4.1)', () => {
    const { container } = render(<ErrorTemplate {...base} mainId="main" />);
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
    // The full logo: the name is written beside the mark, not only its accessible name.
    expect(screen.getByRole('img', { name: 'Product' })).toHaveTextContent('Product');
    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
    const icon = container.querySelector('[data-slot="icon"]');
    expect(icon).toHaveAttribute('aria-hidden', 'true');
    expect(icon?.querySelector('svg')).not.toBeNull();
    expect(screen.getByText('The link may be old.')).toBeInTheDocument();
  });

  it('speaks only in words: no HTTP code in any story', () => {
    for (const [name, Story] of Object.entries(composeStories(stories))) {
      const text = renderToStaticMarkup(createElement(Story as ComponentType)).replace(
        /<[^>]+>/g,
        ' ',
      );
      const withoutReference = text.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, '');
      expect(withoutReference, name).not.toMatch(/\b[1-5]\d\d\b/);
    }
  });

  it('colours the icon by tone, action by default', () => {
    const { container, rerender } = render(<ErrorTemplate {...base} />);
    const icon = () => container.querySelector('[data-slot="icon"]');
    expect(icon()).toHaveClass('bg-action-subtle', 'text-action-text');
    rerender(<ErrorTemplate {...base} tone="streak" icon={TriangleAlert} />);
    expect(icon()).toHaveClass('bg-streak-subtle', 'text-streak-text');
  });

  it('puts the actions in their column and the support reference after them (WCAG 1.3.2, 2.4.2)', () => {
    const { container } = render(
      <ErrorTemplate {...base} reference={reference} documentTitle="Error · Product" />,
    );
    const actions = container.querySelector('[data-slot="actions"]');
    expect(actions).toContainElement(screen.getByRole('button', { name: 'Go to Today' }));
    const line = container.querySelector('[data-slot="reference"]');
    expect(line).toHaveTextContent(`Support reference ${reference.value}`);
    expect(screen.getByText(reference.value)).toHaveClass('select-all', 'wrap-anywhere');
    expect(actions?.compareDocumentPosition(line!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(document.title).toBe('Error · Product');
  });

  it('fits the window and scrolls only its column (WCAG 1.4.10)', () => {
    const { container } = render(<ErrorTemplate {...base} />);
    expect(container.firstElementChild).toHaveClass('h-dvh', 'overflow-hidden');
    const column = container.querySelector('[data-slot="scroll"]');
    expect(column).toHaveClass('min-h-0', 'overflow-y-auto', 'scrollbar-brand');
    expect(column).toContainElement(screen.getByRole('heading', { level: 1 }));
  });

  it.each(Object.entries(composeStories(stories)))(
    'centres its content both ways in the %s story',
    (_name, Story) => {
      const { container } = render(createElement(Story as ComponentType));
      const column = container.querySelector('[data-slot="scroll"]');
      // The column fills the page and is a flex column, so the content's auto margins centre it
      // vertically and horizontally at any width, with any number of actions or a reference.
      expect(column).toHaveClass('flex', 'flex-1', 'flex-col');
      const content = column?.querySelector(':scope > [data-slot="content"]');
      expect(content).toHaveClass('m-auto', 'items-center', 'text-center', 'w-full');
      expect(content?.className).not.toMatch(/\b(?:sm|md|lg|xl|@[a-z]+):/);
    },
  );

  it('leaves the support reference out when it is not given', () => {
    const { container } = render(<ErrorTemplate {...base} />);
    expect(container.querySelector('[data-slot="reference"]')).toBeNull();
  });
});
