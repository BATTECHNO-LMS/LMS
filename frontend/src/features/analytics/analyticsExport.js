import { downloadAnalyticsPdf, downloadAnalyticsExcel } from './analytics.service.js';

/** Lazy-load xlsx only when a client-side workbook export is requested. */
async function loadXlsx() {
  return import('xlsx');
}

const KPI_KEYS = [
  'universities',
  'microCredentials',
  'activeCohorts',
  'enrolledStudents',
  'pendingEnrollments',
  'attendanceRatePct',
  'delayedAssessments',
  'missingEvidence',
  'recognitionReady',
  'openQaIssues',
  'openIntegrityCases',
  'certificatesIssued',
  'activeUsers',
];

const KPI_I18N_PATH = {
  universities: 'kpi.universities',
  microCredentials: 'kpi.microCredentials',
  activeCohorts: 'kpi.activeCohorts',
  enrolledStudents: 'kpi.enrolledStudents',
  pendingEnrollments: 'kpi.pendingEnrollments',
  attendanceRatePct: 'kpi.attendanceRate',
  delayedAssessments: 'kpi.delayedAssessments',
  missingEvidence: 'kpi.missingEvidence',
  recognitionReady: 'kpi.recognitionReady',
  openQaIssues: 'kpi.openQa',
  openIntegrityCases: 'kpi.openIntegrity',
  certificatesIssued: 'kpi.certificatesIssued',
  activeUsers: 'kpi.activeUsers',
};

function resolveApiBase() {
  const b = import.meta.env.VITE_API_BASE_URL ?? '';
  if (b) return String(b).replace(/\/$/, '');
  if (typeof window !== 'undefined') return window.location.origin.replace(/\/$/, '');
  return '';
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function sheetFromJson(XLSX, rows, emptyMessage) {
  if (!rows?.length) return XLSX.utils.aoa_to_sheet([[emptyMessage]]);
  return XLSX.utils.json_to_sheet(rows);
}

function buildWorkbook(XLSX, data, filters, t) {
  const wb = XLSX.utils.book_new();
  const kpis = data?.kpis ?? {};

  const kpiRows = KPI_KEYS.map((key) => ({
    metric: t(KPI_I18N_PATH[key]),
    value: key === 'attendanceRatePct' ? `${kpis[key] ?? 0}%` : kpis[key] ?? 0,
  }));
  XLSX.utils.book_append_sheet(wb, sheetFromJson(XLSX, kpiRows, t('export.emptySheet')), 'KPIs');

  const uni = (data?.universitiesOverview ?? []).map((u) => ({
    id: u.id,
    name: u.nameAr ?? u.nameEn ?? u.label ?? '',
    cohorts: u.cohorts,
    students: u.students,
    recognitionRequests: u.recognitionRequests,
  }));
  XLSX.utils.book_append_sheet(wb, sheetFromJson(XLSX, uni, t('export.emptySheet')), 'Universities');

  XLSX.utils.book_append_sheet(wb, sheetFromJson(XLSX, data?.enrollmentGrowth ?? [], t('export.emptySheet')), 'Enrollment');
  XLSX.utils.book_append_sheet(wb, sheetFromJson(XLSX, data?.cohortStatus ?? [], t('export.emptySheet')), 'CohortStatus');
  XLSX.utils.book_append_sheet(wb, sheetFromJson(XLSX, data?.assessmentHealth ?? [], t('export.emptySheet')), 'Assessments');
  XLSX.utils.book_append_sheet(wb, sheetFromJson(XLSX, data?.attendanceTrend ?? [], t('export.emptySheet')), 'Attendance');
  XLSX.utils.book_append_sheet(wb, sheetFromJson(XLSX, data?.evidenceAnalytics ?? [], t('export.emptySheet')), 'Evidence');
  XLSX.utils.book_append_sheet(wb, sheetFromJson(XLSX, data?.qaIntegrityBar ?? [], t('export.emptySheet')), 'QA_Integrity');
  XLSX.utils.book_append_sheet(wb, sheetFromJson(XLSX, data?.recognitionFunnel ?? [], t('export.emptySheet')), 'Recognition');
  XLSX.utils.book_append_sheet(wb, sheetFromJson(XLSX, data?.certificatesByMonth ?? [], t('export.emptySheet')), 'Cert_Months');
  XLSX.utils.book_append_sheet(wb, sheetFromJson(XLSX, data?.certificatesByUniversity ?? [], t('export.emptySheet')), 'Cert_Uni');
  XLSX.utils.book_append_sheet(wb, sheetFromJson(XLSX, data?.certificatesByCredential ?? [], t('export.emptySheet')), 'Cert_MC');

  const filterRows = [
    { field: t('filters.university'), value: filters.universityId || t('filters.all') },
    { field: t('filters.track'), value: filters.trackId || t('filters.all') },
    { field: t('filters.microCredential'), value: filters.microCredentialId || t('filters.all') },
    { field: t('filters.cohort'), value: filters.cohortId || t('filters.all') },
    { field: t('filters.from'), value: filters.from || '—' },
    { field: t('filters.to'), value: filters.to || '—' },
    { field: t('filters.timeRange'), value: t(`filters.presets.${filters.timePreset || 'last30'}`) },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(filterRows), 'Filters');

  return wb;
}

function appendPowerBiReadmeSheet(XLSX, wb, filters, t) {
  const base = resolveApiBase();
  const apiPath = `${base}/api/${import.meta.env.VITE_API_VERSION || 'v1'}/analytics/overview`;
  const qs = new URLSearchParams();
  if (filters.universityId) qs.set('university_id', filters.universityId);
  if (filters.trackId) qs.set('track_id', filters.trackId);
  if (filters.microCredentialId) qs.set('micro_credential_id', filters.microCredentialId);
  if (filters.cohortId) qs.set('cohort_id', filters.cohortId);
  if (filters.from) qs.set('from', filters.from);
  if (filters.to) qs.set('to', filters.to);
  const q = qs.toString();
  const rows = [
    [t('export.powerBi.title')],
    [t('export.powerBi.step1')],
    [t('export.powerBi.step2')],
    [''],
    [t('export.powerBi.apiLabel'), apiPath + (q ? `?${q}` : '')],
    [''],
    [t('export.powerBi.authNote')],
    [new Date().toISOString()],
  ];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, 'PowerBI');
}

/**
 * Download a server-rendered Excel analytics report (Arabic/RTL, multi-sheet).
 * @param {{ filters: object }} params
 */
export async function exportAnalyticsExcel({ filters }) {
  const { blob, filename } = await downloadAnalyticsExcel(filters);
  downloadBlob(blob, filename);
}
/**
 * Same tables as Excel + PowerBI sheet with import / API hints.
 * @param {{ data: object; filters: object; t: (k: string, o?: object) => string }} params
 */
export async function exportAnalyticsPowerBi({ data, filters, t }) {
  const XLSX = await loadXlsx();
  const wb = buildWorkbook(XLSX, data, filters, t);
  appendPowerBiReadmeSheet(XLSX, wb, filters, t);
  const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  downloadBlob(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `lms-analytics-powerbi-${stamp}.xlsx`);
}

/**
 * Download a server-rendered PDF report (Arabic/RTL safe via Chromium).
 * @param {{ filters: object; lang?: string }} params
 */
export async function exportAnalyticsPdf({ filters, lang = 'ar' }) {
  const { blob, filename } = await downloadAnalyticsPdf(filters, lang);
  downloadBlob(blob, filename);
}
