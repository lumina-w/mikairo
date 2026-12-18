import { join } from 'node:path';
import type { StorybookConfig } from '@storybook/react-vite';

const config: StorybookConfig = {
  stories: ['../src/**/*.mdx', '../src/**/*.stories.@(ts|tsx)'],
  staticDirs: [{ from: join(process.cwd(), 'src/brands/generated'), to: '/brands' }],
  addons: ['@storybook/addon-docs', '@storybook/addon-a11y', 'storybook-addon-pseudo-states'],
  framework: { name: '@storybook/react-vite', options: {} },
  core: {
    allowedHosts: ['ui.mikairo.localhost', 'localhost', '127.0.0.1'],
    disableTelemetry: true,
  },
};

export default config;
