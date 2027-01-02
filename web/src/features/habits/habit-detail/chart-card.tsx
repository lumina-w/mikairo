import { Card, Stack, Text } from '@mikairo/ui';
import { type ReactNode, useId } from 'react';

/** A chart with its name and, under it, what it shows. */
export function ChartCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <Card as="section" aria-labelledby={titleId}>
      <Stack gap={3}>
        <Stack gap={1}>
          <Text as="h2" id={titleId} variant="title">
            {title}
          </Text>
          <Text as="p" tone="muted" variant="bodySm">
            {description}
          </Text>
        </Stack>
        {children}
      </Stack>
    </Card>
  );
}
