import { join } from 'node:path';
import type { StorybookConfig } from '@storybook/react-vite';

const config: StorybookConfig = {
  stories: ['../src/**/*.mdx', '../src/**/*.stories.@(ts|tsx)'],
  staticDirs: [{ from: join(process.cwd(), 'src/brands/generated'), to: '/brands' }],
  addons: ['@storybook/addon-docs', '@storybook/addon-a11y', 'storybook-addon-pseudo-states'],
  framework: { name: '@storybook/react-vite', options: {} },
  // react-docgen-typescript resolves the type unions of the props (an icon or a disabled reason
  // required only in some cases), which react-docgen reports as unknown or drops.
  typescript: {
    reactDocgen: 'react-docgen-typescript',
    reactDocgenTypescriptOptions: {
      propFilter: (prop) =>
        prop.name === 'children' || !prop.parent || !prop.parent.fileName.includes('node_modules'),
      shouldExtractLiteralValuesFromEnum: true,
      shouldRemoveUndefinedFromOptional: true,
    },
  },
  core: {
    allowedHosts: ['ui.mikairo.localhost', 'localhost', '127.0.0.1'],
    disableTelemetry: true,
  },
};

export default config;
