import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { CalendarDays, Check, ChevronRight, Pencil, RefreshCw } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { Banner } from '@/components/molecules/banner';
import { RadioCardGroup } from '@/components/molecules/radio-card-group';
import { TreePicker } from '@/components/organisms/tree-picker';
import { SteppedFormTemplate } from '@/components/templates/stepped-form-template';

const tree = (
  <TreePicker
    legend="Where does this habit belong?"
    legendHidden
    labels={{
      backToAreas: 'Back to areas',
      backToCategories: 'Back to categories',
      build: 'Build',
      other: 'Other',
      quit: 'Quit',
    }}
    onOther={() => {}}
    areas={[
      {
        key: 'health',
        name: 'Health',
        description: 'Body, rest, food and movement.',
        categories: [
          {
            key: 'movement',
            name: 'Movement',
            subcategories: [{ id: 'walk', name: 'Walk', polarity: 'build' }],
          },
        ],
      },
      {
        key: 'mind',
        name: 'Mind',
        description: 'Learning, focus and calm.',
        categories: [
          {
            key: 'learning',
            name: 'Learning',
            subcategories: [{ id: 'reading', name: 'Reading', polarity: 'build' }],
          },
        ],
      },
    ]}
  />
);

const linkType = (
  <RadioCardGroup
    legend="How do you follow it?"
    legendHidden
    defaultValue="free"
    options={[
      {
        value: 'free',
        label: 'Free',
        description: 'You log it whenever you do it.',
        icon: Pencil,
      },
      {
        value: 'calendar',
        label: 'Calendar',
        description: 'It follows a series of your calendar.',
        icon: CalendarDays,
      },
    ]}
  />
);

const next = (
  <Button type="submit" icon={ChevronRight} fullWidth className="sm:w-auto">
    Next
  </Button>
);

/** A phone-wide page, short enough for a documentation preview. */
const phone: Decorator = (Story) => (
  <div className="w-80 p-4">
    <Story />
  </div>
);

/** A 1066 px wide page shown at 0.3 of its size, 320 px like the phone previews. */
const wide: Decorator = (Story) => (
  <div className="w-[1066px] overflow-hidden p-10" style={{ zoom: 0.3 }}>
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Templates/SteppedFormTemplate',
  component: SteppedFormTemplate,
  tags: ['beta'],
  args: {
    actions: next,
    children: tree,
    close: { label: 'Close the form', onClose: () => {} },
    onSubmit: (event) => event.preventDefault(),
    progress: { label: 'Step 1 of 7', name: 'Create a habit', step: 1, total: 7 },
    subtitle: 'Choose the area, the category and the subcategory it belongs to.',
    title: 'Place your habit',
  },
  argTypes: {
    actions: { control: false },
    banner: { control: false },
    children: { control: false },
  },
  decorators: [phone],
} satisfies Meta<typeof SteppedFormTemplate>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const MiddleStep: Story = {
  tags: ['!dev'],
  args: {
    back: { label: 'Back', onBack: () => {} },
    children: linkType,
    progress: { label: 'Step 3 of 7', name: 'Create a habit', step: 3, total: 7 },
    subtitle: 'Log it freely, or let a calendar series say when it is due.',
    title: 'Free or calendar',
  },
};

export const LastStep: Story = {
  tags: ['!dev'],
  args: {
    ...MiddleStep.args,
    actions: (
      <Button type="submit" icon={Check} fullWidth className="sm:w-auto">
        Create habit
      </Button>
    ),
    progress: { label: 'Step 7 of 7', name: 'Create a habit', step: 7, total: 7 },
    subtitle: 'Check the habit before you create it.',
    title: 'Review',
  },
};

export const Saving: Story = {
  tags: ['!dev'],
  args: {
    ...MiddleStep.args,
    actions: (
      <Button
        type="submit"
        icon={Check}
        loading
        loadingReason="Creating the habit"
        fullWidth
        className="sm:w-auto"
      >
        Create habit
      </Button>
    ),
    busy: true,
    progress: { label: 'Step 7 of 7', name: 'Create a habit', step: 7, total: 7 },
    title: 'Review',
  },
};

export const WithBanner: Story = {
  tags: ['!dev'],
  args: {
    ...MiddleStep.args,
    banner: (
      <Banner
        tone="error"
        title="We could not create the habit"
        dismissLabel="Dismiss"
        action={
          <Button variant="secondary" size="sm" icon={RefreshCw}>
            Try again
          </Button>
        }
      >
        Check your connection and try again. Nothing you filled in was lost.
      </Banner>
    ),
  },
};

export const Wide: Story = { tags: ['!dev'], args: { ...MiddleStep.args }, decorators: [wide] };
