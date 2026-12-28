import {
  BarChart3,
  CalendarDays,
  Coins,
  Home,
  ListChecks,
  Target,
  Timer,
  Watch,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  to: string;
  labelKey: string;
  icon: LucideIcon;
}

export const navItems = {
  today: { to: '/today', labelKey: 'nav.today', icon: Home },
  calendar: { to: '/calendar', labelKey: 'nav.calendar', icon: CalendarDays },
  sessions: { to: '/sessions', labelKey: 'nav.sessions', icon: Timer },
  stopwatch: { to: '/stopwatch', labelKey: 'nav.stopwatch', icon: Watch },
  reports: { to: '/reports', labelKey: 'nav.reports', icon: BarChart3 },
  habits: { to: '/habits', labelKey: 'nav.habits', icon: ListChecks },
  goals: { to: '/goals', labelKey: 'nav.goals', icon: Target },
  shop: { to: '/shop', labelKey: 'nav.shop', icon: Coins },
} satisfies Record<string, NavItem>;

/** Mobile bottom bar: four destinations plus "More" (`api/docs/product/navigation.md`, Mobile). */
export const bottomNav: NavItem[] = [
  navItems.today,
  navItems.goals,
  navItems.sessions,
  navItems.reports,
];
export const moreNav: NavItem[] = [
  navItems.habits,
  navItems.stopwatch,
  navItems.calendar,
  navItems.shop,
];

/** Sidebar and rail (768 px and up): the primary items in the order of `navigation.md`, a divider, then Shop. The profile and the settings open from the avatar of the header. */
export const sideNavPrimary: NavItem[] = [
  navItems.today,
  navItems.goals,
  navItems.habits,
  navItems.sessions,
  navItems.stopwatch,
  navItems.calendar,
  navItems.reports,
];
export const sideNavSecondary: NavItem[] = [navItems.shop];
