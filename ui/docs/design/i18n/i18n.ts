import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import es_common from './es/common.json';
import en_common from './en/common.json';
import es_auth from './es/auth.json';
import en_auth from './en/auth.json';
import es_onboarding from './es/onboarding.json';
import en_onboarding from './en/onboarding.json';
import es_today from './es/today.json';
import en_today from './en/today.json';
import es_week from './es/week.json';
import en_week from './en/week.json';
import es_calendar from './es/calendar.json';
import en_calendar from './en/calendar.json';
import es_habitForm from './es/habitForm.json';
import en_habitForm from './en/habitForm.json';
import es_habitDetail from './es/habitDetail.json';
import en_habitDetail from './en/habitDetail.json';
import es_sessions from './es/sessions.json';
import en_sessions from './en/sessions.json';
import es_dashboard from './es/dashboard.json';
import en_dashboard from './en/dashboard.json';
import es_report from './es/report.json';
import en_report from './en/report.json';
import es_milestones from './es/milestones.json';
import en_milestones from './en/milestones.json';
import es_archive from './es/archive.json';
import en_archive from './en/archive.json';
import es_categories from './es/categories.json';
import en_categories from './en/categories.json';
import es_shop from './es/shop.json';
import en_shop from './en/shop.json';
import es_settings from './es/settings.json';
import en_settings from './en/settings.json';
import es_errors from './es/errors.json';
import en_errors from './en/errors.json';

export const namespaces = ["common","auth","onboarding","today","week","calendar","habitForm","habitDetail","sessions","dashboard","report","milestones","archive","categories","shop","settings","errors"] as const;

i18n.use(initReactI18next).init({
  lng: localStorage.getItem('mikairo.lang') ?? (navigator.language.startsWith('es') ? 'es' : 'en'),
  fallbackLng: 'es',
  defaultNS: 'common',
  ns: namespaces as unknown as string[],
  interpolation: { escapeValue: false },
  resources: {
    es: { common: es_common, auth: es_auth, onboarding: es_onboarding, today: es_today, week: es_week, calendar: es_calendar, habitForm: es_habitForm, habitDetail: es_habitDetail, sessions: es_sessions, dashboard: es_dashboard, report: es_report, milestones: es_milestones, archive: es_archive, categories: es_categories, shop: es_shop, settings: es_settings, errors: es_errors },
    en: { common: en_common, auth: en_auth, onboarding: en_onboarding, today: en_today, week: en_week, calendar: en_calendar, habitForm: en_habitForm, habitDetail: en_habitDetail, sessions: en_sessions, dashboard: en_dashboard, report: en_report, milestones: en_milestones, archive: en_archive, categories: en_categories, shop: en_shop, settings: en_settings, errors: en_errors },
  },
});

export default i18n;
