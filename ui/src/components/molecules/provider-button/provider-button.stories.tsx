import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { ProviderButton } from '@/components/molecules/provider-button';

// A typed decorator: an inline one would make Storybook infer the union props as never.
const formColumn: Decorator = (Story) => (
  <div className="w-full max-w-80">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/ProviderButton',
  component: ProviderButton,
  tags: ['beta'],
  args: { children: 'Continue with Google', provider: 'google' },
} satisfies Meta<typeof ProviderButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Spanish: Story = {
  tags: ['!dev'],
  args: { children: 'Continuar con Google' },
};
export const FullWidth: Story = {
  tags: ['!dev'],
  decorators: [formColumn],
};
export const Hover: Story = { tags: ['!dev'], parameters: { pseudo: { hover: ['button'] } } };
export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['button'] } },
};
export const Active: Story = { tags: ['!dev'], parameters: { pseudo: { active: ['button'] } } };
export const Small: Story = { tags: ['!dev'], args: { size: 'sm' } };
export const Large: Story = { tags: ['!dev'], args: { size: 'lg' } };
export const Loading: Story = {
  tags: ['!dev'],
  args: { loading: true, loadingReason: 'Opening Google sign-in' },
};
export const Disabled: Story = {
  tags: ['!dev'],
  args: { disabled: true, disabledReason: 'Accept the terms to continue' },
};
