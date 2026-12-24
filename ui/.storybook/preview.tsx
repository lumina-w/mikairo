import {
  CodeOrSourceMdx,
  DocsContainer,
  type DocsContainerProps,
} from '@storybook/addon-docs/blocks';
import type { Preview } from '@storybook/react-vite';
import { type ComponentProps, Fragment, type ReactNode, useEffect } from 'react';
import { themes } from 'storybook/theming';
import '../src/styles/index.css';
import './docs.css';
import { separatorBreaks } from '@/foundations/blocks';
import { DocsContents } from '@/foundations/docs-contents';
import { labelTableCells } from '@/foundations/docs-table-labels';

// The documentation is shown only in the default (light) theme, whatever the OS preference.
document.documentElement.setAttribute('data-theme', 'light');

/**
 * Inline code of a docs page (Markdown backticks) wraps only at its separators, like the code of a
 * docs table, so a long path or token never widens the page or breaks inside a word. Code blocks
 * keep Storybook's own rendering.
 */
function DocsCode({ children, className, ...props }: ComponentProps<typeof CodeOrSourceMdx>) {
  if (typeof children !== 'string' || className?.includes('language-') || children.includes('\n'))
    return (
      <CodeOrSourceMdx className={className} {...props}>
        {children}
      </CodeOrSourceMdx>
    );
  return (
    <CodeOrSourceMdx className={className} {...props}>
      {separatorBreaks(children).map((part, index) => (
        <Fragment key={index}>
          {index > 0 && <wbr />}
          {part}
        </Fragment>
      ))}
    </CodeOrSourceMdx>
  );
}

/**
 * Names the sidebar section of the docs page on `<html>` (`foundations` for Foundations/Colors),
 * from the story id Storybook keeps in the iframe URL, so docs.css can style one section only
 * without changing the markup of any page.
 */
function markDocsSection() {
  const section = new URLSearchParams(window.location.search).get('id')?.split('-')[0];
  if (section) document.documentElement.setAttribute('data-docs-section', section);
  else document.documentElement.removeAttribute('data-docs-section');
}

/**
 * On a Foundations page, labels every table cell with its column name (and the rows a story adds
 * later), so the tables can stack on a phone like the component tables.
 */
function FoundationsTableLabels() {
  useEffect(() => {
    if (document.documentElement.getAttribute('data-docs-section') !== 'foundations') return;
    const root = document.querySelector('.sbdocs-content');
    if (!root) return;
    labelTableCells(root);
    const observer = new MutationObserver(() => labelTableCells(root));
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  });
  return null;
}

const preview: Preview = {
  parameters: {
    layout: 'padded',
    a11y: { test: 'error' },
    docs: {
      theme: themes.light,
      components: { code: DocsCode },
      // Every docs page lists its H2 and H3 headings in the Contents list at its right.
      container: ({ children, context }: DocsContainerProps & { children: ReactNode }) => {
        markDocsSection();
        return (
          <DocsContainer context={context} theme={themes.light}>
            {children}
            <DocsContents />
            <FoundationsTableLabels />
          </DocsContainer>
        );
      },
    },
    options: {
      storySort: {
        method: 'alphabetical',
        order: ['Guides', 'Foundations', 'Atoms', 'Molecules', 'Organisms', 'Templates'],
      },
    },
  },
  decorators: [
    (Story) => (
      // The example sits centered both ways; a story that fills its row sets its own width.
      <div className="flex flex-1 flex-col items-center justify-center bg-bg p-4 text-fg">
        <Story />
      </div>
    ),
  ],
};

export default preview;
