import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ensureI18nNamespaces } from './loadNamespaces.js';
import { LoadingSpinner } from '../components/common/LoadingSpinner.jsx';

/**
 * Loads translation namespaces before rendering children.
 * @param {{ ns: string|string[], children: import('react').ReactNode, fallback?: import('react').ReactNode }} props
 */
export function I18nNamespaceGate({ ns, children, fallback = null }) {
  const namespaces = Array.isArray(ns) ? ns : [ns];
  const { i18n } = useTranslation();
  const nsKey = namespaces.join(',');
  const [ready, setReady] = useState(() =>
    namespaces.every((name) => i18n.hasResourceBundle(i18n.language, name))
  );

  useEffect(() => {
    let cancelled = false;
    setReady(namespaces.every((name) => i18n.hasResourceBundle(i18n.language, name)));
    ensureI18nNamespaces(namespaces, i18n.language).then(() => {
      if (!cancelled) setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [i18n.language, nsKey]);

  if (!ready) {
    return fallback ?? (
      <div className="page" aria-busy="true">
        <LoadingSpinner />
      </div>
    );
  }
  return children;
}
