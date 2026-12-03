import { useCallback, useEffect, useState } from 'react';
import { Trophy, RefreshCw } from 'lucide-react';
import { AdminPageHeader, SectionCard, StatusBadge } from '../../../components/admin/index.js';
import { Button } from '../../../components/common/Button.jsx';
import { DataTable } from '../../../components/tables/DataTable.jsx';
import { FormSwitch } from '../../../components/forms/index.js';
import { useLocale, useTr } from '../../../features/locale/index.js';
import { apiClient } from '../../../services/apiClient.js';
import { endpoints } from '../../../services/endpoints.js';
import { unwrapApiData } from '../../../services/apiHelpers.js';

const EMPTY_FORM = {
  institutionNameAr: '',
  institutionNameEn: '',
  institutionType: 'university',
  year: new Date().getFullYear(),
  programNameAr: '',
  programNameEn: '',
  category: 'field_training',
  trainees: 0,
  completedTrainees: 0,
  lettersIssued: 0,
  completedHours: 0,
  practicalProjects: null,
  excludePlatformOverlap: false,
  countingScope: 'historical_aggregate',
  sourceLabelAr: '',
  sourceLabelEn: '',
  evidenceNotePrivate: '',
  adminNotesPrivate: '',
};

export function AchievementRecordsAdminPage() {
  const t = useTr();
  const { isArabic } = useLocale();
  const [snapshot, setSnapshot] = useState(null);
  const [store, setStore] = useState({ records: [], audit: [] });
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [metricVisibility, setMetricVisibility] = useState({});
  const [cmsDirty, setCmsDirty] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [snap, hist, cms] = await Promise.all([
        apiClient.get(endpoints.adminTrainingAchievements.platformSnapshot),
        apiClient.get(endpoints.adminTrainingAchievements.historical),
        apiClient.get(endpoints.adminHomepageCms),
      ]);
      setSnapshot(unwrapApiData(snap) || null);
      setStore(unwrapApiData(hist) || { records: [], audit: [] });
      const draft = unwrapApiData(cms)?.draft || {};
      setMetricVisibility(draft.achievementMetricVisibility || {});
      setCmsDirty(false);
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Load failed');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function saveHistorical(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiClient.put(endpoints.adminTrainingAchievements.historical, form);
      setForm(EMPTY_FORM);
      await load();
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  async function verify(id, patch) {
    setBusy(true);
    try {
      await apiClient.patch(endpoints.adminTrainingAchievements.historicalVerification(id), patch);
      await load();
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Verification failed');
    } finally {
      setBusy(false);
    }
  }

  async function saveMetricVisibility() {
    setBusy(true);
    try {
      await apiClient.put(endpoints.adminHomepageCmsDraft, { achievementMetricVisibility: metricVisibility });
      await apiClient.post(endpoints.adminHomepageCmsPublish);
      setCmsDirty(false);
      await load();
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'CMS save failed');
    } finally {
      setBusy(false);
    }
  }

  const uniColumns = [
    {
      key: 'name',
      label: t('الجامعة', 'University'),
      render: (r) => (isArabic ? r.nameAr : r.nameEn || r.nameAr),
    },
    { key: 'totalTrainees', label: t('متدربون', 'Trainees'), render: (r) => r.totalTrainees },
    { key: 'activeTrainees', label: t('نشطون', 'Active'), render: (r) => r.activeTrainees },
    { key: 'completedTrainees', label: t('مكتملون', 'Completed'), render: (r) => r.completedTrainees },
    { key: 'issuedLetters', label: t('خطابات', 'Letters'), render: (r) => r.issuedLetters },
    { key: 'completedHours', label: t('ساعات', 'Hours'), render: (r) => r.completedHours },
  ];

  const histColumns = [
    {
      key: 'institution',
      label: t('المؤسسة', 'Institution'),
      render: (r) => (isArabic ? r.institutionNameAr : r.institutionNameEn),
    },
    { key: 'year', label: t('السنة', 'Year'), render: (r) => r.year },
    { key: 'category', label: t('التصنيف', 'Category'), render: (r) => r.category },
    { key: 'trainees', label: t('متدربون', 'Trainees'), render: (r) => r.trainees },
    {
      key: 'status',
      label: t('الحالة', 'Status'),
      render: (r) => (
        <span className="flex flex-wrap gap-1">
          <StatusBadge variant={r.verificationStatus === 'verified' ? 'success' : 'warning'}>
            {r.verificationStatus}
          </StatusBadge>
          {r.publicationApproved ? <StatusBadge variant="info">published</StatusBadge> : null}
        </span>
      ),
    },
    {
      key: 'actions',
      label: t('إجراءات', 'Actions'),
      render: (r) => (
        <div className="flex flex-wrap gap-1">
          <Button type="button" variant="ghost" disabled={busy} onClick={() => verify(r.id, { verificationStatus: 'verified' })}>
            {t('تحقق', 'Verify')}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={busy || r.verificationStatus !== 'verified'}
            onClick={() => verify(r.id, { publicationApproved: true })}
          >
            {t('نشر', 'Publish')}
          </Button>
          <Button type="button" variant="ghost" disabled={busy} onClick={() => verify(r.id, { publicationApproved: false })}>
            {t('إلغاء النشر', 'Unpublish')}
          </Button>
        </div>
      ),
    },
  ];

  const platform = snapshot?.platform || {};

  return (
    <div className="admin-page">
      <AdminPageHeader
        title={t('إدارة سجل الإنجازات', 'Achievement Records Management')}
        description={t(
          'مراجعة الإحصاءات المحسوبة تلقائيًا وتسجيل الإنجازات التاريخية الموثّقة — دون تعديل الأرقام الآلية',
          'Review auto-calculated platform stats and record verified historical achievements — platform numbers are not arbitrarily editable'
        )}
        icon={Trophy}
      />

      {error ? <div className="mb-4 rounded-lg border border-danger/40 bg-danger/5 p-3 text-sm text-danger">{error}</div> : null}

      <div className="flex justify-end mb-3">
        <Button type="button" variant="ghost" onClick={load} disabled={busy}>
          <RefreshCw size={16} aria-hidden />
          {t('تحديث', 'Refresh')}
        </Button>
      </div>

      <SectionCard title={t('إحصاءات المنصة (للقراءة فقط)', 'Platform statistics (read-only)')}>
        <p className="text-sm text-muted mb-4">
          {t(
            'تُحسب من سجلات التدريب الميداني وخطابات الإتمام الصادرة. إعادة التحميل لا تزيد العدد.',
            'Calculated from field-training records and issued completion letters. Regeneration/download does not inflate counts.'
          )}
        </p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Object.entries(platform).map(([k, v]) => (
            <div key={k} className="rounded border border-border p-3">
              <div className="text-xs text-muted">{k}</div>
              <div className="text-lg font-bold">{typeof v === 'number' ? v.toLocaleString() : String(v)}</div>
            </div>
          ))}
        </div>
      </SectionCard>

      <SectionCard title={t('حسب الجامعة', 'By university')} className="mt-6">
        <DataTable
          columns={uniColumns}
          rows={snapshot?.universities || []}
          emptyTitle={t('لا جامعات بمشاركة تدريبية بعد', 'No universities with training participation yet')}
        />
      </SectionCard>

      <SectionCard title={t('ظهور المقاييس العامة', 'Public metric visibility')} className="mt-6">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {Object.keys(metricVisibility).map((key) => (
            <FormSwitch
              key={key}
              checked={Boolean(metricVisibility[key])}
              onChange={(v) => {
                setMetricVisibility((prev) => ({ ...prev, [key]: Boolean(v) }));
                setCmsDirty(true);
              }}
              label={key}
            />
          ))}
        </div>
        <div className="mt-4">
          <Button type="button" variant="primary" disabled={busy || !cmsDirty} onClick={saveMetricVisibility}>
            {t('حفظ ونشر الظهور', 'Save & publish visibility')}
          </Button>
        </div>
      </SectionCard>

      <SectionCard title={t('إنجازات تاريخية موثّقة', 'Verified historical achievements')} className="mt-6">
        <form className="grid gap-3 sm:grid-cols-2 mb-6" onSubmit={saveHistorical}>
          {[
            ['institutionNameAr', 'اسم المؤسسة (ع)'],
            ['institutionNameEn', 'Institution name (EN)'],
            ['programNameAr', 'البرنامج (ع)'],
            ['programNameEn', 'Program (EN)'],
            ['sourceLabelAr', 'مصدر (ع)'],
            ['sourceLabelEn', 'Source (EN)'],
          ].map(([key, label]) => (
            <label key={key} className="text-sm">
              {label}
              <input
                className="mt-1 w-full rounded border border-border px-2 py-1.5"
                value={form[key] || ''}
                onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                required={key.startsWith('institution') || key.startsWith('program')}
              />
            </label>
          ))}
          <label className="text-sm">
            {t('السنة', 'Year')}
            <input
              type="number"
              className="mt-1 w-full rounded border border-border px-2 py-1.5"
              value={form.year}
              onChange={(e) => setForm((f) => ({ ...f, year: Number(e.target.value) }))}
              required
            />
          </label>
          <label className="text-sm">
            {t('التصنيف', 'Category')}
            <select
              className="mt-1 w-full rounded border border-border px-2 py-1.5"
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
            >
              <option value="field_training">field_training</option>
              <option value="btec_it">btec_it</option>
              <option value="btec_business">btec_business</option>
              <option value="professional">professional</option>
              <option value="other">other</option>
            </select>
          </label>
          {['trainees', 'completedTrainees', 'lettersIssued', 'completedHours'].map((key) => (
            <label key={key} className="text-sm">
              {key}
              <input
                type="number"
                min={0}
                className="mt-1 w-full rounded border border-border px-2 py-1.5"
                value={form[key]}
                onChange={(e) => setForm((f) => ({ ...f, [key]: Number(e.target.value) }))}
              />
            </label>
          ))}
          <label className="text-sm sm:col-span-2">
            {t('أدلة / ملاحظات خاصة (لا تُنشر)', 'Private evidence / notes (never public)')}
            <textarea
              className="mt-1 w-full rounded border border-border px-2 py-1.5"
              rows={2}
              value={form.evidenceNotePrivate || ''}
              onChange={(e) => setForm((f) => ({ ...f, evidenceNotePrivate: e.target.value }))}
            />
          </label>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input
              type="checkbox"
              checked={Boolean(form.excludePlatformOverlap)}
              onChange={(e) => setForm((f) => ({ ...f, excludePlatformOverlap: e.target.checked }))}
            />
            {t(
              'استبعاد التداخل مع المنصة (يسمح بالعرض التجميعي المنفصل فقط عند التأكيد)',
              'Exclude platform overlap (required before any optional combined hint)'
            )}
          </label>
          <div className="sm:col-span-2">
            <Button type="submit" variant="primary" disabled={busy}>
              {t('حفظ سجل تاريخي (مسودة تحقق)', 'Save historical record (pending verification)')}
            </Button>
          </div>
        </form>

        <DataTable columns={histColumns} rows={store.records || []} emptyTitle={t('لا سجلات تاريخية', 'No historical records')} />
      </SectionCard>
    </div>
  );
}
