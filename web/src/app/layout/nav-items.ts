import {
  BarChart3,
  CalendarDays,
  Coins,
  Home,
  ListChecks,
  Target,
  Telescope,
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
  vision: { to: '/vision', labelKey: 'nav.vision', icon: Telescope },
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
  navItems.vision,
  navItems.goals,
  navItems.reports,
];

export interface NavGroup {
  labelKey: string;
  items: NavItem[];
}

/**
 * The sidebar and the rail (768 px and up) in the groups of `navigation.md`, then Shop after a
 * divider. The profile and the settings open from the avatar of the header.
 */
export const navGroups: NavGroup[] = [
  { labelKey: 'nav.groups.day', items: [navItems.today, navItems.calendar] },
  { labelKey: 'nav.groups.plan', items: [navItems.vision, navItems.goals, navItems.habits] },
  { labelKey: 'nav.groups.focus', items: [navItems.sessions, navItems.stopwatch] },
  { labelKey: 'nav.groups.progress', items: [navItems.reports] },
];
export const navSecondary: NavItem[] = [navItems.shop];

/** "More" of the bottom bar: the same groups without what the bar already holds. */
export const moreGroups: NavGroup[] = navGroups
  .map((group) => ({ ...group, items: group.items.filter((item) => !bottomNav.includes(item)) }))
  .filter((group) => group.items.length > 0);
