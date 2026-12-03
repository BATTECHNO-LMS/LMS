import { useCallback, useEffect, useMemo, useState } from 'react';
import { ExternalLink, LayoutTemplate, RefreshCw } from 'lucide-react';
import {
  AdminPageHeader,
  SectionCard,
  StatusBadge,
} from '../../../components/admin/index.js';
import { Button } from '../../../components/common/Button.jsx';
import { DataTable } from '../../../components/tables/DataTable.jsx';
import { FormSwitch } from '../../../components/forms/index.js';
import { useLocale, useTr } from '../../../features/locale/index.js';
import {
  ACADEMIC_PARTNERS,
  FT_CONF_PARTNER_COUNT,
} from '../../../features/homepage/academicPartners.register.js';
import { getPublishedAgreements } from '../../../features/homepage/agreements.register.js';
import { getPublishedEvents } from '../../../features/homepage/events.register.js';
import { getPublishedNews } from '../../../features/homepage/news.register.js';
import { getPublishedGallery } from '../../../features/homepage/gallery.register.js';
import { apiClient } from '../../../services/apiClient.js';
import { endpoints } from '../../../services/endpoints.js';
import { unwrapApiData } from '../../../services/apiHelpers.js';
import { contentStatusVariant, statusLabel } from './contentHub.shared.js';
import {
  HOMEPAGE_CONTENT_AREAS,
  HOMEPAGE_DOC_PATHS,
  HOMEPAGE_I18N_PATHS,
  HOMEPAGE_REGISTER_SOURCE,
  HOMEPAGE_SECTION_CATALOG,
} from './homepageAdmin.shared.js';

function defaultSectionVisibility() {
  return Object.fromEntries(HOMEPAGE_SECTION_CATALOG.map((s) => [s.id, s.defaultVisible]));
}

export function HomepageManagementPage() {
  const t = useTr();
  const { isArabic } = useLocale();
  const [sectionVisible, setSectionVisible] = useState(defaultSectionVisibility);
  const [sectionOrder, setSectionOrder] = useState(() => HOMEPAGE_SECTION_CATALOG.map((s) => s.id));
  const [draftDirty, setDraftDirty] = useState(false);
  const [publishStatus, setPublishStatus] = useState('DRAFT');
  const [publishedAt, setPublishedAt] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const partnerRows = useMemo(() => [...ACADEMIC_PARTNERS], []);
  const agreementCount = getPublishedAgreements().length;
  const eventCount = getPublishedEvents().length;
  const newsCount = getPublishedNews().length;
  const galleryCount = getPublishedGallery().length;

  const loadAdmin = useCallback(async () => {
    setError(null);
    try {
      const res = await apiClient.get(endpoints.adminHomepageCms);
      const data = unwrapApiData(res);
      if (!data) return;
      const draft = data.draft || {};
      if (draft.sectionVisibility) setSectionVisible({ ...defaultSectionVisibility(), ...draft.sectionVisibility });
      if (Array.isArray(draft.sectionOrder) && draft.sectionOrder.length) setSectionOrder(draft.sectionOrder);
      setPublishedAt(data.publishedAt || null);
      setPublishStatus(data.published ? 'PUBLISHED' : 'DRAFT');
      setDraftDirty(false);
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Failed to load homepage CMS');
    }
  }, []);

  useEffect(() => {
    loadAdmin();
  }, [loadAdmin]);

  function toggleSection(id, next) {
    setSectionVisible((prev) => ({ ...prev, [id]: Boolean(next) }));
    setDraftDirty(true);
  }

  function moveSection(id, direction) {
    setSectionOrder((prev) => {
      const idx = prev.indexOf(id);
      if (idx < 0) return prev;
      const next = [...prev];
      const swap = direction === 'up' ? idx - 1 : idx + 1;
      if (swap < 0 || swap >= next.length) return prev;
      [next[idx], next[swap]] = [next[swap], next[idx]];
      return next;
    });
    setDraftDirty(true);
  }

  async function saveDraft() {
    setBusy(true);
    setError(null);
    try {
      await apiClient.put(endpoints.adminHomepageCmsDraft, {
        sectionVisibility,
        sectionOrder,
      });
      setDraftDirty(false);
      setPublishStatus('DRAFT');
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  async function publish() {
    setBusy(true);
    setError(null);
    try {
      if (draftDirty) {
        await apiClient.put(endpoints.adminHomepageCmsDraft, { sectionVisibility, sectionOrder });
      }
      const res = await apiClient.post(endpoints.adminHomepageCmsPublish);
      setPublishedAt(unwrapApiData(res)?.publishedAt || new Date().toISOString());
      setPublishStatus('PUBLISHED');
      setDraftDirty(false);
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Publish failed');
    } finally {
      setBusy(false);
    }
  }

  const partnerColumns = [
    {
      key: 'id',
      label: t('المعرف', 'ID'),
      render: (r) => <code className="text-xs">{r.id}</code>,
    },
    {
      key: 'name',
      label: t('الاسم', 'Name'),
      render: (r) => (isArabic ? r.nameAr : r.nameEn),
    },
    {
      key: 'tier',
      label: t('المستوى', 'Tier'),
      render: (r) => <StatusBadge variant="info">{r.tier}</StatusBadge>,
    },
    {
      key: 'agreementDatePublic',
      label: t('تاريخ الاتفاقية (عام)', 'Public agreement date'),
      render: (r) => r.agreementDatePublic || '—',
    },
    {
      key: 'website',
      label: t('الموقع', 'Website'),
      render: (r) =>
        r.website ? (
          <a href={r.website} target="_blank" rel="noopener noreferrer" className="link link--sm">
            {t('فتح', 'Open')}
            <ExternalLink size={14} className="ms-1" aria-hidden />
          </a>
        ) : (
          '—'
        ),
    },
  ];

  const catalogById = Object.fromEntries(HOMEPAGE_SECTION_CATALOG.map((s) => [s.id, s]));

  return (
    <div className="admin-page">
      <AdminPageHeader
        title={t('إدارة الصفحة الرئيسية', 'Homepage Management')}
        description={t(
          'إدارة ظهور الأقسام والترتيب عبر CMS (system_settings) مع سجلات محتوى موثّقة',
          'Manage section visibility and order via CMS (system_settings) with verified content registers'
        )}
        icon={LayoutTemplate}
      />

      {error ? (
        <div className="mb-4 rounded-lg border border-danger/40 bg-danger/5 p-3 text-sm text-danger">{error}</div>
      ) : null}

      <div className="admin-page__grid admin-page__grid--2">
        <SectionCard title={t('حالة النشر', 'Publish status')}>
          <p className="text-sm text-muted mb-4">
            {t(
              'المسودات خاصة بالمسؤولين العالميين فقط. المحتوى العام يقرأ النسخة المنشورة.',
              'Drafts are private to global administrators. The public site reads the published snapshot only.'
            )}
          </p>
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <StatusBadge variant={contentStatusVariant(publishStatus)}>
              {statusLabel(publishStatus, isArabic)}
            </StatusBadge>
            {draftDirty ? (
              <StatusBadge variant="warning">{t('مسودة غير محفوظة', 'Unsaved draft')}</StatusBadge>
            ) : (
              <StatusBadge variant="muted">{t('متزامن', 'In sync')}</StatusBadge>
            )}
          </div>
          {publishedAt ? (
            <p className="text-xs text-muted mb-4">
              {t('آخر نشر', 'Last published')}: {publishedAt}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={saveDraft} disabled={busy || !draftDirty}>
              {t('حفظ مسودة', 'Save draft')}
            </Button>
            <Button type="button" variant="primary" onClick={publish} disabled={busy}>
              {t('نشر', 'Publish')}
            </Button>
            <Button type="button" variant="ghost" onClick={loadAdmin} disabled={busy}>
              <RefreshCw size={16} aria-hidden />
              {t('تحديث', 'Refresh')}
            </Button>
          </div>
        </SectionCard>

        <SectionCard title={t('مناطق المحتوى', 'Content areas')}>
          <ul className="text-sm space-y-2">
            {HOMEPAGE_CONTENT_AREAS.map((area) => (
              <li key={area.id} className="rounded border border-border p-2">
                <div className="font-medium">{isArabic ? area.labelAr : area.labelEn}</div>
                <code className="text-xs text-muted">{area.source}</code>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted mt-3">
            {t('اتفاقيات', 'Agreements')}: {agreementCount} · {t('فعاليات', 'Events')}: {eventCount} ·{' '}
            {t('أخبار', 'News')}: {newsCount} · {t('معرض', 'Gallery')}: {galleryCount} · FT-CONF:{' '}
            {FT_CONF_PARTNER_COUNT}
          </p>
        </SectionCard>
      </div>

      <SectionCard title={t('أقسام الصفحة', 'Homepage sections')} className="mt-6">
        <p className="text-sm text-muted mb-4">
          {t(
            'الترتيب والظهور يُحفظان في مسودة ثم يُنشران. السجلات النصية تُحرَّر عبر ملفات المشروع حتى اعتماد جداول Prisma.',
            'Visibility and order persist in draft then publish. Text registers remain file-based until Prisma tables are approved.'
          )}
        </p>
        <div className="grid gap-3">
          {sectionOrder.map((id, index) => {
            const section = catalogById[id] || { id, labelAr: id, labelEn: id, componentHint: id };
            return (
              <div
                key={id}
                className="rounded-lg border border-border p-3 flex flex-col gap-2 bg-surface sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="font-medium text-sm">{isArabic ? section.labelAr : section.labelEn}</div>
                  <div className="text-xs text-muted">
                    {section.id} · {section.componentHint}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button type="button" variant="ghost" disabled={index === 0} onClick={() => moveSection(id, 'up')}>
                    ↑
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={index === sectionOrder.length - 1}
                    onClick={() => moveSection(id, 'down')}
                  >
                    ↓
                  </Button>
                  <FormSwitch
                    checked={Boolean(sectionVisible[id])}
                    onChange={(v) => toggleSection(id, v)}
                    label={t('ظاهر', 'Visible')}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </SectionCard>

      <SectionCard
        title={t('سجل الشراكات الأكاديمية (للقراءة فقط)', 'Academic partnership register (read-only)')}
        className="mt-6"
      >
        <p className="text-sm text-muted mb-4">
          {t(
            'مصدر موثّق — التعديل عبر الكود ومراجعة المالك',
            'Verified source — edit via code and owner review'
          )}
        </p>
        <DataTable
          columns={partnerColumns}
          rows={partnerRows}
          emptyTitle={t('لا شركاء في السجل', 'No partners in register')}
        />
      </SectionCard>

      <SectionCard title={t('مصادر وتوثيق', 'Sources & docs')} className="mt-6">
        <p className="text-sm mb-2">
          <strong>{t('جذر السجلات', 'Register root')}:</strong>{' '}
          <code className="text-xs">{HOMEPAGE_REGISTER_SOURCE}</code>
        </p>
        <ul className="text-sm font-mono space-y-1 mb-3">
          {HOMEPAGE_I18N_PATHS.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        <ul className="text-sm font-mono space-y-1">
          {HOMEPAGE_DOC_PATHS.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </SectionCard>
    </div>
  );
}
