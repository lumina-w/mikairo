import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { ArrowRight, Check } from 'lucide-react';
import { Button } from '@/components/atoms/button/button';
import { Banner } from '@/components/molecules/banner/banner';
import { FormField } from '@/components/molecules/form-field/form-field';
import { StepDialog, StepDialogFields } from '@/components/organisms/step-dialog';

const counter = (count: number, max: number) => `${String(count)} of ${String(max)}`;
const fields = (
  <>
    <StepDialogFields>
      <FormField
        label="Title"
        placeholder="Launch the online store"
        required
        maxLength={80}
        counterLabel={counter}
        errorMessages={{ valueMissing: 'Write a title.' }}
      />
      <FormField
        label="First step"
        placeholder="Choose the products"
        maxLength={80}
        counterLabel={counter}
        errorMessages={{}}
      />
    </StepDialogFields>
    <FormField
      label="Notes"
      type="multiline"
      placeholder="Optional"
      maxLength={2000}
      counterLabel={counter}
      errorMessages={{}}
    />
  </>
);

// A phone is as wide as the card gets below 768 px.
const phone: Decorator = (Story) => (
  <div className="w-full max-w-(--mk-size-dialog-sm)">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
// The previews render the card in place (`inline`): several modal dialogs cannot share one page.
const meta = {
  title: 'Organisms/StepDialog',
  component: StepDialog,
  tags: ['beta'],
  args: {
    open: true,
    inline: true,
    title: 'New goal',
    closeLabel: 'Close',
    progress: { name: 'Goal steps', label: 'Step 2 of 5: Goal', step: 2, total: 5 },
    back: { label: 'Back', onBack: () => undefined },
    onClose: () => undefined,
    onSubmit: (event) => event.preventDefault(),
    children: fields,
    actions: (
      <Button type="submit" icon={ArrowRight}>
        Next
      </Button>
    ),
  },
  argTypes: {
    actions: { control: false },
    banner: { control: false },
    children: { control: false },
  },
} satisfies Meta<typeof StepDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

/** A step with less to ask keeps the size of the card. */
export const Short: Story = {
  tags: ['!dev'],
  args: {
    children: (
      <FormField
        label="Title"
        placeholder="Launch the online store"
        required
        maxLength={80}
        counterLabel={counter}
        errorMessages={{ valueMissing: 'Write a title.' }}
      />
    ),
  },
};
export const Incomplete: Story = {
  tags: ['!dev'],
  args: {
    actions: (
      <Button type="submit" icon={ArrowRight} disabled disabledReason="Write a title first">
        Next
      </Button>
    ),
  },
};
export const FirstStep: Story = {
  tags: ['!dev'],
  args: {
    back: undefined,
    progress: { name: 'Goal steps', label: 'Step 1 of 5: Period', step: 1, total: 5 },
  },
};
export const Failed: Story = {
  tags: ['!dev'],
  args: {
    banner: (
      <Banner tone="error" title="Could not save" dismissLabel="Dismiss" action={null}>
        Try again in a moment.
      </Banner>
    ),
  },
};
export const Saving: Story = {
  tags: ['!dev'],
  args: {
    busy: true,
    closeDisabledReason: 'Saving the goal',
    actions: (
      <Button type="submit" icon={Check} loading loadingReason="Saving the goal">
        Save goal
      </Button>
    ),
  },
};
export const Phone: Story = { tags: ['!dev'], args: { inline: 'sheet' }, decorators: [phone] };
