import markSvg from '@/brands/generated/mark.svg?raw';
import tokens from '@/tokens/tokens.json';
import coinIcon from '@/assets/icons/coin.svg?url';
import coinOutlineIcon from '@/assets/icons/coin-outline.svg?url';
import emptyArchiveIllustration from '@/assets/illustrations/empty-archive.svg?url';
import emptyDashboardIllustration from '@/assets/illustrations/empty-dashboard.svg?url';
import emptySessionsIllustration from '@/assets/illustrations/empty-sessions.svg?url';
import emptyTodayIllustration from '@/assets/illustrations/empty-today.svg?url';
import googleMark from '@/assets/icons/google-mark.svg?url';
import mikairoLogo from '@/brands/source/mikairo-logo.svg?url';
import mikairoLogoDark from '@/brands/source/mikairo-logo-dark.svg?url';
import mikairoLogoOnAction from '@/brands/source/mikairo-logo-on-action.svg?url';
import milestoneCleanDaysIllustration from '@/assets/illustrations/milestone-clean-days.svg?url';
import milestoneConsolidatedIllustration from '@/assets/illustrations/milestone-consolidated.svg?url';
import milestoneStreakIllustration from '@/assets/illustrations/milestone-streak.svg?url';
import notificationsBlockedIllustration from '@/assets/illustrations/notifications-blocked.svg?url';
import offlineIllustration from '@/assets/illustrations/offline.svg?url';
import progressMarkersIcon from '@/assets/icons/progress-markers.svg?url';
import sessionsLockedCalendarIllustration from '@/assets/illustrations/sessions-locked-calendar.svg?url';
import verifyEmailIllustration from '@/assets/illustrations/verify-email.svg?url';

function markUrl(stroke: string, dot: string) {
  const svg = markSvg
    .replace(`stroke="${tokens.color.light.action}"`, `stroke="${stroke}"`)
    .replace(`fill="${tokens.color.light.streak}"`, `fill="${dot}"`);
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const mikairoIsotype = markUrl(tokens.color.light.action, tokens.color.light.streak);
const mikairoIsotypeDark = markUrl(tokens.color.dark.action, tokens.color.dark.streak);
const mikairoIsotypeMono = markUrl('currentColor', 'currentColor');
const mikairoIsotypeOnAction = markUrl(tokens.color.light['on-action'], tokens.color.light.streak);

export {
  coinIcon,
  coinOutlineIcon,
  emptyArchiveIllustration,
  emptyDashboardIllustration,
  emptySessionsIllustration,
  emptyTodayIllustration,
  googleMark,
  mikairoIsotype,
  mikairoIsotypeDark,
  mikairoIsotypeMono,
  mikairoIsotypeOnAction,
  mikairoLogo,
  mikairoLogoDark,
  mikairoLogoOnAction,
  milestoneCleanDaysIllustration,
  milestoneConsolidatedIllustration,
  milestoneStreakIllustration,
  notificationsBlockedIllustration,
  offlineIllustration,
  progressMarkersIcon,
  sessionsLockedCalendarIllustration,
  verifyEmailIllustration,
};
