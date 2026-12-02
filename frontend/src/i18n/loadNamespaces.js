import i18n from './config.js';
import { normalizeLocale } from '../utils/locale.js';

/** Vite-resolved locale JSON modules (lazy). */
const localeLoaders = import.meta.glob('./locales/*/*.json');

const inflight = new Map();
const loaded = new Set();

function bundleKey(lng, ns) {
  return `${normalizeLocale(lng)}:${ns}`;
}

/**
 * Ensure a translation namespace is registered for a language.
 * Safe to call repeatedly; dedupes concurrent loads.
 * @param {string} ns
 * @param {string} [lng]
 */
export function ensureI18nNamespace(ns, lng = i18n.language) {
  const lang = normalizeLocale(lng);
  const key = bundleKey(lang, ns);
  if (loaded.has(key) || i18n.hasResourceBundle(lang, ns)) {
    loaded.add(key);
    return Promise.resolve();
  }
  if (inflight.has(key)) return inflight.get(key);

  const path = `./locales/${lang}/${ns}.json`;
  const loader = localeLoaders[path];
  if (!loader) {
    loaded.add(key);
    return Promise.resolve();
  }

  const p = loader()
    .then((mod) => {
      const data = mod?.default ?? mod;
      if (data && typeof data === 'object') {
        i18n.addResourceBundle(lang, ns, data, true, true);
      }
      loaded.add(key);
    })
    .catch((err) => {
      console.warn(`[i18n] failed to load ${path}`, err?.message || err);
    })
    .finally(() => {
      inflight.delete(key);
    });

  inflight.set(key, p);
  return p;
}

/**
 * @param {string|string[]} namespaces
 * @param {string} [lng]
 */
export function ensureI18nNamespaces(namespaces, lng = i18n.language) {
  const list = Array.isArray(namespaces) ? namespaces : [namespaces];
  return Promise.all(list.map((ns) => ensureI18nNamespace(ns, lng)));
}

/** Mark boot namespaces already present in the initial bundle. */
export function markBootNamespacesLoaded(namespaces, languages = ['ar', 'en']) {
  for (const lng of languages) {
    for (const ns of namespaces) {
      loaded.add(bundleKey(lng, ns));
    }
  }
}
