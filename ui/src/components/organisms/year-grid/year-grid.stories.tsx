import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps } from 'react';
import { Text } from '@/components/atoms/text';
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

const hints: Record<YearGridState, string> = {
  locked: 'You can plan it from 28 June.',
  missed: '$300 of $500. Ended on 31 March.',
  open: '$600 of $1,000. Ends on 30 June.',
  reached: '$500 of $500. Ended on 31 March.',
};
const toCome = 'Still to come';

function row(
  title: string,
  cells: (YearGridState | null)[],
  { note, total = 0, values }: { note?: string; total?: number; values?: string[] } = {},
) {
  return {
    id: title,
    title,
    link: <RouterLink to="#objective" />,
    total,
    ...(note ? { note } : {}),
    cells: cells.map((state, index): YearGridCell | null =>
      state
        ? {
            state,
            detail: { hint: hints[state], onClick: () => undefined },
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
    shares: [80, 60, toCome, toCome],
    total: 45,
    rows: [
      row('Emergency fund', ['reached', 'open', 'locked', 'locked'], {
        note: 'On pace',
        total: 45,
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
    shares: ['Nothing expected', 20, 'Nothing expected', toCome],
    total: 10,
    rows: [
      row('Travel to the coast', [null, 'open', null, 'locked'], {
        total: 10,
        values: ['', 'The hotel booked', '', 'The trip done'],
      }),
    ],
  },
];

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Organisms/YearGrid',
  component: YearGrid,
  tags: ['beta'],
  args: {
    title: 'Objectives of 2027',
    description: 'What each objective expects in each quarter.',
    caption: 'Objectives of 2027 by quarter',
    collapseAllLabel: 'Collapse all',
    expandAllLabel: 'Expand all',
    legend: true,
    locale: 'en',
    total: 27,
    info: {
      label: 'How to read the year',
      content: <Text>Each percentage says how much of what was expected is done.</Text>,
    },
    shareInfo: ({ area, quarter }) => ({
      label: [area ?? 'All areas', quarter === undefined ? '2027' : names[quarter]].join(', '),
      hint: 'The average of its objectives.',
      onClick: () => undefined,
    }),
    areas,
    quarters: names.map((label, index) => ({
      label,
      shortLabel: `Q${index + 1}`,
      count: ['2 objectives', '3 objectives', '1 objective', '2 objectives'][index] ?? '',
      share: [80, 40, toCome, toCome][index] ?? toCome,
      current: index === 1,
      link: <RouterLink to={`#quarter-${index + 1}`} />,
    })),
    labels: {
      empty: 'Nothing expected',
      objective: 'Objective',
      share: 'Quarter total',
      states,
      total: 'Total',
    },
  },
  argTypes: { areas: { control: false }, info: { control: false }, quarters: { control: false } },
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
    total: 100,
    quarters: meta.args.quarters.map((quarter) => ({ ...quarter, current: false, share: 100 })),
    areas: [
      {
        key: 'money',
        label: 'Money',
        color: 'green',
        summary: '1 objective',
        shares: [100, 60, 100, 100],
        total: 100,
        rows: [row('Emergency fund', ['reached', 'missed', 'reached', 'reached'], { total: 100 })],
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
