import type { Meta, StoryObj } from '@storybook/react-vite';
import { CalendarCheck, Flag, LogIn, RefreshCw } from 'lucide-react';
import { Button } from '@/components/atoms/button/button';
import { ErrorTemplate } from '@/components/templates/error-template';
import { deviceFrame } from '@/foundations/desktop-frame';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Templates/ErrorTemplate',
  component: ErrorTemplate,
  tags: ['beta'],
  args: {
    productName: 'Mi Kairo',
    code: '404',
    title: 'Page not found',
    body: 'The link may be old, or the page moved. Your habits and logs are safe.',
    actions: (
      <Button icon={CalendarCheck} fullWidth>
        Go to Today
      </Button>
    ),
    className: 'h-full',
  },
  argTypes: { actions: { control: false } },
  decorators: [deviceFrame('h-160 w-90 overflow-hidden border border-border')],
} satisfies Meta<typeof ErrorTemplate>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const GeneralError: Story = {
  name: 'General error',
  tags: ['!dev'],
  args: {
    tone: 'streak',
    code: 'Oops!',
    title: 'Something went wrong',
    body: 'We could not load this screen. Reload it; if it happens again, tell us.',
    actions: (
      <>
        <Button icon={RefreshCw} fullWidth>
          Reload
        </Button>
        <Button variant="secondary" icon={Flag} fullWidth>
          Report the problem
        </Button>
      </>
    ),
    reference: 'Error 500 · ref 7F3A',
  },
};

export const SessionExpired: Story = {
  name: 'Session expired',
  tags: ['!dev'],
  args: {
    code: '401',
    title: 'Your session ended',
    body: 'For your security we signed you out after a while away. Sign in to pick up where you left off.',
    actions: (
      <Button icon={LogIn} fullWidth>
        Sign in
      </Button>
    ),
  },
};

// A 1280 px wide screen, scaled to the width of the docs column.
export const Desktop: Story = { tags: ['!dev'], parameters: { desktop: true } };

export const DesktopGeneralError: Story = {
  name: 'Desktop general error',
  tags: ['!dev'],
  parameters: { desktop: true },
  args: GeneralError.args,
};
