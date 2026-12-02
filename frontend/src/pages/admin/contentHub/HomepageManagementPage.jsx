import { useMemo, useState } from 'react';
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
import { contentStatusVariant, statusLabel } from './contentHub.shared.js';
import {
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
  const [draftDirty, setDraftDirty] = useState(false);
  const [publishStatus] = useState('PUBLISHED');

  const partnerRows = useMemo(() => [...ACADEMIC_PARTNERS], []);

  function toggleSection(id, next) {
    setSectionVisible((prev) => ({ ...prev, [id]: Boolean(next) }));
    setDraftDirty(true);
  }

  function resetDraft() {
    setSectionVisible(defaultSectionVisibility());
    setDraftDirty(false);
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
      key: 'category',
      label: t('التصنيف', 'Category'),
      render: (r) => r.category,
    },
    {
      key: 'programs',
      label: t('البرامج', 'Programs'),
      render: (r) => (r.programs?.length ? r.programs.join(', ') : '—'),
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
    {
      key: 'sourceNotes',
      label: t('المصدر', 'Source'),
      render: (r) => (
        <span className="text-xs text-muted" title={r.sourceNotes}>
          {r.sourceNotes?.slice(0, 72)}
          {(r.sourceNotes?.length || 0) > 72 ? '…' : ''}
        </span>
      ),
    },
  ];

  return (
    <div className="admin-page">
      <AdminPageHeader
        title={t('إدارة الصفحة الرئيسية', 'Homepage Management')}
        description={t(
          'مركز إدارة محتوى الصفحة الرئيسية (ملفات ومُسجّل شراكات موثّق) — بدون جداول Prisma جديدة',
          'Homepage content center (file-driven register) — no new Prisma tables'
        )}
        icon={LayoutTemplate}
      />

      <div className="admin-page__grid admin-page__grid--2">
        <SectionCard title={t('حالة النشر', 'Publish status')}>
          <p className="text-sm text-muted mb-4">
            {t(
              'مسودات محلية في الذاكرة فقط حتى اعتماد مخطط التخزين',
              'In-memory drafts only until storage schema is approved'
            )}
          </p>
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <StatusBadge variant={contentStatusVariant(publishStatus)}>
              {statusLabel(publishStatus, isArabic)}
            </StatusBadge>
            {draftDirty ? (
              <StatusBadge variant="warning">{t('مسودة غير محفوظة', 'Unsaved draft')}</StatusBadge>
            ) : (
              <StatusBadge variant="muted">{t('لا تغييرات محلية', 'No local changes')}</StatusBadge>
            )}
          </div>
          <p className="text-sm text-muted mb-4">
            {t(
              'المحتوى المنشور حالياً يأتي من الكود (i18n + academicPartners.register.js). أزرار «نشر» هنا للمعاينة فقط ولن تغيّر الموقع العام.',
              'Live content comes from code (i18n + academicPartners.register.js). Publish controls are placeholders and do not change the public site.'
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" disabled title={t('يتطلب مخطط DB معتمد', 'Requires approved DB schema')}>
              {t('حفظ مسودة', 'Save draft')}
            </Button>
            <Button type="button" variant="primary" disabled title={t('يتطلب مخطط DB معتمد', 'Requires approved DB schema')}>
              {t('نشر', 'Publish')}
            </Button>
            <Button type="button" variant="ghost" onClick={resetDraft} disabled={!draftDirty}>
              <RefreshCw size={16} aria-hidden />
              {t('إعادة تعيين المعاينة', 'Reset preview')}
            </Button>
          </div>
        </SectionCard>

        <SectionCard title={t('مصادر المحتوى', 'Content sources')}>
          <ul className="text-sm space-y-2 list-disc ps-5">
            <li>
              <strong>{t('سجل الشراكات', 'Partnership register')}:</strong>{' '}
              <code className="text-xs">{HOMEPAGE_REGISTER_SOURCE}</code>
            </li>
            <li>
              <strong>{t('شركاء تدريب ميداني مؤكّدون', 'Confirmed FT partners')}:</strong>{' '}
              {FT_CONF_PARTNER_COUNT} ({t('من السجل فقط', 'from register only')})
            </li>
            <li>
              <strong>{t('نصوص الصفحة', 'Landing copy')}:</strong>
              <ul className="list-disc ps-5 mt-1">
                {HOMEPAGE_I18N_PATHS.map((p) => (
                  <li key={p}>
                    <code className="text-xs">{p}</code>
                  </li>
                ))}
              </ul>
            </li>
            <li>
              <strong>{t('إحصائيات عامة', 'Public stats')}:</strong>{' '}
              {t('واجهة landing-stats الحالية؛ التعريفات في', 'existing landing-stats API; definitions in')}{' '}
              <code className="text-xs">docs/homepage-v2/03_PUBLIC_STATISTICS_DEFINITIONS.md</code>
            </li>
          </ul>
        </SectionCard>
      </div>

      <SectionCard title={t('أقسام الصفحة (معاينة)', 'Homepage sections (preview)')} className="mt-6">
        <p className="text-sm text-muted mb-4">
          {t(
            'قائمة تحقق من doc 05 — التبديل محلي فقط',
            'Checklist from architecture doc 05 — toggles are local only'
          )}
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {HOMEPAGE_SECTION_CATALOG.map((section) => (
            <div
              key={section.id}
              className="rounded-lg border border-border p-3 flex flex-col gap-2 bg-surface"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-medium text-sm">
                    {isArabic ? section.labelAr : section.labelEn}
                  </div>
                  <div className="text-xs text-muted">{section.id}</div>
                </div>
                <FormSwitch
                  checked={Boolean(sectionVisible[section.id])}
                  onChange={(v) => toggleSection(section.id, v)}
                  label={t('ظاهر', 'Visible')}
                />
              </div>
              <div className="text-xs text-muted">
                {t('مكوّن', 'Component')}: <code>{section.componentHint}</code>
              </div>
            </div>
          ))}
        </div>
      </SectionCard>

      <SectionCard title={t('سجل الشراكات الأكاديمية (للقراءة فقط)', 'Academic partnership register (read-only)')} className="mt-6">
        <p className="text-sm text-muted mb-4">
          {t(
            'مصدر موثّق — التعديل عبر الكود ومراجعة المالك، وليس من قاعدة البيانات',
            'Verified source — edit via code and owner review, not the database'
          )}
        </p>
        <DataTable
          columns={partnerColumns}
          rows={partnerRows}
          emptyTitle={t('لا شركاء في السجل', 'No partners in register')}
        />
      </SectionCard>

      <SectionCard title={t('التوثيق', 'Documentation')} className="mt-6">
        <p className="text-sm text-muted mb-3">
          {t(
            'راجع ملفات المشروع التالية (مسارات نسبية من جذر المستودع):',
            'Review these repository-relative paths:'
          )}
        </p>
        <ul className="text-sm font-mono space-y-1">
          {HOMEPAGE_DOC_PATHS.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </SectionCard>
    </div>
  );
}