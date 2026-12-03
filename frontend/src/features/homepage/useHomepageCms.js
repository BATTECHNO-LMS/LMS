import { useEffect, useState } from 'react';
import { apiClient } from '../../services/apiClient.js';
import { endpoints } from '../../services/endpoints.js';
import { unwrapApiData } from '../../services/apiHelpers.js';
import { HOMEPAGE_SECTION_CATALOG } from '../../pages/admin/contentHub/homepageAdmin.shared.js';

const DEFAULT_VISIBILITY = Object.fromEntries(
  HOMEPAGE_SECTION_CATALOG.map((s) => [s.id, s.defaultVisible])
);

/**
 * Public homepage CMS overlay (published only). Fail-open to defaults.
 */
export function useHomepageCms() {
  const [sectionVisibility, setSectionVisibility] = useState(DEFAULT_VISIBILITY);

  useEffect(() => {
    let cancelled = false;
    apiClient
      .get(endpoints.public.homepageCms)
      .then((res) => {
        if (cancelled) return;
        const vis = unwrapApiData(res)?.sectionVisibility;
        if (vis && typeof vis === 'object') {
          setSectionVisibility({ ...DEFAULT_VISIBILITY, ...vis });
        }
      })
      .catch(() => {
        /* keep defaults */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function isVisible(id) {
    return sectionVisibility[id] !== false;
  }

  return { sectionVisibility, isVisible };
}
