import { Disclosure, Stack, Text } from '@mikairo/ui';

/** How to read a view of Vision, closed until the person asks. */
export function ViewHelp({
  title,
  items,
}: {
  title: string;
  items: readonly { title: string; text: string }[];
}) {
  return (
    <Disclosure label={title} tone="info">
      <Stack as="ul" gap={4} columns={3}>
        {items.map((item) => (
          <Stack key={item.title} as="li" gap={1}>
            <Text as="p" variant="title">
              {item.title}
            </Text>
            <Text as="p" variant="bodySm" tone="muted">
              {item.text}
            </Text>
          </Stack>
        ))}
      </Stack>
    </Disclosure>
  );
}
