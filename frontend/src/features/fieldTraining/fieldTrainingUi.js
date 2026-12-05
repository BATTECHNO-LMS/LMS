/** Shared UI helpers for field training pages (no API logic). */

export const FT_EMPTY = Object.freeze({
  unavailable: 'غير متوفر',
  unspecified: 'غير محدد',
  none: 'لا يوجد',
  notRequired: 'غير مطلوب',
  loading: '…',
});

export function getOpportunityUniversityLabel(opportunity, unspecifiedLabel = 'غير محدد') {
  if (opportunity?.university?.name) return opportunity.university.name;
  const legacy = String(opportunity?.organization_name ?? '').trim();
  if (legacy) return legacy;
  return unspecifiedLabel;
}

export function getOpportunitySpecialtyLabel(opportunity, lang = 'ar', unspecifiedLabel = 'غير محدد') {
  const spec = opportunity?.specialty;
  if (!spec) return unspecifiedLabel;
  const useAr = lang === 'ar' || lang.startsWith('ar');
  if (useAr) return spec.name_ar || spec.name_en || unspecifiedLabel;
  return spec.name_en || spec.name_ar || unspecifiedLabel;
}

export function applicationBadgeVariant(status) {
  if (status === 'approved') return 'success';
  if (status === 'rejected') return 'danger';
  if (status === 'cancelled') return 'muted';
  if (status === 'pending') return 'warning';
  return 'muted';
}

export function opportunityStatusVariant(status) {
  if (status === 'published') return 'success';
  if (status === 'in_progress') return 'info';
  if (status === 'archived') return 'muted';
  return 'warning';
}

export function trainingStatusVariant(status) {
  if (status === 'completed' || status === 'eligible_for_completion') return 'success';
  if (status === 'expelled' || status === 'failed') return 'danger';
  if (status === 'pre_assessment_pending' || status === 'post_assessment_pending') return 'warning';
  if (status === 'in_training' || status === 'task_submitted') return 'info';
  return 'muted';
}

export function taskProgressVariant(status) {
  if (status === 'completed') return 'success';
  if (status === 'in_progress') return 'warning';
  return 'muted';
}

export function getApplicationTabKey(status) {
  if (!status || status === 'cancelled') return 'not_applied';
  return status;
}

export function canApplyToOpportunity(opp) {
  const st = opp?.my_application_status;
  return !st || st === 'cancelled';
}

export function computeStudentListStats(opportunities) {
  const list = opportunities ?? [];
  let pending = 0;
  let approved = 0;
  list.forEach((o) => {
    if (o.my_application_status === 'pending') pending += 1;
    if (o.my_application_status === 'approved') approved += 1;
  });
  return {
    available: list.length,
    pending,
    approved,
  };
}

export function computeAdminListStats(rows) {
  const list = rows ?? [];
  let published = 0;
  let draft = 0;
  let pendingApps = 0;
  let approvedApps = 0;
  list.forEach((r) => {
    if (r.status === 'published') published += 1;
    if (r.status === 'draft') draft += 1;
    pendingApps += Number(r.pending_applications_count ?? 0);
    approvedApps += Number(r.approved_applications_count ?? 0);
  });
  return {
    total: list.length,
    published,
    draft,
    pendingApps,
    approvedApps,
  };
}

export function computeApplicationStats(applications) {
  const list = applications ?? [];
  return {
    total: list.length,
    pending: list.filter((a) => a.status === 'pending').length,
    approved: list.filter((a) => a.status === 'approved').length,
    rejected: list.filter((a) => a.status === 'rejected').length,
  };
}

export function filterOpportunitiesByTab(opportunities, tab) {
  if (!tab || tab === 'all') return opportunities;
  return opportunities.filter((o) => {
    const key = getApplicationTabKey(o.my_application_status);
    if (tab === 'not_applied') return key === 'not_applied';
    return key === tab;
  });
}

export function formatFtDate(value) {
  if (!value) return null;
  const s = String(value);
  return s.length >= 10 ? s.slice(0, 10) : s;
}

export function formatFtDateRange(start, end, lng = 'ar') {
  const a = formatFtDate(start);
  const b = formatFtDate(end);
  if (!String(lng || 'ar').startsWith('ar')) {
    if (a && b) return `${a} – ${b}`;
    if (a) return `From ${a}`;
    if (b) return `Until ${b}`;
    return null;
  }
  if (a && b) return `من ${a} إلى ${b}`;
  if (a) return `من ${a}`;
  if (b) return `حتى ${b}`;
  return null;
}

export function truncateText(text, max = 120) {
  const s = String(text ?? '').trim();
  if (!s) return '';
  if (s.length <= max) return s;
  return `${s.slice(0, max)}…`;
}

/** Initials for student avatar circles (Arabic/Latin names). */
export function getStudentInitials(name) {
  const s = String(name ?? '').trim();
  if (!s) return '؟';
  const parts = s.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
  }
  return s.slice(0, 2).toUpperCase();
}

/** Replace empty/dash placeholders with a human-readable fallback. */
export function displayFieldValue(value, fallback = FT_EMPTY.unavailable) {
  const s = String(value ?? '').trim();
  if (!s || s === '—' || s === '–' || s === '-' || s === 'undefined' || s === 'null') return fallback;
  return s;
}
