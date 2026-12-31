import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps } from 'react';
import {
  YearGrid,
  type YearGridArea,
  type YearGridCell,
  type YearGridState,
} from '@/components/organisms/year-grid';
import { DesktopFrame } from '@/foundations/desktop-frame';

/** Stands in for the product's router link: it takes `to` and renders an anchor. */
function RouterLink({ to, children, ...rest }: ComponentProps<'a'> & { to: string }) {
  return (
    <a href={to} {...rest}>
      {children}
    </a>
  );
}

const names = ['First quarter', 'Second quarter', 'Third quarter', 'Fourth quarter'];
const states: Record<YearGridState, string> = {
  locked: 'Pending',
  missed: 'Missed',
  open: 'In progress',
  reached: 'Reached',
};

function row(
  title: string,
  cells: (YearGridState | null)[],
  { half, note, values }: { half?: number; note?: string; values?: string[] } = {},
) {
  return {
    id: title,
    title,
    link: <RouterLink to="#objective" />,
    ...(note ? { note } : {}),
    cells: cells.map((state, index): YearGridCell | null =>
      state
        ? {
            state,
            halfYear: index === half,
            ...(values?.[index] ? { value: values[index] } : {}),
            label: [
              `${title}, ${names[index]?.toLowerCase()}`,
              [values?.[index], states[state].toLowerCase()].filter(Boolean).join(', '),
            ].join(': '),
          }
        : null,
    ),
  };
}

const areas: YearGridArea[] = [
  {
    key: 'money',
    label: 'Money',
    color: 'green',
    summary: '2 objectives',
    rows: [
      row('Emergency fund', ['reached', 'open', 'locked', 'locked'], {
        note: '45%, expected 40%',
        values: ['$500 of $500', '$1,000', '$1,500', '$2,000'],
      }),
      row('Pay the credit card', ['missed', 'open', null, null]),
    ],
  },
  {
    key: 'leisure',
    label: 'Leisure',
    color: 'orange',
    summary: '1 objective',
    rows: [row('Travel to the coast', [null, 'open', null, 'locked'], { half: 1 })],
  },
];

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Organisms/YearGrid',
  component: YearGrid,
  tags: ['beta'],
  args: {
    caption: 'Objectives of 2027 by quarter',
    areas,
    quarters: names.map((label, index) => ({
      label,
      shortLabel: `Q${index + 1}`,
      count: ['2', '3', '1', '2'][index] ?? '',
      current: index === 1,
      link: <RouterLink to={`#quarter-${index + 1}`} />,
    })),
    labels: {
      empty: 'No checkpoint',
      halfYear: 'Half-year',
      objective: 'Objective',
      states,
    },
  },
  argTypes: { areas: { control: false }, quarters: { control: false } },
} satisfies Meta<typeof YearGrid>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

const phone: Decorator = (Story) => (
  <div className="w-full max-w-80">
    <Story />
  </div>
);

export const Closed: Story = { tags: ['!dev'], args: { defaultOpenKeys: ['money'] } };

export const PastYear: Story = {
  tags: ['!dev'],
  args: {
    quarters: meta.args.quarters.map((quarter) => ({ ...quarter, current: false })),
    areas: [
      {
        key: 'money',
        label: 'Money',
        color: 'green',
        summary: '1 objective',
        rows: [row('Emergency fund', ['reached', 'missed', 'reached', 'reached'])],
      },
    ],
  },
};

export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['[data-area="money"] button'] } },
};

export const Narrow: Story = {
  tags: ['!dev'],
  args: { defaultOpenKeys: ['money'] },
  decorators: [phone],
};

export const NarrowHalfYear: Story = {
  tags: ['!dev'],
  args: { defaultOpenKeys: ['leisure'] },
  decorators: [phone],
};

/** The content column of the shared 1280 px screen. */
export const Desktop: Story = {
  tags: ['!dev'],
  decorators: [
    (Story) => (
      <DesktopFrame height="auto">
        <div className="p-8">
          <Story />
        </div>
      </DesktopFrame>
    ),
  ],
};
