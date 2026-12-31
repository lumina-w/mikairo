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

  it('asks the product for another image', () => {
    const onAdd = vi.fn();
    render(<ImagesField {...field} onAdd={onAdd} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add image' }));
    expect(onAdd).toHaveBeenCalledOnce();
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
});
