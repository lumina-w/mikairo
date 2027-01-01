import { fireEvent, render, screen, within } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { ImagesField, type ImagesFieldImage } from '@/components/molecules/images-field';

const image = (index: number): ImagesFieldImage => ({
  id: `image-${index}`,
  src: `/image-${index}.jpg`,
  removeLabel: `Remove image ${index}`,
});

const field = {
  label: 'Images',
  images: [image(1), image(2)],
  max: 3,
  maxReason: 'Up to three images',
  addLabel: 'Add image',
  onAdd: () => undefined,
  onRemove: () => undefined,
};

describe('ImagesField', () => {
  it('renders on the server with its images', () => {
    const html = renderToStaticMarkup(<ImagesField {...field} />);
    expect(html).toContain('src="/image-1.jpg"');
    expect(html).toContain('Add image');
  });

  it('groups its images and buttons under its label, with its help (WCAG 1.3.1)', () => {
    render(<ImagesField {...field} help="The first one shows on the board." />);
    const group = screen.getByRole('group', { name: 'Images' });
    expect(group).toHaveAccessibleDescription('The first one shows on the board.');
    expect(within(group).getAllByRole('listitem')).toHaveLength(2);
  });

  it('says in its name that it is optional (WCAG 3.3.2)', () => {
    render(<ImagesField {...field} optionalLabel="(optional)" />);
    expect(screen.getByRole('group', { name: 'Images (optional)' })).toBeInTheDocument();
  });

  it('names each button that takes an image out (WCAG 4.1.2)', () => {
    const onRemove = vi.fn();
    render(<ImagesField {...field} onRemove={onRemove} />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove image 2' }));
    expect(onRemove).toHaveBeenCalledExactlyOnceWith('image-2');
  });

  it('shows the words of an image and lets the person edit them', () => {
    const onEdit = vi.fn();
    const described = {
      ...image(1),
      title: 'My guitar',
      description: 'The one I tried',
      editLabel: 'Describe image 1',
    };
    const { rerender } = render(<ImagesField {...field} images={[described]} onEdit={onEdit} />);
    expect(screen.getByRole('listitem')).toHaveTextContent('My guitarThe one I tried');
    fireEvent.click(screen.getByRole('button', { name: 'Describe image 1' }));
    expect(onEdit).toHaveBeenCalledExactlyOnceWith('image-1');
    rerender(<ImagesField {...field} images={[described]} onEdit={onEdit} readOnly />);
    expect(screen.getByText('My guitar')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('says in words which image lacks its title or description (WCAG 1.4.1)', () => {
    const missing = 'Title and description missing';
    render(
      <ImagesField
        {...field}
        images={[
          { ...image(1), missing },
          { ...image(2), title: 'My guitar' },
        ]}
      />,
    );
    const [first, second] = screen.getAllByRole('listitem');
    expect(first).toHaveTextContent(missing);
    expect(second).not.toHaveTextContent(missing);
  });

  it('lays described images in one, two and three columns with its width', () => {
    const { rerender } = render(<ImagesField {...field} onEdit={() => undefined} />);
    // Its own container: the page around it may have none.
    expect(screen.getByRole('list').parentElement).toHaveClass('@container');
    expect(screen.getByRole('list')).toHaveClass(
      'grid-cols-1',
      '@regular:grid-cols-2',
      '@tablet:grid-cols-3',
    );
    rerender(<ImagesField {...field} />);
    expect(screen.getByRole('list')).toHaveClass('grid-cols-3');
  });

  it('asks the product for another image', () => {
    const onAdd = vi.fn();
    render(<ImagesField {...field} onAdd={onAdd} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add image' }));
    expect(onAdd).toHaveBeenCalledOnce();
  });

  it('crops every image to 16 by 9, with or without words', () => {
    const { container } = render(
      <ImagesField {...field} images={[image(1), { ...image(2), title: 'My guitar' }]} />,
    );
    for (const picture of container.querySelectorAll('img'))
      expect(picture).toHaveClass('aspect-video');
  });

  it('shows no list while it holds no image', () => {
    render(<ImagesField {...field} images={[]} />);
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('blocks the button that adds once it is full, with the reason', () => {
    const onAdd = vi.fn();
    render(<ImagesField {...field} images={[image(1), image(2), image(3)]} onAdd={onAdd} />);
    const add = screen.getByRole('button', { name: 'Add image' });
    expect(add).toHaveAttribute('aria-disabled', 'true');
    expect(add).toHaveAccessibleDescription('Up to three images');
    fireEvent.click(add);
    expect(onAdd).not.toHaveBeenCalled();
  });

  it('ignores the button that adds while an image is being read', () => {
    const onAdd = vi.fn();
    render(<ImagesField {...field} onAdd={onAdd} loading loadingReason="Preparing your image" />);
    const add = screen.getByRole('button', { name: /Add image/ });
    expect(add).toHaveAttribute('aria-busy', 'true');
    fireEvent.click(add);
    expect(onAdd).not.toHaveBeenCalled();
  });

  it('says what is wrong in words in place of the help (WCAG 3.3.1)', () => {
    render(<ImagesField {...field} help="Help" error="We could not read this image" />);
    expect(screen.getByRole('group')).toHaveAccessibleDescription('We could not read this image');
    expect(screen.queryByText('Help')).not.toBeInTheDocument();
  });

  describe('with one large image (single)', () => {
    const cover = {
      label: 'Cover image',
      layout: 'single',
      addLabel: 'Add image',
      changeLabel: 'Change image',
      images: [{ ...image(1), removeLabel: 'Remove image' }],
      onAdd: () => undefined,
      onRemove: () => undefined,
    } as const;

    it('removes it at the left and changes it in one step at the right', () => {
      const onAdd = vi.fn();
      const onRemove = vi.fn();
      const { container } = render(<ImagesField {...cover} onAdd={onAdd} onRemove={onRemove} />);
      expect(container.querySelector('[data-part="frame"] img')).toHaveClass('object-cover');
      const buttons = screen.getAllByRole('button');
      expect(buttons.map((button) => button.textContent)).toEqual(['Remove image', 'Change image']);
      fireEvent.click(screen.getByRole('button', { name: 'Remove image' }));
      expect(onRemove).toHaveBeenCalledExactlyOnceWith('image-1');
      fireEvent.click(screen.getByRole('button', { name: 'Change image' }));
      expect(onAdd).toHaveBeenCalledOnce();
    });

    it('keeps the frame without an image, with the button that adds inside', () => {
      const { container } = render(<ImagesField {...cover} images={[]} />);
      const frame = container.querySelector('[data-part="frame"]');
      expect(frame).toHaveClass('aspect-video');
      expect(frame).toContainElement(screen.getByRole('button', { name: 'Add image' }));
      expect(screen.getAllByRole('button')).toHaveLength(1);
    });

    it('blocks both buttons while an image is being read', () => {
      const onRemove = vi.fn();
      render(<ImagesField {...cover} onRemove={onRemove} loading loadingReason="Preparing" />);
      fireEvent.click(screen.getByRole('button', { name: /Remove image/ }));
      expect(onRemove).not.toHaveBeenCalled();
      expect(screen.getByRole('button', { name: /Change image/ })).toHaveAttribute(
        'aria-busy',
        'true',
      );
    });

    it('only shows the image when it is read only', () => {
      const { container } = render(<ImagesField {...cover} readOnly />);
      expect(container.querySelector('img')).toBeInTheDocument();
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });
  });
});
