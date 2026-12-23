import { render, screen, within } from '@testing-library/react';
import { Globe, User } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { Banner } from '@/components/molecules/banner';
import { ListRow } from '@/components/molecules/list-row';
import { ListSection } from '@/components/molecules/list-section';

function Profile(props: Partial<Parameters<typeof ListSection>[0]>) {
  return (
    <ListSection title="Profile" {...props}>
      <ListRow as="li" divider icon={User} title="Name" value="Valentina" />
      <ListRow as="li" divider icon={Globe} title="Language" value="Español" />
    </ListSection>
  );
}

describe('ListSection', () => {
  it('is a region named by its title (WCAG 1.3.1)', () => {
    render(<Profile />);
    expect(screen.getByRole('region', { name: 'Profile' })).toBeInTheDocument();
  });

  it('titles the group with an h2 by default and an h3 when nested (WCAG 2.4.6)', () => {
    const { rerender } = render(<Profile />);
    expect(screen.getByRole('heading', { level: 2, name: 'Profile' })).toBeInTheDocument();
    rerender(<Profile headingLevel="h3" />);
    expect(screen.getByRole('heading', { level: 3, name: 'Profile' })).toBeInTheDocument();
  });

  it('holds its rows in a list, so the count of rows is announced', () => {
    render(<Profile />);
    const list = screen.getByRole('list');
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
  });

  it('adds the footer under the rows only when given', () => {
    const { rerender } = render(<Profile />);
    expect(screen.queryByText('Your name shows in reports.')).toBeNull();
    rerender(<Profile footer="Your name shows in reports." />);
    const footer = screen.getByText('Your name shows in reports.');
    expect(screen.getByRole('list').compareDocumentPosition(footer)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it('puts the banner between the title and the rows', () => {
    render(
      <Profile
        banner={
          <Banner tone="info" title="Offline" dismissLabel="Dismiss" action={null}>
            You are offline.
          </Banner>
        }
      />,
    );
    const banner = screen.getByText('You are offline.');
    const heading = screen.getByRole('heading', { name: 'Profile' });
    expect(heading.compareDocumentPosition(banner)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(banner.compareDocumentPosition(screen.getByRole('list'))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it('takes layout classes on the section', () => {
    render(<Profile className="mt-6" />);
    expect(screen.getByRole('region', { name: 'Profile' })).toHaveClass('mt-6');
  });
});
