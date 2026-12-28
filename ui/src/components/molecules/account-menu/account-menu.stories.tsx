import type { Meta, StoryObj } from '@storybook/react-vite';
import { Settings, UserRound } from 'lucide-react';
import { fn } from 'storybook/test';
import { AccountMenu } from '@/components/molecules/account-menu';
import { LanguageSwitch } from '@/components/molecules/language-switch';
import { cn } from '@/lib/cn';
import type { ComponentProps } from 'react';

/** Stands in for the product's router link: it renders the anchor with the content the menu gives. */
function RouterLink({ to, children, ...rest }: ComponentProps<'a'> & { to: string }) {
  return (
    <a href={to} {...rest}>
      {children}
    </a>
  );
}

// A drawn portrait, so the stories need no file and no network.
const photo =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 8 8'%3E%3Crect width='8' height='8' fill='%23e8b04a'/%3E%3Ccircle cx='4' cy='3' r='1.6' fill='%23fff'/%3E%3Cellipse cx='4' cy='7.6' rx='3' ry='2.6' fill='%23fff'/%3E%3C/svg%3E";

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/AccountMenu',
  component: AccountMenu,
  tags: ['beta'],
  args: {
    label: 'Account of Ana Torres',
    name: 'Ana Torres',
    email: 'ana@example.com',
    links: [
      { icon: UserRound, label: 'My profile', link: <RouterLink to="#profile" /> },
      { icon: Settings, label: 'Settings', link: <RouterLink to="#settings" /> },
    ],
    signOut: { label: 'Sign out', onSelect: fn() },
    children: (
      <LanguageSwitch
        label="Language"
        languages={[
          { value: 'es', code: 'ES', name: 'Español' },
          { value: 'en', code: 'EN', name: 'English' },
        ]}
        defaultValue="en"
      />
    ),
    // Controlled, so every preview stays open: a click or the focus outside would close it.
    open: true,
    // The card clips the panel, so it keeps its side even near the edge of the window.
    avoidCollisions: false,
  },
  argTypes: {
    children: { control: false },
    links: { control: false },
    signOut: { control: false },
  },
  // The panel floats, so an open preview reserves its room below the trigger.
  decorators: [
    (Story, { args }) => (
      <div
        className={cn('flex w-full max-w-72', args.open ? 'justify-end pb-96' : 'justify-center')}
      >
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AccountMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithoutPreferences: Story = { tags: ['!dev'], args: { children: undefined } };
export const Photo: Story = { tags: ['!dev'], args: { photo } };
export const Closed: Story = { tags: ['!dev'], args: { open: false } };
export const Hover: Story = {
  tags: ['!dev'],
  args: { open: false },
  parameters: { pseudo: { hover: ['button'] } },
};
export const Focus: Story = {
  tags: ['!dev'],
  args: { open: false },
  parameters: { pseudo: { focusVisible: ['button'] } },
};
export const CurrentPage: Story = {
  tags: ['!dev'],
  args: {
    links: [
      { icon: UserRound, label: 'My profile', link: <RouterLink to="#profile" />, current: true },
      { icon: Settings, label: 'Settings', link: <RouterLink to="#settings" /> },
    ],
  },
};
