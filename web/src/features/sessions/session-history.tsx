import { ListRow, ListSection, Pagination, SelectField, Stack } from '@mikairo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink } from 'react-router';
import type { components } from '@/shared/api/schema.gen';
import { formatInstant } from '@/shared/lib/dates';

type FocusSession = components['schemas']['FocusSession'];

const PAGE_SIZE = 10;
const ALL = 'all';
const STATUSES = ['completed', 'interrupted'] as const;
type ClosedStatus = (typeof STATUSES)[number];

/**
 * The sessions of the days before today (flow 16), as every history of the app: rows, the latest
 * first, ten a page, with one filter. A row opens the summary of its session.
 */
export function SessionHistory({
  sessions,
  titleOf,
  timeZone,
}: {
  /** The closed sessions, the latest first. */
  sessions: readonly FocusSession[];
  titleOf: (habitId: string) => string;
  timeZone: string;
}) {
  const { t, i18n } = useTranslation('sessions');
  const locale = i18n.language;
  const [status, setStatus] = useState<ClosedStatus>();
  const [asked, setAsked] = useState(1);
  const shown = status ? sessions.filter((session) => session.status === status) : sessions;
  const pageCount = Math.ceil(shown.length / PAGE_SIZE);
  // A sync may take the last page away.
  const page = Math.max(1, Math.min(asked, pageCount));

  return (
    <Stack gap={4}>
      {sessions.length > 0 ? (
        <SelectField
          label={t('past.filter')}
          placeholder={t('past.all')}
          labels={{ empty: t('past.noOptions') }}
          options={[
            { value: ALL, label: t('past.all') },
            ...STATUSES.map((value) => ({ value, label: t(`past.status.${value}`) })),
          ]}
          value={status ?? ALL}
          onValueChange={(value) => {
            setStatus(STATUSES.find((item) => item === value));
            setAsked(1);
          }}
        />
      ) : null}
      <ListSection
        title={t('past.title')}
        {...(shown.length > 0 ? { footer: t('past.count', { count: shown.length }) } : {})}
      >
        {shown.length === 0 ? (
          <ListRow as="li" title={t(status ? 'past.none' : 'past.empty')} />
        ) : (
          shown.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((session) => (
            <ListRow
              key={session.id}
              as="li"
              divider
              control="chevron"
              title={titleOf(session.habit)}
              description={[
                formatInstant(session.started_at, timeZone, locale, {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                }),
                t(`list.status.${session.status}`),
                session.plan_progress_pct === null
                  ? t('list.noPlan')
                  : t('past.plan', { percent: Math.round(session.plan_progress_pct) }),
              ].join(' · ')}
              value={t('past.minutes', { minutes: Math.floor(session.focused_seconds / 60) })}
              asChild
            >
              <RouterLink to={`/sessions/${session.id}/summary`} />
            </ListRow>
          ))
        )}
      </ListSection>
      <Pagination
        label={t('past.pages.label')}
        page={page}
        pageCount={pageCount}
        onPageChange={setAsked}
        pageLabel={(number) => t('past.pages.page', { page: number })}
        status={t('past.pages.status', { page, total: pageCount })}
        previousLabel={t('past.pages.previous')}
        nextLabel={t('past.pages.next')}
        firstPageReason={t('past.pages.first')}
        lastPageReason={t('past.pages.last')}
      />
    </Stack>
  );
}
