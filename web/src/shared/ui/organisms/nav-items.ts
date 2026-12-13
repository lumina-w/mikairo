import {
  Archive,
  BarChart3,
  CalendarDays,
  Coins,
  Home,
  LayoutGrid,
  Settings,
  Tag,
  Timer,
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
  dashboard: { to: '/dashboard', labelKey: 'nav.dashboard', icon: BarChart3 },
  archive: { to: '/archive', labelKey: 'nav.archive', icon: Archive },
  categories: { to: '/categories', labelKey: 'nav.categories', icon: Tag },
  settings: { to: '/settings', labelKey: 'nav.settings', icon: Settings },
  shop: { to: '/shop', labelKey: 'nav.shop', icon: Coins },
} satisfies Record<string, NavItem>;

/** Mobile bottom bar: four destinations plus "More" (Layout spec: BottomNav). */
export const bottomNav: NavItem[] = [
  navItems.today,
  navItems.calendar,
  navItems.sessions,
  navItems.dashboard,
];
export const moreNav: NavItem[] = [
  navItems.week,
  navItems.archive,
  navItems.categories,
  navItems.settings,
  navItems.shop,
];

/** Sidebar and rail (768 px and up): primary items, a divider, then secondary items. */
export const sideNavPrimary: NavItem[] = [
  navItems.today,
  navItems.week,
  navItems.calendar,
  navItems.sessions,
  navItems.dashboard,
];
export const sideNavSecondary: NavItem[] = [
  navItems.archive,
  navItems.categories,
  navItems.settings,
];
