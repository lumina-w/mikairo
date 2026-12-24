import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { fn, userEvent, within } from 'storybook/test';
import { Calendar, type CalendarProps } from '@/components/molecules/calendar';

/** Keeps the picked day, so the preview answers clicks like a product would. */
function PickedCalendar({ onSelect, value, ...props }: CalendarProps) {
  const [picked, setPicked] = useState(value);
  return (
    <Calendar
      {...props}
      value={picked}
      onSelect={(day) => {
        setPicked(day);
        onSelect(day);
      }}
    />
  );
}

// The views below open by clicks, and every Calendar moves the focus to its cell, which scrolls
// the docs page. The previews run at once, so the scroll of the first is kept for the last.
let opening = 0;
let kept = { x: 0, y: 0 };

/**
 * Opens the months view, and the years view with a second click, the way a person does. The page
 * keeps its scroll and no cell keeps the focus, so a docs page does not jump to the preview.
 */
async function openView(canvasElement: HTMLElement, clicks: number) {
  const document = canvasElement.ownerDocument;
  const view = document.defaultView ?? window;
  if (opening === 0) kept = { x: view.scrollX, y: view.scrollY };
  opening += 1;
  try {
    for (let click = 0; click < clicks; click += 1)
      await userEvent.click(
        await within(canvasElement).findByRole('button', { name: /Choose a (month|year)/ }),
      );
    await new Promise((resolve) =>
      view.requestAnimationFrame(() => view.requestAnimationFrame(resolve)),
    );
  } finally {
    opening -= 1;
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && focused.hasAttribute('data-focus-target')) focused.blur();
    if (opening === 0) view.scrollTo(kept.x, kept.y);
  }
}

const labels = {
  chooseMonth: 'Choose a month',
  chooseYear: 'Choose a year',
  previousMonth: 'Previous month',
  nextMonth: 'Next month',
  previousYear: 'Previous year',
  nextYear: 'Next year',
  previousYears: 'Previous years',
  nextYears: 'Next years',
  today: 'Today',
  clear: 'Clear',
};

// The panel a FormField opens. Typed on its own: inferred inline, the union of the Calendar's
// props collapses the story args to never.
const inPanel: Decorator = (Story) => (
  <div className="flex justify-center">
    <div className="rounded-card border border-border bg-surface-elevated p-3 shadow-float">
      <Story />
    </div>
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/Calendar',
  component: Calendar,
  tags: ['beta'],
  args: {
    labels,
    locale: 'en',
    today: '2026-12-19',
    value: '2026-12-22',
    onSelect: fn(),
  },
  render: (args) => <PickedCalendar {...args} />,
  decorators: [inPanel],
} satisfies Meta<typeof Calendar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Empty: Story = { tags: ['!dev'], args: { value: '' } };
export const Range: Story = {
  tags: ['!dev'],
  args: {
    value: '',
    min: '2026-12-14',
    max: '2027-01-10',
    outOfRangeReason: 'Pick a date between December 14 and January 10',
  },
};
export const SundayStart: Story = { tags: ['!dev'], args: { weekStartDay: 6 } };
export const Spanish: Story = {
  tags: ['!dev'],
  args: {
    locale: 'es',
    labels: {
      chooseMonth: 'Elegir mes',
      chooseYear: 'Elegir año',
      previousMonth: 'Mes anterior',
      nextMonth: 'Mes siguiente',
      previousYear: 'Año anterior',
      nextYear: 'Año siguiente',
      previousYears: 'Años anteriores',
      nextYears: 'Años siguientes',
      today: 'Hoy',
      clear: 'Borrar',
    },
  },
};
export const WithoutActions: Story = {
  tags: ['!dev'],
  args: { labels: { ...labels, today: undefined, clear: undefined } },
};

// December 2026 starts on a Tuesday, so the third cell of the second week is Wednesday the 9th.
export const DayHover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['tbody tr:nth-child(2) td:nth-child(3) button'] } },
};
export const DayFocus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['button[data-selected]'] } },
};
export const TodayOutOfRange: Story = {
  tags: ['!dev'],
  args: { value: '', max: '2026-12-10', outOfRangeReason: 'Pick a date up to December 10' },
};
export const MonthsView: Story = {
  tags: ['!dev'],
  parameters: { docs: { story: { autoplay: true } } },
  play: ({ canvasElement }) => openView(canvasElement, 1),
};
export const YearsView: Story = {
  tags: ['!dev'],
  parameters: { docs: { story: { autoplay: true } } },
  play: ({ canvasElement }) => openView(canvasElement, 2),
};
