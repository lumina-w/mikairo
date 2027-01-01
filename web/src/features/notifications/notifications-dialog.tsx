import {
  Banner,
  Button,
  type ButtonLoadingProps,
  Dialog,
  EmptyState,
  Menu,
  NoticeRow,
  type NoticeRowReadProps,
  Pagination,
  Stack,
  Text,
} from '@mikairo/ui';
import { CalendarCheck, Check, CheckCheck, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { PageLoader } from '@/app/layout/page-loader';
import { useMe } from '@/features/account/use-me';
import { NoticeDetailDialog } from '@/features/notifications/notice-detail-dialog';
import { mark } from '@/features/notifications/notice-marks';
import { textOf, useNoticeWords } from '@/features/notifications/use-notice-words';
import {
  type AppNotification,
  KIND_OF,
  NOTICE_KINDS,
  type NoticeKind,
  noticePayload,
  useLocalNotices,
} from '@/features/notifications/use-notifications';
import { useOnline } from '@/shared/hooks/use-online';
import { deviceTimeZone } from '@/shared/lib/dates';

const PAGE_SIZE = 6;

/**
 * Notifications over any page (flow 18, decision 9): the history in pages, newest first, by kind,
 * read from the device so it opens offline. A notice opens its detail in a second dialog and is
 * then read, offline too (flow 20, decision 5); a limit proposal waits for its answer.
 */
export function NotificationsDialog({ onClose }: { onClose: () => void }) {
  const { t, i18n } = useTranslation(['settings', 'report']);
  const online = useOnline();
  const navigate = useNavigate();
  const me = useMe();
  const timeZone = me.data?.timezone ?? deviceTimeZone();
  const notices = useLocalNotices();
  const words = useNoticeWords(timeZone);
  const [kind, setKind] = useState<NoticeKind>();
  const [asked, setAsked] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const [readingAll, setReadingAll] = useState(false);

  const unread = notices?.filter((notice) => notice.read_at === null) ?? [];
  const shown = notices?.filter((notice) => !kind || KIND_OF[notice.type] === kind) ?? [];
  const pageCount = Math.ceil(shown.length / PAGE_SIZE);
  // A notice deleted by a sync may take the last page away.
  const page = Math.max(1, Math.min(asked, pageCount));
  const opened = notices?.find((notice) => notice.id === openId);

  /** The habit of an unread limit proposal: answering it is what reads it. */
  const proposalFor = (notice: AppNotification) =>
    notice.type === 'limit_proposal' && notice.read_at === null
      ? words?.habits.get(textOf(noticePayload(notice).habit_id) ?? '')
      : undefined;
  const open = (notice: AppNotification) => {
    setOpenId(notice.id);
    if (notice.read_at === null && !proposalFor(notice)) void mark('notice', notice.id, online);
  };
  const readAll = async () => {
    setReadingAll(true);
    try {
      for (const notice of unread) await mark('notice', notice.id, online);
    } finally {
      setReadingAll(false);
    }
  };
  const busy: ButtonLoadingProps = readingAll
    ? { loading: true, loadingReason: t('notices.readAll') }
    : {};

  return (
    <>
      <Dialog
        open
        onClose={onClose}
        closeLabel={t('notices.close')}
        size="lg"
        title={t('notices.page.title')}
        description={
          unread.length === 0
            ? t('notices.unreadCount_zero')
            : t('notices.unreadCount', { count: unread.length })
        }
      >
        <Stack gap={4}>
          {online ? null : (
            <Banner tone="info" title={t('notices.page.offlineTitle')} action={null}>
              {t('notices.page.offline')}
            </Banner>
          )}
          {notices === undefined || words === undefined ? (
            <PageLoader />
          ) : notices.length === 0 ? (
            <EmptyState
              illustration="empty-today"
              headingLevel={3}
              title={t('notices.emptyTitle')}
              action={
                <Button type="button" icon={CalendarCheck} onClick={() => void navigate('/today')}>
                  {t('report:state.goToday')}
                </Button>
              }
            >
              {t('notices.empty')}
            </EmptyState>
          ) : (
            <>
              <Stack direction="horizontal" justify="end">
                <KindMenu
                  kind={kind}
                  onKind={(next) => {
                    setKind(next);
                    setAsked(1);
                  }}
                />
              </Stack>
              {shown.length === 0 ? (
                <Text as="p" tone="muted">
                  {t('notices.filter.none')}
                </Text>
              ) : (
                <Stack as="ul" gap={1}>
                  {shown.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((notice, index) => {
                    const { title, detail } = words.wordsOf(notice);
                    const readState: NoticeRowReadProps =
                      notice.read_at === null
                        ? { unread: true, unreadLabel: t('notices.unread') }
                        : {};
                    return (
                      <NoticeRow
                        key={notice.id}
                        as="li"
                        divider={index > 0}
                        type={notice.type}
                        title={title}
                        createdAt={notice.created_at}
                        locale={i18n.language}
                        timeZone={timeZone}
                        {...(detail ? { detail } : {})}
                        {...readState}
                        dialog
                        onOpen={() => open(notice)}
                      />
                    );
                  })}
                </Stack>
              )}
              <Pagination
                label={t('notices.pages.label')}
                page={page}
                pageCount={pageCount}
                onPageChange={setAsked}
                pageLabel={(number) => t('notices.pages.page', { page: number })}
                status={t('notices.pages.status', { page, total: pageCount })}
                previousLabel={t('notices.pages.previous')}
                nextLabel={t('notices.pages.next')}
                firstPageReason={t('notices.pages.first')}
                lastPageReason={t('notices.pages.last')}
              />
              {unread.length > 0 ? (
                <Stack direction="horizontal" justify="end">
                  <Button
                    type="button"
                    variant="secondary"
                    icon={CheckCheck}
                    {...busy}
                    onClick={() => void readAll()}
                  >
                    {t('notices.readAll')}
                  </Button>
                </Stack>
              ) : null}
            </>
          )}
        </Stack>
      </Dialog>
      {opened && words ? (
        <NoticeDetailDialog
          notice={opened}
          words={words.wordsOf(opened)}
          proposalFor={proposalFor(opened)}
          onClose={() => setOpenId(null)}
        />
      ) : null}
    </>
  );
}

/**
 * The filter of the history: a button that says the kind on screen and a menu with one choice. The
 * filters of a page open a window, which here would cover the dialog they are in.
 */
function KindMenu({
  kind,
  onKind,
}: {
  /** The kind on screen; every notice without it. */
  kind: NoticeKind | undefined;
  onKind: (kind: NoticeKind | undefined) => void;
}) {
  const { t } = useTranslation(['settings', 'common']);
  const filter = t('notices.filter.label');
  const label = kind ? t(`notices.kinds.${kind}`) : t('common:filters.filter');
  return (
    <Menu
      label={filter}
      items={[undefined, ...NOTICE_KINDS].map((item) => ({
        value: item ?? 'all',
        label: item ? t(`notices.kinds.${item}`) : t('notices.filter.all'),
        ...(item === kind ? { icon: Check } : {}),
        onSelect: () => onKind(item),
      }))}
      trigger={
        <Button
          type="button"
          variant="secondary"
          size="sm"
          icon={SlidersHorizontal}
          aria-label={
            kind
              ? t('common:filters.chip', { filter, value: label })
              : t('common:filters.of', { label, section: filter })
          }
        >
          {label}
        </Button>
      }
    />
  );
}
