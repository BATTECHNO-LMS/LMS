import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import {
  applyDocumentLocale,
  getStoredLocale,
  normalizeLocale,
  setStoredLocale,
} from '../utils/locale.js';

import arCommon from './locales/ar/common.json';
import enCommon from './locales/en/common.json';
import arAuth from './locales/ar/auth.json';
import enAuth from './locales/en/auth.json';
import arNavigation from './locales/ar/navigation.json';
import enNavigation from './locales/en/navigation.json';
import arValidation from './locales/ar/validation.json';
import enValidation from './locales/en/validation.json';
import arEmptyStates from './locales/ar/emptyStates.json';
import enEmptyStates from './locales/en/emptyStates.json';
import arLanding from './locales/ar/landing.json';
import enLanding from './locales/en/landing.json';
import arLegal from './locales/ar/legal.json';
import enLegal from './locales/en/legal.json';

/**
 * Full namespace catalog (lazy namespaces load via import.meta.glob).
 * Keep in sync with files under locales/{ar,en}/.
 */
export const I18N_NAMESPACES = [
  'common',
  'auth',
  'dashboard',
  'navigation',
  'users',
  'assessments',
  'submissions',
  'grades',
  'cohorts',
  'universities',
  'validation',
  'emptyStates',
  'settings',
  'tracks',
  'microCredentials',
  'learningOutcomes',
  'enrollments',
  'sessions',
  'attendance',
  'recognition',
  'analytics',
  'rubrics',
  'evidence',
  'qaReviews',
  'correctiveActions',
  'riskCases',
  'integrityCases',
  'certificates',
  'notifications',
  'auditLogs',
  'reports',
  'landing',
  'courses',
  'fieldTraining',
  'fieldTrainingReports',
  'fieldTrainingEvaluation',
  'uploads',
  'legal',
  'userGuide',
];

/** Always present in the boot bundle (public + chrome). */
export const I18N_BOOT_NAMESPACES = [
  'common',
  'auth',
  'navigation',
  'validation',
  'emptyStates',
  'landing',
  'legal',
];

/** Loaded with any authenticated dashboard shell (excludes heavy FT/analytics). */
export const I18N_DASHBOARD_NAMESPACES = [
  'dashboard',
  'notifications',
  'userGuide',
  'uploads',
  'courses',
  'users',
  'assessments',
  'submissions',
  'grades',
  'certificates',
  'settings',
  'universities',
  'sessions',
  'attendance',
  'emptyStates',
];

const resources = {
  ar: {
    common: arCommon,
    auth: arAuth,
    navigation: arNavigation,
    validation: arValidation,
    emptyStates: arEmptyStates,
    landing: arLanding,
    legal: arLegal,
  },
  en: {
    common: enCommon,
    auth: enAuth,
    navigation: enNavigation,
    validation: enValidation,
    emptyStates: enEmptyStates,
    landing: enLanding,
    legal: enLegal,
  },
};

const initialLng = normalizeLocale(getStoredLocale());

i18n.use(initReactI18next).init({
  resources,
  lng: initialLng,
  fallbackLng: 'ar',
  defaultNS: 'common',
  ns: I18N_NAMESPACES,
  partialBundledLanguages: true,
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
});

function syncDom(lng) {
  const n = normalizeLocale(lng);
  setStoredLocale(n);
  applyDocumentLocale(n);
}

i18n.on('languageChanged', syncDom);
syncDom(i18n.language);

export default i18n;
