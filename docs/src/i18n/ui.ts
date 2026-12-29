import { APP_NAME, type Lang } from '@utils/constants';

// Strings of the site chrome (layout, navigation, search, pager, placeholders), in both
// languages with the same keys. Guide content lives in src/content/guide/<lang>/.
// Copy rules: Spanish of Colombia with "tú", sentence case, no em dash, no emojis.
const es = {
  siteTitle: `Guía de ${APP_NAME}`,
  siteDescription: `Aprende a usar ${APP_NAME} paso a paso: hábitos, metas, tu día y tu semana, sesiones de enfoque, cronómetro, Google Calendar, monedas, reportes, tus datos y tu cuenta.`,
  tagline: 'Guía de uso',
  skipToContent: 'Saltar al contenido',
  mainNav: 'Contenido de la guía',
  homeLink: `${APP_NAME}, inicio de la guía`,
  openMenu: 'Abrir menú',
  closeMenu: 'Cerrar menú',
  menuTitle: 'Menú de la guía',
  searchPlaceholder: 'Buscar en la guía',
  searchEmpty: 'No encontramos resultados. Prueba con otras palabras.',
  languageLabel: 'Idioma',
  languageName: 'Español',
  onThisPage: 'En esta página',
  pager: 'Páginas anterior y siguiente',
  previous: 'Anterior',
  next: 'Siguiente',
  reviewed: (date: string) => `Revisada el ${date}`,
  footerNote: (date: string) => `Guía del MVP de ${APP_NAME}. Revisada el ${date}.`,
  openApp: `Abrir ${APP_NAME}`,
  writeUs: 'Escríbenos',
  writeUsWhatsapp: 'Escríbenos por WhatsApp',
  helpTitle: '¿Necesitas ayuda?',
  helpBody: 'Escríbenos al correo de soporte o por WhatsApp y te respondemos.',
  shotPending: 'Captura pendiente',
  shotScreen: 'Pantalla',
  homeTitle: `Aprende a usar ${APP_NAME}`,
  homeSubtitle:
    'Guía paso a paso para crear tus hábitos, registrarlos cada día, medir tu tiempo de enfoque y ver tu progreso.',
  homeStart: 'Empieza por aquí',
  homeStartSubtitle: 'Crea tu cuenta y deja la app lista en pocos minutos',
  homeStartCta: 'Empezar',
  kpiCoinsMin: 'Monedas por cumplir el mínimo de un día',
  kpiCoinsGoal: 'Monedas por llegar al objetivo de un día',
  kpiShield: 'Precio del protector de racha',
  kpiShieldWindow: 'Horas para usar un protector',
  free: 'Hoy es gratis',
  pageCount: (n: number) => (n === 1 ? '1 página' : `${n} páginas`),
};

export type UiStrings = typeof es;

const en: UiStrings = {
  siteTitle: `${APP_NAME} guide`,
  siteDescription: `Learn to use ${APP_NAME} step by step: habits, goals, your day and week, focus sessions, the stopwatch, Google Calendar, coins, reports, your data and your account.`,
  tagline: 'User guide',
  skipToContent: 'Skip to content',
  mainNav: 'Guide contents',
  homeLink: `${APP_NAME}, guide home`,
  openMenu: 'Open menu',
  closeMenu: 'Close menu',
  menuTitle: 'Guide menu',
  searchPlaceholder: 'Search the guide',
  searchEmpty: 'No results. Try other words.',
  languageLabel: 'Language',
  languageName: 'English',
  onThisPage: 'On this page',
  pager: 'Previous and next pages',
  previous: 'Previous',
  next: 'Next',
  reviewed: (date: string) => `Reviewed on ${date}`,
  footerNote: (date: string) => `Guide to the ${APP_NAME} MVP. Reviewed on ${date}.`,
  openApp: `Open ${APP_NAME}`,
  writeUs: 'Write to us',
  writeUsWhatsapp: 'Write to us on WhatsApp',
  helpTitle: 'Need help?',
  helpBody: 'Write to the support mailbox or on WhatsApp and we will get back to you.',
  shotPending: 'Screenshot pending',
  shotScreen: 'Screen',
  homeTitle: `Learn to use ${APP_NAME}`,
  homeSubtitle:
    'A step by step guide to create your habits, log them every day, measure your focus time and see your progress.',
  homeStart: 'Start here',
  homeStartSubtitle: 'Create your account and set up the app in a few minutes',
  homeStartCta: 'Get started',
  kpiCoinsMin: 'Coins for meeting the minimum of a day',
  kpiCoinsGoal: 'Coins for reaching the target of a day',
  kpiShield: 'Price of a streak shield',
  kpiShieldWindow: 'Hours to use a shield',
  free: 'Free today',
  pageCount: (n: number) => (n === 1 ? '1 page' : `${n} pages`),
};

const UI: Record<Lang, UiStrings> = { es, en };

export const ui = (lang: Lang): UiStrings => UI[lang];
