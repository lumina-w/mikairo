import type { Meta, StoryObj } from '@storybook/react-vite';
import { LanguageSwitch } from '@/components/molecules/language-switch';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/LanguageSwitch',
  component: LanguageSwitch,
  tags: ['beta'],
  args: {
    label: 'Language',
    defaultValue: 'es',
    languages: [
      { value: 'es', name: 'Español', code: 'ES' },
      { value: 'en', name: 'English', code: 'EN' },
    ],
    onChange: () => undefined,
  },
  argTypes: { languages: { control: false } },
} satisfies Meta<typeof LanguageSwitch>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const English: Story = { tags: ['!dev'], args: { defaultValue: 'en' } };
export const Codes: Story = {
  tags: ['!dev'],
  args: { display: 'code', hideLabel: true, size: 'sm' },
};
export const CodesEnglish: Story = {
  tags: ['!dev'],
  args: { display: 'code', hideLabel: true, size: 'sm', defaultValue: 'en' },
};
export const Small: Story = { tags: ['!dev'], args: { size: 'sm' } };
export const FullWidth: Story = {
  tags: ['!dev'],
  args: { fullWidth: true },
  decorators: [
    (Story) => (
      <div className="w-full max-w-80">
        <Story />
      </div>
    ),
  ],
};
export const Hover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['button[value="en"]'] } },
};
export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['button[data-state="checked"]'] } },
};
