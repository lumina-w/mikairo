import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PhotoField, type PhotoFieldProps } from '@/components/molecules/photo-field';

const base = {
  label: 'Photo',
  name: 'Ana Torres',
  chooseLabel: 'Add photo',
  removeLabel: 'Remove photo',
  help: 'Only you see it.',
  onChoose: () => undefined,
} satisfies PhotoFieldProps;

describe('PhotoField', () => {
  it('is a group named by its label and described by its help (WCAG 1.3.1)', () => {
    render(<PhotoField {...base} />);
    expect(screen.getByRole('group', { name: 'Photo' })).toHaveAccessibleDescription(
      'Only you see it.',
    );
    expect(screen.getByText('AT')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove photo' })).not.toBeInTheDocument();
  });

  it('removes and then chooses from the keyboard (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const onChoose = vi.fn();
    const onRemove = vi.fn();
    const { container } = render(
      <PhotoField {...base} photo="/me.jpg" onChoose={onChoose} onRemove={onRemove} />,
    );
    expect(container.querySelector('img')).toHaveAttribute('src', '/me.jpg');
    await user.tab();
    await user.keyboard('{Enter}');
    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(onChoose).not.toHaveBeenCalled();
    await user.tab();
    await user.keyboard('{Enter}');
    expect(onChoose).toHaveBeenCalledTimes(1);
  });

  it('says what is wrong with the file in place of the help (WCAG 3.3.1)', () => {
    render(<PhotoField {...base} error="We could not read this image." />);
    expect(screen.getByRole('alert')).toHaveTextContent('We could not read this image.');
    expect(screen.getByRole('group')).toHaveAccessibleDescription('We could not read this image.');
    expect(screen.queryByText('Only you see it.')).not.toBeInTheDocument();
  });

  it('does nothing while a photo is being read', async () => {
    const user = userEvent.setup();
    const onChoose = vi.fn();
    const onRemove = vi.fn();
    render(
      <PhotoField
        {...base}
        onChoose={onChoose}
        onRemove={onRemove}
        loading
        loadingReason="Preparing your photo"
      />,
    );
    expect(screen.getByRole('button', { name: 'Add photo' })).toHaveAttribute('aria-busy', 'true');
    await user.click(screen.getByRole('button', { name: 'Add photo' }));
    await user.click(screen.getByRole('button', { name: 'Remove photo' }));
    expect(onChoose).not.toHaveBeenCalled();
    expect(onRemove).not.toHaveBeenCalled();
  });
});
