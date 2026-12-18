import type { Preview } from '@storybook/react-vite';
import { themes } from 'storybook/theming';
import '../src/styles/index.css';
import './docs.css';

// The documentation is shown only in the default (light) theme, whatever the OS preference.
document.documentElement.setAttribute('data-theme', 'light');

const preview: Preview = {
  parameters: {
    layout: 'padded',
    a11y: { test: 'error' },
    docs: { theme: themes.light },
    options: {
      storySort: {
        method: 'alphabetical',
        order: ['Guides', 'Foundations', 'Atoms', 'Molecules', 'Organisms', 'Templates'],
      },
    },
  },
  decorators: [
    (Story) => (
      <div className="bg-bg p-4 text-fg">
        <Story />
      </div>
    ),
  ],
};

export default preview;
