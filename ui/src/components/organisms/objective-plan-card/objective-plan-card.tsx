import { TriangleAlert, type LucideIcon } from 'lucide-react';
import { cloneElement, type ReactElement } from 'react';
import { Card } from '@/components/atoms/card/card';
import { CategoryDot, type CategoryColor } from '@/components/atoms/category-dot/category-dot';
import { StatusPill, type StatusPillTone } from '@/components/atoms/status-pill/status-pill';
import { Text } from '@/components/atoms/text/text';
import { ListRow } from '@/components/molecules/list-row/list-row';
import { cn } from '@/lib/cn';

export type ObjectivePlanCardElement = 'div' | 'li';
export type ObjectivePlanCardHeadingLevel = 2 | 3;

/** One plan of the objective, which opens its own page. */
export interface ObjectivePlanCardLine {
  /** What needs a look, such as "2 late", marked with an icon beside the detail. */
  alert?: string;
  /** How far it is, such as "3 of 5 done". */
  detail: string;
  /** The icon of the kind of plan, such as `ListChecks` for tasks. */
  icon: LucideIcon;
  /** Unique in its group, such as `tasks`. */
  id: string;
  /** The kind of plan, such as "Tasks". */
  label: string;
  /** The router link or the anchor that opens the plan; the row gives it its content. */
  link: ReactElement;
}

/** The state of a checkpoint in words, with its icon. */
export interface ObjectivePlanCardStatus {
  icon: LucideIcon;
  label: string;
  tone?: StatusPillTone;
}

/** A checkpoint of the quarter with its plans, or the plans that hang from the objective itself. */
export interface ObjectivePlanCardGroup {
  /** What the checkpoint expects, such as "$600,000 or more". */
  expected?: string;
  /** The key of the group, such as the id of the checkpoint. */
  id: string;
  /** Its plans, in their order. */
  lines: readonly ObjectivePlanCardLine[];
  /** What a group without plans says, such as "Nothing planned yet". */
  emptyLabel?: string;
  /** The period in words, such as "First quarter"; left out for the plans of the objective. */
  period?: string;
  /** The state of the checkpoint. */
  status?: ObjectivePlanCardStatus;
}

export interface ObjectivePlanCardProps {
  /** `li` inside a list (`ul`) of objectives, `div` elsewhere. */
  as?: ObjectivePlanCardElement;
  /** The area of the objective: its colour and its name. */
  area: { color: CategoryColor; name: string };
  /** Extra classes for layout, such as a margin; never to restyle the card. */
  className?: string;
  /** The checkpoints of the quarter and, at the end, what hangs from the objective. */
  groups: readonly ObjectivePlanCardGroup[];
  /** The heading level of the title, from its place in the page; 3 by default. */
  headingLevel?: ObjectivePlanCardHeadingLevel;
  /** The router link or the anchor that opens the objective; it takes the title as its text. */
  link: ReactElement<{ className?: string; children?: string }>;
  /** The progress and the pace in words, such as "25% done, 11% expected". */
  progressText: string;
  /** The title of the objective, as the person wrote it. */
  title: string;
}

/**
 * Everything an objective has in a quarter: its checkpoints and, under each one, a row per plan
 * that opens it. It only shows and leads; nothing is edited here.
 */
export function ObjectivePlanCard({
  as = 'div',
  area,
  className,
  groups,
  headingLevel = 3,
  link,
  progressText,
  title,
}: ObjectivePlanCardProps) {
  return (
    <Card as={as} padding="sm" className={cn('min-w-0 list-none', className)}>
      <div className="flex flex-col gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="flex items-center gap-2">
            <CategoryDot color={area.color} />
            <Text as="span" variant="caption" tone="muted">
              {area.name}
            </Text>
          </span>
          <Text as={`h${headingLevel}`} variant="title" className="break-words">
            {cloneElement(link, {
              className: 'text-fg no-underline hover:underline',
              children: title,
            })}
          </Text>
          <Text as="span" variant="caption" tone="muted" className="tabular-nums">
            {progressText}
          </Text>
        </div>
        {groups.map((group) => (
          <div key={group.id} data-part="group" className="flex min-w-0 flex-col gap-1">
            {group.period && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Text as="span" variant="label">
                  {group.period}
                </Text>
                {group.status && (
                  <StatusPill icon={group.status.icon} tone={group.status.tone}>
                    {group.status.label}
                  </StatusPill>
                )}
              </div>
            )}
            {group.expected && (
              <Text as="span" variant="bodySm" className="break-words tabular-nums">
                {group.expected}
              </Text>
            )}
            {group.lines.length > 0 ? (
              <ul aria-label={group.period ?? title} className="m-0 list-none p-0">
                {group.lines.map((line) => (
                  <ListRow
                    key={line.id}
                    as="li"
                    divider
                    icon={line.icon}
                    title={line.label}
                    description={line.detail}
                    control="chevron"
                    asChild
                    {...(line.alert
                      ? {
                          trailing: (
                            <StatusPill icon={TriangleAlert} tone="warning">
                              {line.alert}
                            </StatusPill>
                          ),
                        }
                      : {})}
                  >
                    {line.link}
                  </ListRow>
                ))}
              </ul>
            ) : (
              group.emptyLabel && (
                <Text as="span" variant="bodySm" tone="muted">
                  {group.emptyLabel}
                </Text>
              )
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}
