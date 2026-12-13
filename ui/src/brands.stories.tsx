import type { Meta, StoryObj } from '@storybook/react-vite';
import { CalendarDays, Check, Flame, Search, Sparkles } from 'lucide-react';
import { MikairoIsotype, MikairoLogo } from './components/atoms/brand';
import { Icon } from './components/atoms/icon';
import favicon16 from './assets/pwa/favicon-16.png';
import favicon32 from './assets/pwa/favicon-32.png';
import favicon from './assets/pwa/favicon.svg';
import appleTouch from './assets/pwa/apple-touch-icon.png';
import icon192 from './assets/pwa/icon-192.png';
import icon512 from './assets/pwa/icon-512.png';
import { Modes, Usage } from '../.storybook/showcase';

const meta = {
  title: 'Foundations/Brands',
  parameters: {
    docs: {
      description: {
        component: 'Mikairo logo, isotype, application icons, and the approved Lucide icon set.',
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Logos: Story = {
  parameters: {
    docs: {
      description: {
        story: 'Choose the logo treatment that maintains contrast against its background.',
      },
    },
  },
  render: () => (
    <Modes>
      <Usage
        title="Logo and isotype"
        use="Use the full logo when space allows; use the isotype for compact navigation and app surfaces."
      >
        <div className="flex flex-wrap items-center gap-6">
          <MikairoLogo alt="Mikairo" width={150} />
          <MikairoIsotype alt="Mikairo" size={40} />
          <div className="rounded-xl bg-primary p-4">
            <MikairoLogo alt="Mikairo" variant="on-primary" width={150} />
          </div>
          <div className="rounded-xl bg-primary p-4">
            <MikairoIsotype alt="Mikairo" variant="on-primary" size={40} />
          </div>
        </div>
      </Usage>
    </Modes>
  ),
};

export const AppIcons: Story = {
  parameters: {
    docs: { description: { story: 'PWA and browser icon assets used by Mikairo installations.' } },
  },
  render: () => (
    <div className="flex flex-wrap items-end gap-8">
      {[
        ['favicon.svg', favicon, 40],
        ['favicon-16.png', favicon16, 40],
        ['favicon-32.png', favicon32, 40],
        ['apple-touch-icon.png', appleTouch, 76],
        ['icon-192.png', icon192, 96],
        ['icon-512.png', icon512, 128],
      ].map(([name, src, size]) => (
        <figure className="grid justify-items-center gap-2 text-xs text-muted" key={name}>
          <img
            alt={`Mikairo ${name}`}
            height={Number(size)}
            src={String(src)}
            width={Number(size)}
          />
          <figcaption>{name}</figcaption>
        </figure>
      ))}
    </div>
  ),
};

export const Icons: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Use Lucide React icons for interface actions and status; avoid inline hand-written SVG.',
      },
    },
  },
  render: () => (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
      {[
        ['CalendarDays', CalendarDays],
        ['Check', Check],
        ['Flame', Flame],
        ['Search', Search],
        ['Sparkles', Sparkles],
      ].map(([name, icon]) => {
        const IconComponent = icon as typeof CalendarDays;
        return (
          <li
            className="grid justify-items-center gap-2 rounded-xl border border-border bg-surface p-4 text-xs text-muted"
            key={String(name)}
          >
            <Icon icon={IconComponent} size="lg" />
            {String(name)}
          </li>
        );
      })}
    </ul>
  ),
};
