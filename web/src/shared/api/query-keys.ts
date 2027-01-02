/**
 * Query keys, centralized per module so invalidation after a sync or a
 * mutation is explicit. Every key starts with the module name.
 */
export const queryKeys = {
  meta: {
    all: ['meta'] as const,
    enums: () => ['meta', 'enums'] as const,
  },
  catalog: {
    all: ['catalog'] as const,
    product: (lang: string) => ['catalog', 'product', lang] as const,
    parameters: () => ['catalog', 'parameters'] as const,
    plans: (lang: string) => ['catalog', 'plans', lang] as const,
  },
  me: {
    all: ['me'] as const,
    detail: () => ['me', 'detail'] as const,
    latestExport: () => ['me', 'exports', 'latest'] as const,
  },
  onboarding: {
    all: ['onboarding'] as const,
    answers: () => ['onboarding', 'answers'] as const,
    lifeAreas: () => ['onboarding', 'life-areas'] as const,
  },
  auth: {
    session: () => ['auth', 'session'] as const,
    providerProfile: () => ['auth', 'provider-profile'] as const,
    config: () => ['auth', 'config'] as const,
    sessions: () => ['auth', 'sessions'] as const,
  },
  categories: {
    all: ['categories'] as const,
    tree: () => ['categories', 'tree'] as const,
  },
  labels: {
    all: ['labels'] as const,
    list: () => ['labels', 'list'] as const,
  },
  goals: {
    all: ['goals'] as const,
    list: () => ['goals', 'list'] as const,
    detail: (id: string) => ['goals', 'detail', id] as const,
    locks: () => ['goals', 'locks'] as const,
    readings: (metricId: string) => ['goals', 'readings', metricId] as const,
    history: (metricId: string) => ['goals', 'history', metricId] as const,
  },
  vision: {
    all: ['vision'] as const,
    years: () => ['vision', 'years'] as const,
    year: (year: number) => ['vision', 'year', year] as const,
    overview: (year: number) => ['vision', 'overview', year] as const,
    balance: (year: number) => ['vision', 'balance', year] as const,
    objective: (id: string) => ['vision', 'objective', id] as const,
    readings: (id: string) => ['vision', 'readings', id] as const,
    progress: (id: string) => ['vision', 'progress', id] as const,
    plan: (year: number, quarter: number) => ['vision', 'plan', year, quarter] as const,
    review: (year: number, quarter: number) => ['vision', 'review', year, quarter] as const,
    currentReview: () => ['vision', 'review', 'current'] as const,
  },
  tasks: {
    all: ['tasks'] as const,
    list: (kind: 'checkpoint' | 'goal', id: string) => ['tasks', kind, id] as const,
  },
  routines: {
    all: ['routines'] as const,
    week: (kind: 'checkpoint' | 'goal', id: string, week: string) =>
      ['routines', kind, id, week] as const,
  },
  savings: {
    all: ['savings'] as const,
    lists: ['savings', 'plans'] as const,
    plans: (objective: string) => ['savings', 'plans', objective] as const,
    movements: (plan: string) => ['savings', 'movements', plan] as const,
    preview: (objective: string, body: unknown) => ['savings', 'preview', objective, body] as const,
  },
  habits: {
    all: ['habits'] as const,
    list: (filters: Record<string, unknown> = {}) => ['habits', 'list', filters] as const,
    detail: (id: string) => ['habits', 'detail', id] as const,
    stats: (id: string, params: Record<string, unknown> = {}) =>
      ['habits', 'stats', id, params] as const,
    history: (id: string, params: Record<string, unknown> = {}) =>
      ['habits', 'history', id, params] as const,
    reminders: (id: string) => ['habits', 'reminders', id] as const,
    backlog: (id: string) => ['habits', 'backlog', id] as const,
  },
  logs: {
    all: ['logs'] as const,
    list: (filters: Record<string, unknown> = {}) => ['logs', 'list', filters] as const,
  },
  views: {
    all: ['views'] as const,
    /** Every day Today has shown, for patches that reach all of them. */
    todays: () => ['views', 'today'] as const,
    today: (date?: string) => ['views', 'today', date ?? 'current'] as const,
    week: (weekStart?: string) => ['views', 'week', weekStart ?? 'current'] as const,
    month: (year: number, month: number) => ['views', 'month', year, month] as const,
    day: (date: string) => ['views', 'day', date] as const,
    dayHabit: (date: string, id: string) => ['views', 'day', date, id] as const,
    trend: (period: string, date: string) => ['views', 'trend', period, date] as const,
  },
  integrations: {
    all: ['integrations'] as const,
    calendar: () => ['integrations', 'calendar'] as const,
    sources: () => ['integrations', 'sources'] as const,
    series: () => ['integrations', 'series'] as const,
    events: (params: Record<string, unknown>) => ['integrations', 'events', params] as const,
  },
  focus: {
    all: ['focus'] as const,
    presets: () => ['focus', 'presets'] as const,
    sessions: (filters: Record<string, unknown> = {}) => ['focus', 'sessions', filters] as const,
    session: (id: string) => ['focus', 'session', id] as const,
    currentBlock: () => ['focus', 'current-block'] as const,
  },
  wallet: {
    all: ['wallet'] as const,
    detail: () => ['wallet', 'detail'] as const,
    transactionPage: (kind: string, page: number) =>
      ['wallet', 'transactions', kind, page] as const,
    freezeDay: () => ['wallet', 'freeze-day'] as const,
    freezeEventPage: (page: number) => ['wallet', 'freeze-events', page] as const,
  },
  notifications: {
    all: ['notifications'] as const,
    list: (filters: Record<string, unknown> = {}) => ['notifications', 'list', filters] as const,
  },
  milestones: {
    all: ['milestones'] as const,
    list: (filters: Record<string, unknown> = {}) => ['milestones', 'list', filters] as const,
  },
  reports: {
    all: ['reports'] as const,
    list: (horizon: string) => ['reports', 'list', horizon] as const,
    detail: (horizon: string, periodStart: string) =>
      ['reports', 'detail', horizon, periodStart] as const,
    current: (horizon: string) => ['reports', 'current', horizon] as const,
  },
} as const;
