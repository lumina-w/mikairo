import { DocsContainer, type DocsContainerProps } from '@storybook/addon-docs/blocks';
import type { Preview } from '@storybook/react-vite';
import type { ReactNode } from 'react';
import { themes } from 'storybook/theming';
import '../src/styles/index.css';
import './docs.css';
import { DocsContents } from '@/foundations/docs-contents';

// The documentation is shown only in the default (light) theme, whatever the OS preference.
document.documentElement.setAttribute('data-theme', 'light');

const preview: Preview = {
  parameters: {
    layout: 'padded',
    a11y: { test: 'error' },
    docs: {
      theme: themes.light,
      // Every docs page lists its H2 and H3 headings in the Contents list at its right.
      container: ({ children, context }: DocsContainerProps & { children: ReactNode }) => (
        <DocsContainer context={context} theme={themes.light}>
          {children}
          <DocsContents />
        </DocsContainer>
      ),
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
