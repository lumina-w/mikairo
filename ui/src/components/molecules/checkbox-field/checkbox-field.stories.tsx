import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { Link } from '@/components/atoms/link';
import { CheckboxField } from '@/components/molecules/checkbox-field';
import { cn } from '@/lib/cn';

const terms = (
  <>
    I accept the <Link href="#terms">terms</Link> and the{' '}
    <Link href="#privacy">privacy policy</Link>
  </>
);

// A typed decorator: an inline one would make Storybook infer the union props as never. The end
// padding mirrors the invisible start of the checkbox's 44 px hit area, and the bottom one its
// invisible top when a message sits under the label, so the field shows centered.
const narrow: Decorator = (Story, { args }) => (
  <div
    className={cn(
      'w-max max-w-full pe-[0.6875rem]',
      Boolean(args.helper || args.error) && 'pb-[0.625rem]',
    )}
  >
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/CheckboxField',
  component: CheckboxField,
  tags: ['beta'],
  args: { children: terms, name: 'terms' },
  argTypes: { children: { control: false } },
  decorators: [narrow],
} satisfies Meta<typeof CheckboxField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Checked: Story = { tags: ['!dev'], args: { defaultChecked: true } };
export const WithHelper: Story = {
  tags: ['!dev'],
  args: {
    children: 'Remember this device',
    name: 'remember',
    helper: 'Skip the sign-in for 30 days on this device',
  },
};
export const Invalid: Story = {
  tags: ['!dev'],
  args: { error: 'Accept the terms to create your account' },
};
export const Disabled: Story = {
  tags: ['!dev'],
  args: {
    children: 'Remember this device',
    name: 'remember',
    disabled: true,
    disabledReason: 'Your organization signs you out every day',
  },
};
export const Plain: Story = {
  tags: ['!dev'],
  args: { children: 'Remember this device', name: 'remember' },
};
export const Hover: Story = { tags: ['!dev'], parameters: { pseudo: { hover: ['input'] } } };
export const Focus: Story = { tags: ['!dev'], parameters: { pseudo: { focusVisible: ['input'] } } };
export const DisabledChecked: Story = {
  tags: ['!dev'],
  args: { ...Disabled.args, defaultChecked: true },
};
export const Required: Story = {
  tags: ['!dev'],
  args: { required: true, requiredMessage: 'Accept the terms to create your account' },
};
