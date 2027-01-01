import { Card, InfoPopover, type InfoPopoverProps, Stack, Text } from '@mikairo/ui';
import { type ReactNode, useId } from 'react';

/** A titled card of the report: what it shows in one line and, behind its button, how it is read. */
export function ReportCard({
  title,
  description,
  info,
  heading = 'h2',
  children,
}: {
  title: string;
  description?: string;
  info?: InfoPopoverProps;
  heading?: 'h2' | 'h3';
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <Card as="section" aria-labelledby={titleId}>
      <Stack gap={3}>
        <Stack gap={1}>
          <Stack direction="horizontal" gap={1} align="center">
            <Text as={heading} id={titleId} variant="title">
              {title}
            </Text>
            {info ? <InfoPopover {...info} /> : null}
          </Stack>
          {description ? (
            <Text variant="bodySm" tone="muted">
              {description}
            </Text>
          ) : null}
        </Stack>
        {children}
      </Stack>
    </Card>
  );
}

/** A titled section of a part of the report, over its cards. */
export function ReportBlock({
  title,
  info,
  children,
}: {
  title: string;
  info?: InfoPopoverProps;
  children: ReactNode;
}) {
  return (
    <Stack as="section" gap={3}>
      <Stack direction="horizontal" gap={1} align="center">
        <Text as="h2" variant="heading3">
          {title}
        </Text>
        {info ? <InfoPopover {...info} /> : null}
      </Stack>
      {children}
    </Stack>
  );
}

/** An explanation in words, a paragraph each. */
export function GuideText({ lines }: { lines: readonly string[] }) {
  return (
    <Stack gap={2}>
      {lines.map((line) => (
        <Text key={line} variant="bodySm">
          {line}
        </Text>
      ))}
    </Stack>
  );
}
