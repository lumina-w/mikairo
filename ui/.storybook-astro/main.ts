const config = {
  stories: ['./stories/*.stories.ts'],
  addons: ['@storybook/addon-docs', '@storybook/addon-a11y', '@storybook/addon-themes'],
  framework: {
    name: '@storybook-astro/framework',
    options: {},
  },
  core: { disableTelemetry: true },
};

export default config;
