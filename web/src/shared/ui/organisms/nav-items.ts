import {
  BarChart3,
  CalendarDays,
  Coins,
  Home,
  ListChecks,
  LayoutGrid,
  Settings,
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
  week: { to: '/week', labelKey: 'nav.week', icon: LayoutGrid },
  calendar: { to: '/calendar', labelKey: 'nav.calendar', icon: CalendarDays },
  sessions: { to: '/sessions', labelKey: 'nav.sessions', icon: Timer },
  stopwatch: { to: '/stopwatch', labelKey: 'nav.stopwatch', icon: Watch },
  reports: { to: '/reports', labelKey: 'nav.reports', icon: BarChart3 },
  habits: { to: '/habits', labelKey: 'nav.habits', icon: ListChecks },
  goals: { to: '/goals', labelKey: 'nav.goals', icon: Target },
  settings: { to: '/settings', labelKey: 'nav.settings', icon: Settings },
  shop: { to: '/shop', labelKey: 'nav.shop', icon: Coins },
} satisfies Record<string, NavItem>;

/** Mobile bottom bar: four destinations plus "More" (Layout spec: BottomNav). */
export const bottomNav: NavItem[] = [
  navItems.today,
  navItems.calendar,
  navItems.sessions,
  navItems.reports,
];
export const moreNav: NavItem[] = [
  navItems.week,
  navItems.stopwatch,
  navItems.goals,
  navItems.habits,
  navItems.settings,
  navItems.shop,
];

/** Sidebar and rail (768 px and up): primary items, a divider, then secondary items. */
export const sideNavPrimary: NavItem[] = [
  navItems.today,
  navItems.week,
  navItems.calendar,
  navItems.sessions,
  navItems.stopwatch,
  navItems.reports,
];
export const sideNavSecondary: NavItem[] = [navItems.goals, navItems.habits, navItems.settings];
