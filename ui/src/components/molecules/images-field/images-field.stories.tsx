import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { ImagesField } from '@/components/molecules/images-field';

// Drawn pictures, so the stories need no file and no network.
const picture = (sky: string, land: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8" fill="${sky}"/><circle cx="6" cy="2" r="1" fill="white"/><path d="M0 8 3 4 5 6 6 5 8 8Z" fill="${land}"/></svg>`,
  )}`;

const inColumn: Decorator = (Story) => (
  <div className="w-full max-w-md">
    <Story />
  </div>
);

const lake = { id: 'lake', src: picture('skyblue', 'seagreen'), removeLabel: 'Remove image 1' };
const dusk = { id: 'dusk', src: picture('coral', 'indigo'), removeLabel: 'Remove image 2' };
const hill = { id: 'hill', src: picture('khaki', 'olive'), removeLabel: 'Remove image 3' };

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/ImagesField',
  component: ImagesField,
  tags: ['beta'],
  args: {
    label: 'Images',
    images: [lake],
    max: 3,
    maxReason: 'Up to three images',
    addLabel: 'Add image',
    help: 'The first one shows on the board.',
    onAdd: () => undefined,
    onRemove: () => undefined,
  },
  argTypes: { images: { control: false } },
  decorators: [inColumn],
} satisfies Meta<typeof ImagesField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Empty: Story = {
  tags: ['!dev'],
  args: { images: [] },
};

export const Full: Story = {
  tags: ['!dev'],
  args: { images: [lake, dusk, hill] },
};

export const Described: Story = {
  tags: ['!dev'],
  args: {
    images: [
      {
        ...lake,
        title: 'The lake',
        description: 'Where we want to spend the first week',
        editLabel: 'Describe image 1',
      },
      { ...dusk, editLabel: 'Describe image 2' },
    ],
    onEdit: () => undefined,
  },
};

export const MissingWords: Story = {
  tags: ['!dev'],
  args: {
    images: [{ ...lake, editLabel: 'Describe image 1', missing: 'Title and description missing' }],
    onEdit: () => undefined,
  },
};

const cover = { ...lake, removeLabel: 'Remove image' };
const single = {
  label: 'Cover image',
  layout: 'single',
  changeLabel: 'Change image',
  max: undefined,
  maxReason: undefined,
  help: 'JPG, PNG or WebP. Only you see it.',
} as const;

export const Single: Story = {
  tags: ['!dev'],
  args: { ...single, images: [cover] },
};

export const SingleEmpty: Story = {
  tags: ['!dev'],
  args: { ...single, images: [] },
};

export const Optional: Story = { tags: ['!dev'], args: { optionalLabel: '(optional)' } };
export const Loading: Story = {
  tags: ['!dev'],
  args: { loading: true, loadingReason: 'Preparing your image' },
};

export const WithError: Story = {
  tags: ['!dev'],
  args: { error: 'We could not read this image. Try another one.' },
};
