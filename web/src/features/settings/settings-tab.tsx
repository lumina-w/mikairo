import { Stack, Text } from '@mikairo/ui';
import { type ReactNode, useId } from 'react';

/** The content of one tab of Settings under its name, with its one main action beside it. */
export function SettingsTab({
  action,
  children,
  description,
  title,
}: {
  action?: ReactNode;
  children: ReactNode;
  description: string;
  title: string;
}) {
  const titleId = useId();
  return (
    <Stack as="section" gap={6} aria-labelledby={titleId}>
      <Stack direction="horizontal" justify="between" align="center" gap={3} wrap>
        <Stack gap={1}>
          <Text as="h2" id={titleId} variant="heading2">
            {title}
          </Text>
          <Text as="p" variant="bodySm" tone="muted">
            {description}
          </Text>
        </Stack>
        {action}
      </Stack>
      {children}
    </Stack>
  );
}
