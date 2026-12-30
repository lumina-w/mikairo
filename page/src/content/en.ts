import { APP_NAME as A, COMPANY_NAME, COMPANY_SHORT_NAME, SUPPORT_EMAIL } from '@utils/constants';
import type { LandingContent, LegalContent, NotFoundContent, SiteContent } from '@/content/types';

export const site: SiteContent = {
  locale: 'en',
  cta: 'Join the waitlist',
  ctaAria: 'Join the waitlist',
  login: 'Log in',
  loginAria: `Log in to ${A}`,
  skipToContent: 'Skip to content',
  shareCardAlt: `${A}: your calendar shows what you plan, ${A} shows what you actually do. A habit at its minimum and planned vs. done hours.`,
  home: `${A}, home`,
  langLabel: 'Language',
  toDark: 'Switch to dark mode',
  toLight: 'Switch to light mode',
  header: {
    navLabel: 'Main',
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
    darkMode: 'Dark mode',
  },
  footer: {
    description: 'Habits, calendar and focus in one place. Track what you actually do, starting with the minimum.',
    small: 'Works offline · Spanish and English · Early access',
    columns: { product: 'Product', company: 'Company', contact: 'Contact' },
    productLinks: {
      howItWorks: 'How it works',
      benefits: 'Benefits',
      whatsNext: "What's next",
      faq: 'FAQ',
      docs: 'Docs',
    },
    companyLinks: { about: `About ${COMPANY_SHORT_NAME}`, why: `Why ${A}`, contact: 'Contact' },
    whatsappMessage: `Hi, I'm coming from the ${A} website and I'd like to know more about ${A} and the waitlist.`,
    copyright: `© 2026 ${COMPANY_NAME} · ${A}. All rights reserved.`,
    legalLabel: 'Legal',
    legal: { privacy: 'Privacy', terms: 'Terms', dataProtection: 'Data Protection', cookies: 'Cookies' },
  },
  cookies: {
    bannerLabel: 'Cookie notice',
    bannerText: `We use necessary cookies and, if you let us, Google Analytics to improve ${A}.`,
    policy: 'Privacy policy',
    accept: 'Accept',
    reject: 'Reject',
    configure: 'Settings',
    title: 'Cookie preferences',
    bannerBody: 'Necessary cookies make the site work. Analytics only turns on if you accept it.',
    footerBody: 'We use necessary cookies to make the site work. Analytics only turns on if you accept it.',
    necessary: 'Necessary',
    necessaryDesc: 'Always on.',
    analytics: 'Analytics',
    analyticsDesc: 'Google Analytics, to understand how the site is used.',
    save: 'Save preferences',
    rejectAll: 'Reject all',
    backToNotice: 'Back to notice',
    close: 'Close preferences',
  },
};

export const landing: LandingContent = {
  meta: {
    title: `${A} · Habits, calendar and focus in one place`,
    description:
      'Connect your habits to your calendar, set a minimum for each one, and track your real progress with focus sessions, streaks and weekly reports.',
  },
  ids: {
    howItWorks: 'how-it-works',
    benefits: 'benefits',
    pricing: 'pricing',
    whatsNext: 'whats-next',
    faq: 'faq',
    founder: 'why-kairo',
  },
  nav: { howItWorks: 'How it works', benefits: 'Benefits', pricing: 'Pricing', whatsNext: "What's next", faq: 'FAQ' },
  hero: {
    titleLead: 'Your calendar shows what you plan.',
    titleHighlight: `${A} shows what you actually do.`,
    subtitle:
      'Connect your habits to your calendar, set a minimum for each one, and track your real progress with focus sessions, streaks and weekly reports.',
    support: 'Early access and a special launch price.',
  },
  mockup: {
    today: 'Today',
    date: 'Monday, Nov 9',
    summary: '3 of 5 at minimum',
    water: 'Water',
    health: 'Health',
    read: 'Read 20 min',
    learning: 'Learning',
    proposal: 'Client proposal',
    startSession: 'Start session',
    inProgress: 'In progress',
    minMet: 'Minimum met',
    goalMet: 'Goal met',
    valueBefore: '1.2 L',
    valueAfter: '1.5 L',
    target: 'min 1.5 L · goal 2 L',
    sidebar: ['Today', 'Week', 'Calendar', 'Sessions', 'Dashboard'],
    dashboard: 'Dashboard',
    week: 'Week 46 · Nov 9–15',
    kpis: [
      { label: 'Completion', value: '78%' },
      { label: 'Hours logged', value: '14.5 h' },
      { label: 'Best streak', value: '14 days' },
    ],
    heatTitle: 'Consistency',
    planTitle: 'Planned vs. logged',
    plan: [
      { label: 'Client proposal', value: '4.5 / 6 h' },
      { label: 'Study', value: '3.5 / 4 h' },
      { label: 'Exercise', value: '3 / 3 h' },
    ],
  },
  problems: {
    title: 'Sound familiar?',
    items: [
      "You plan your week, but by Sunday you can't tell if you followed through.",
      'You miss one day, lose your streak and give up.',
      'Your habits, calendar and focus time live in separate apps.',
    ],
  },
  howItWorks: {
    title: 'How it works',
    optional: 'Optional',
    steps: [
      { title: 'Create your habits with a minimum and a goal', description: 'Water: minimum 1.5 L, goal 2 L.' },
      {
        title: 'Connect them to your calendar',
        description: 'Link each habit to the blocks you already have planned.',
        optional: true,
      },
      {
        title: 'Log and measure',
        description: 'Mark your progress or use a focus session, and see how you improve every week.',
      },
    ],
  },
  benefits: {
    eyebrow: 'Benefits',
    title: 'Built to measure what you actually do.',
    minimum: {
      title: 'The minimum counts',
      description: "Hitting your minimum is a win. That's how habits are built, without beating yourself up.",
      minLabel: 'Minimum',
      goalLabel: 'Goal',
    },
    planned: {
      title: 'Planned vs. done',
      description: 'Compare the hours you scheduled with the hours you actually worked.',
      legendPlanned: 'Planned',
      legendSession: 'Session',
      legendManual: 'Manual',
    },
    focus: {
      title: 'Built-in focus sessions',
      description: 'Pomodoro linked to your habits: your time is logged as evidence.',
      label: 'Focus',
      cycle: 'Cycle 2 of 4',
    },
    quit: {
      title: 'Build and break habits',
      description: 'For what you want to start and what you want to quit, with a clean-days counter.',
      habit: 'Quit smoking',
      category: 'Wellbeing',
      cleanDays: 'clean days',
      cleanDay: 'I did not relapse',
      relapse: 'I relapsed',
    },
    offline: {
      title: 'Works offline',
      description: "Log wherever you are. It syncs when you're back online.",
      offline: 'Offline · 3 entries saved',
      unsynced: 'Not synced',
      synced: 'Synced. All up to date.',
    },
    streaks: {
      title: 'Streaks, milestones and coins',
      description: 'Celebrate every step and protect your streak when life happens.',
      days: 'days',
      shieldTitle: 'Streak shield',
      shieldDesc: 'Covers a missed day so your streak keeps going.',
    },
    report: {
      title: 'Weekly report',
      description: 'Every week, see what you achieved and where to improve.',
      yourWeek: 'Your week',
      days: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
      rows: [
        { label: 'Best', value: 'Water · 7 of 7 days' },
        { label: 'To improve', value: 'Reading · 3 of 7 days' },
        { label: 'Focus', value: '14.5 of 18 planned hours' },
      ],
    },
  },
  differentiator: {
    title: "It's not another checklist.",
    description: `${A} measures your plan against what you actually did.`,
    points: [
      'Built on minimums, not perfection.',
      'Connected to your calendar.',
      'Habits, focus and progress in one place.',
    ],
    heatTitle: 'Consistency',
    heatRange: 'Last 30 weeks',
    heatTip: 'Each day is colored by how many habits reached their minimum.',
    heatAria: '30-week heatmap of days by habits completed',
    less: 'Less',
    more: 'More',
  },
  forWho: {
    title: "Who it's for",
    items: [
      'Freelancers who plan their day in blocks.',
      'Students juggling classes, study and work.',
      'People who want to start a habit or quit one.',
    ],
  },
  founder: {
    photoPlaceholder: 'photo · founder portrait',
    photoAlt: 'Portrait of Valentina Ramírez',
    role: `Founder of ${COMPANY_SHORT_NAME}`,
    eyebrow: 'The creator is also user number one',
    titleBefore: 'I built ',
    titleMiddle: ' because my week ',
    titleHighlight: "didn't fit in one app",
    body: "I'm a developer, entrepreneur and student juggling several projects at once. My plans, habits and focus lived in different apps.",
    bodyStrong: `So I built ${A}.`,
    quote: `My week runs on themed days. ${A} tells me whether I followed through, not just whether I planned it.`,
    signature: `Valentina · Founder of ${COMPANY_SHORT_NAME}`,
    whoamiRole: `Full-stack developer, marketer and founder of ${COMPANY_SHORT_NAME}`,
    portfolio: 'View portfolio',
    portfolioAria: 'View portfolio (opens wavival.dev in a new tab)',
  },
  whatsNext: {
    badge: 'Coming soon',
    title: "What's next",
    description:
      "Projects and tasks connected to your calendar blocks: you'll know what to do in each session, not just how long you worked.",
    cta: 'I want early access',
    ctaAria: 'I want early access',
    flow: [
      { label: 'Calendar block', value: 'Tuesday · 9:00–11:00' },
      { label: 'Task', value: 'Draft the proposal' },
      { label: 'Focus session', value: '2 × 50 min' },
    ],
  },
  pricing: {
    eyebrow: 'Plans & pricing',
    title: 'Start free. Upgrade when you connect your week.',
    subtitle: 'No tricks or lock-in. Your data is always yours and exportable on every plan.',
    monthly: 'Monthly',
    yearly: 'Yearly',
    yearlyBadge: 'Save',
    freeLabel: 'Free',
    perMonth: '/ mo',
    perYear: '/ yr',
    regularPrefix: 'Regular',
    billingAria: 'Billing interval',
    currencyAria: 'Currency',
    includedLabel: 'Included',
    excludedLabel: 'Not included',
    plans: [
      {
        code: 'free',
        name: 'Free',
        description: 'Start building consistency with minimum goals from day one.',
        badge: null,
        isFeatured: false,
        pricingMode: 'free',
        prices: [
          { currency: 'COP', interval: 'month', amount: '0.00', launchAmount: null },
          { currency: 'COP', interval: 'year', amount: '0.00', launchAmount: null },
          { currency: 'USD', interval: 'month', amount: '0.00', launchAmount: null },
          { currency: 'USD', interval: 'year', amount: '0.00', launchAmount: null },
        ],
        limits: [
          { key: 'max_active_habits', included: true, label: 'Up to 5 active habits' },
          { key: 'history_days', included: true, label: 'Last 30 days of history' },
          { key: 'offline_sync', included: true, label: 'Offline mode and installable PWA' },
          { key: 'google_calendar_sync', included: false, label: 'Google Calendar integration' },
          { key: 'csv_import', included: false, label: 'CSV history import' },
        ],
        ctaLabel: 'Start for free',
      },
      {
        code: 'pro',
        name: 'Pro',
        description: 'Connect your calendar, measure focus sessions and compare planned versus actual progress.',
        badge: 'Launch price',
        isFeatured: true,
        pricingMode: 'paid',
        prices: [
          { currency: 'COP', interval: 'month', amount: '19900.00', launchAmount: '12900.00' },
          { currency: 'COP', interval: 'year', amount: '169900.00', launchAmount: '99900.00' },
          { currency: 'USD', interval: 'month', amount: '5.99', launchAmount: '3.99' },
          { currency: 'USD', interval: 'year', amount: '49.99', launchAmount: '29.99' },
        ],
        limits: [
          { key: 'max_active_habits', included: true, label: 'Unlimited active habits' },
          { key: 'history_days', included: true, label: 'Full history and weekly report' },
          { key: 'offline_sync', included: true, label: 'Offline mode and installable PWA' },
          {
            key: 'google_calendar_sync',
            included: true,
            label: 'Google Calendar integration (planned vs. actual)',
          },
          { key: 'csv_import', included: true, label: 'CSV history import' },
        ],
        ctaLabel: 'Choose Pro',
      },
    ],
  },
  waitlist: {
    points: ['Early access to new features.', 'Special launch price.'],
    support: 'Takes less than 2 minutes.',
  },
  faq: {
    title: 'Frequently asked questions',
    items: [
      {
        id: 'pricing',
        question: 'How much does it cost?',
        answer: "We're still defining the plans. Everyone on the waitlist will get a special launch price.",
      },
      {
        id: 'calendar',
        question: 'Do I need to connect my calendar?',
        answer: "No. It's optional and only needed for focus sessions.",
      },
      {
        id: 'devices',
        question: 'Does it work on iPhone and Android?',
        answer: "Yes. It's a web app you install on your phone and your computer.",
      },
      { id: 'offline', question: 'Does it work offline?', answer: 'Yes, for logging habits and sessions.' },
      {
        id: 'data',
        question: 'What happens to my data?',
        answer: 'We only read your calendar and never modify it. You can export or delete your data whenever you want.',
      },
      { id: 'languages', question: 'Which languages is it available in?', answer: 'Spanish and English.' },
    ],
  },
  closing: { lead: 'Start with the minimum.', highlight: `${A} takes care of the progress.` },
};

const legalCommon = {
  toc: 'On this page',
  help: 'Questions about your data? Write to us.',
  updated: 'Last updated: December 3, 2026',
};

export const dataProtection: LegalContent = {
  ...legalCommon,
  updated: 'Last updated: December 29, 2026',
  meta: {
    title: `Personal Data Processing Policy · ${A}`,
    description: `How ${COMPANY_NAME} collects, uses and protects the personal data of ${A} users (Law 1581 of 2012).`,
  },
  crumb: 'Legal · Data Protection',
  title: 'Personal Data Processing Policy',
  law: 'Law 1581 of 2012 · Decree 1377 of 2013',
  since: 'In force since',
  intro: `This policy explains how ${COMPANY_NAME} collects, uses and protects the personal data of ${A} users, and how you can exercise your rights.`,
  sections: [
    {
      id: 'controller',
      title: 'Data controller',
      paragraphs: [
        `${COMPANY_NAME} is responsible for the personal data collected through mikairo.co and app.mikairo.co.`,
      ],
      fields: [
        { label: 'Controller', value: COMPANY_NAME },
        { label: 'Email', value: SUPPORT_EMAIL },
        { label: 'Address', value: 'Antioquia, Colombia' },
      ],
    },
    {
      id: 'processing',
      title: 'Processing and purposes',
      paragraphs: ['We collect, store, use and delete personal data only for these purposes:'],
      items: [
        'Manage the waitlist and send launch updates.',
        `Provide ${A}: account, habits, vision, goals, savings, sessions and reports.`,
        'Process sensitive data, such as health habits or measures, only with your express authorization.',
        'Read your calendar, only if you connect it. We never modify it.',
        'Measure site usage with Google Analytics, if you allow it.',
        `To analyze internally the commercial evolution of ${COMPANY_SHORT_NAME}'s products (number of accounts, statuses, plans and aggregated usage), with an internal id and no contact details. If you delete your account, only a record that does not identify you remains in that analysis.`,
        'Answer inquiries, claims and requests.',
      ],
    },
    {
      id: 'rights',
      title: 'Data subject rights',
      paragraphs: ['As a data subject, you can:'],
      items: [
        'Access, update and correct your data.',
        'Request proof of your authorization.',
        'Know how your data is used.',
        'File complaints with the Superintendence of Industry and Commerce (SIC).',
        'Revoke your authorization or request deletion.',
        'Access your data free of charge.',
      ],
    },
    {
      id: 'requests',
      title: 'Inquiries and claims procedure',
      paragraphs: [
        `Send your request to ${SUPPORT_EMAIL} with your full name, ID number, a description and your contact details.`,
      ],
      steps: [
        { title: 'Inquiries', description: 'Answered within 10 business days, extendable by 5.' },
        { title: 'Claims', description: 'Answered within 15 business days, extendable by 8.' },
        { title: 'Incomplete requests', description: 'We will ask for the missing information within 5 days.' },
      ],
    },
    {
      id: 'area',
      title: 'Responsible area',
      paragraphs: [
        `The ${COMPANY_SHORT_NAME} Data Protection area handles all requests related to this policy at ${SUPPORT_EMAIL}.`,
      ],
    },
    {
      id: 'validity',
      title: 'Validity',
      paragraphs: [
        'This policy takes effect on the date shown above. We keep data only as long as needed for these purposes or as required by law.',
        'We will announce substantial changes on this page and by email before they take effect.',
      ],
    },
  ],
};

export const privacy: LegalContent = {
  ...legalCommon,
  updated: 'Last updated: December 29, 2026',
  meta: {
    title: `Privacy policy · ${A}`,
    description: `What data ${A} collects, what it is used for, which cookies the site sets and how to exercise your rights.`,
  },
  crumb: 'Legal · Privacy',
  title: 'Privacy policy',
  law: 'Law 1581 of 2012 · GDPR',
  intro: `This policy summarizes which personal data we process on mikairo.co and in ${A}, what we use it for and how you can control it. The legal detail is in the Personal Data Processing Policy (Data Protection).`,
  sections: [
    {
      id: 'controller',
      title: 'Who processes your data',
      paragraphs: [
        `${COMPANY_NAME} is responsible for the personal data collected through mikairo.co and app.mikairo.co.`,
      ],
      fields: [
        { label: 'Controller', value: COMPANY_NAME },
        { label: 'Email', value: SUPPORT_EMAIL },
        { label: 'Address', value: 'Antioquia, Colombia' },
      ],
    },
    {
      id: 'data',
      title: 'What data we collect',
      paragraphs: ['Only the data each purpose needs:'],
      items: [
        'Waitlist: the details you type into the sign-up form.',
        `${A}: your account, habits, entries, focus sessions and reports.`,
        'Profile photo: only if you choose to upload it. We store it cropped and without metadata, such as the location; only you see it in the app and you can remove it at any time.',
        'Date of birth: to confirm that you are an adult.',
        'Vision: the objectives, checkpoints, tasks and notes you write. Images are optional: we store them reduced and without metadata, such as the location; only you see them in the app and you can remove them at any time.',
        `Amounts: the prices, savings, contributions and withdrawals you write down. ${A} does not connect to your bank or move your money.`,
        'Sensitive data: the habits and measures that can reveal your health, such as your weight. We only process them with your authorization, which is voluntary and can be withdrawn in Settings. Withdrawing it does not delete what you already saved; you can delete it yourself or delete your account.',
        'Calendar: read-only access to your events, if you choose to connect it.',
        'Website: anonymous usage data from Google Analytics, only if you accept it.',
        `Internal analytics: account data without contact details (an internal id, the account's status and dates, the plan) and aggregated daily usage counts, so ${COMPANY_SHORT_NAME} can analyze the commercial evolution of its products.`,
      ],
    },
    {
      id: 'cookies',
      title: 'Cookies',
      paragraphs: [
        'Necessary cookies make the site work and store your theme and cookie choices. They are always on.',
        'Analytics cookies (Google Analytics) only turn on if you accept them in the cookie notice. You can change your choice at any time from the "Cookies" link in the footer.',
      ],
    },
    {
      id: 'google',
      title: 'Data from your Google account',
      paragraphs: [
        `${A}'s use and transfer of information received from Google APIs adheres to the Google API Services User Data Policy, including the Limited Use requirements. You can also remove access from the security settings of your Google account.`,
        `Connecting Google is optional. If you do, ${A} uses this data only for the features you see in the app:`,
      ],
      items: [
        'Google sign-in: your name, your email, your account id and the basic data of your public profile, to create your account and let you in.',
        'Google Calendar, read-only: the name and color of your calendars and, for the ones you choose, the title, time, status and recurrence of the events. You use them to connect your habits to your blocks and compare what you planned with what you did. We never create, change or delete events.',
        'What we store: the events from 30 days before to 60 days after the current date. We do not store the description, guests, location or attachments.',
        'How we protect it: connections use HTTPS and the access keys to your calendar are stored encrypted.',
        'Who we share it with: only the infrastructure providers that host the app and store its backups. We do not sell it, use it for advertising or use it to train artificial intelligence models.',
        'How you delete it: when you disconnect the calendar in the app we delete the events and the access keys, and ask Google to revoke them. If you deselect a calendar, we delete its events; the title of those linked to a habit is kept until you disconnect. If you delete your account, the calendar is disconnected at once and the rest is erased after 7 days. Encrypted backups are deleted after 30 days.',
      ],
    },
    {
      id: 'sharing',
      title: 'Who we share data with',
      paragraphs: [
        'We never sell your data. We only share it with providers that help us run the service, such as hosting, the waitlist form and analytics, under agreements that require them to protect it.',
        `${COMPANY_NAME}, the controller of ${A}, also uses an internal tool for the commercial analysis of its products. That tool receives only the data described in "Internal analytics", over a private network inside the same server, and never your name, email, photo, habits, vision, amounts, measures or calendar. It is not a transfer to third parties.`,
      ],
    },
    {
      id: 'rights',
      title: 'Your rights',
      paragraphs: [
        'You can access, update, correct, export or delete your data and revoke your authorization at any time.',
      ],
      steps: [
        { title: 'Write to us', description: `Send your request to ${SUPPORT_EMAIL}.` },
        { title: 'Answer', description: 'We answer within the terms set by Law 1581 of 2012.' },
      ],
    },
    {
      id: 'changes',
      title: 'Changes to this policy',
      paragraphs: ['We will announce substantial changes on this page and by email before they take effect.'],
    },
  ],
};

export const terms: LegalContent = {
  ...legalCommon,
  help: 'Questions about these terms? Write to us.',
  meta: {
    title: `Terms of use · ${A}`,
    description: `Terms of use of mikairo.co and ${A}, by ${COMPANY_NAME}.`,
  },
  crumb: 'Legal · Terms',
  title: 'Terms of use',
  intro: `These terms govern the use of mikairo.co and ${A}. By using the site or the app you accept them.`,
  sections: [
    {
      id: 'service',
      title: 'The service',
      paragraphs: [
        `${A} is a web app by ${COMPANY_NAME} to log habits, connect them to your calendar and measure your progress. It is currently in early access through a waitlist.`,
      ],
    },
    {
      id: 'account',
      title: 'Your account',
      paragraphs: ['You are responsible for the information you log and for keeping your account secure.'],
    },
    {
      id: 'use',
      title: 'Acceptable use',
      paragraphs: ['When using the service you agree to:'],
      items: [
        'Not use it for illegal purposes.',
        "Not try to access other people's data.",
        'Not disrupt how the service works.',
      ],
    },
    {
      id: 'ip',
      title: 'Intellectual property',
      paragraphs: [
        `The ${A} brand, design and software belong to ${COMPANY_NAME}. Your data is yours: you can export or delete it whenever you want.`,
      ],
    },
    {
      id: 'liability',
      title: 'Liability',
      paragraphs: [
        'The service is provided as is during early access. We do our best to keep it running without interruptions, but we cannot guarantee it.',
      ],
    },
    {
      id: 'law',
      title: 'Governing law',
      paragraphs: ['These terms are governed by the laws of Colombia.'],
    },
  ],
};

export const notFound: NotFoundContent = {
  meta: { title: `Page not found · ${A}`, description: 'The page you are looking for does not exist.' },
  code: '404',
  title: "We couldn't find this page.",
  description: 'The link may be broken or the page may have moved.',
  back: 'Back to home',
};
