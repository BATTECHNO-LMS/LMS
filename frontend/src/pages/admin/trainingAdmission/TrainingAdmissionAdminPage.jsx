import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { CalendarRange, ClipboardList, LayoutDashboard, Users } from 'lucide-react';
import { AdminPageHeader, SectionCard } from '../../../components/admin/index.js';
import { Button } from '../../../components/common/Button.jsx';
import { DataTable } from '../../../components/tables/DataTable.jsx';
import { useLocale } from '../../../features/locale/index.js';
import {
  fetchAdmissionOverview,
  fetchAdmissionApplications,
  fetchAdmissionApplication,
  fetchAdmissionCampaigns,
  upsertAdmissionCampaign,
  fetchAdmissionGroups,
  upsertAdmissionGroup,
  fetchAdmissionRooms,
  upsertAdmissionRoom,
  fetchAdmissionResource,
  saveAdmissionResource,
  previewAdmissionSchedule,
  commitAdmissionSchedule,
  transitionAdmissionApplication,
} from '../../../features/trainingAdmission/trainingAdmission.api.js';
import './training-admission-admin.css';

const TABS = [
  ['overview', '', 'نظرة عامة', 'Overview'],
  ['applications', '/applications', 'طلبات التدريب', 'Applications'],
  ['campaigns', '/campaigns', 'حملات القبول', 'Campaigns'],
  ['pathways', '/pathways', 'المسارات', 'Pathways'],
  ['institutions', '/institutions', 'المدارس', 'Schools'],
  ['groups', '/groups', 'المجموعات', 'Groups'],
  ['scheduling', '/scheduling', 'مركز الجدولة', 'Scheduling'],
  ['calendar', '/calendar', 'الجلسات', 'Sessions'],
  ['trainers', '/trainers', 'المدربون', 'Trainers'],
  ['rooms', '/rooms', 'القاعات', 'Rooms'],
  ['waitlists', '/waitlists', 'قائمة الانتظار', 'Waiting list'],
  ['reports', '/reports', 'التقارير', 'Reports'],
].map(([id, suffix, ar, en]) => ({ id, path: `/admin/training-admission${suffix}`, ar, en }));

const LABELS = {
  UNIVERSITY_FT: ['تدريب ميداني جامعي', 'University field training'],
  BTEC_IT: ['BTEC تكنولوجيا المعلومات', 'BTEC IT'],
  BTEC_BUSINESS: ['BTEC الأعمال', 'BTEC Business'],
  OTHER: ['أخرى', 'Other'],
  FACE_TO_FACE: ['وجاهي', 'Face-to-face'],
  ONLINE: ['عن بُعد', 'Online'],
  HYBRID: ['مدمج', 'Hybrid'],
  SUBMITTED: ['جديد', 'Submitted'],
  UNDER_REVIEW: ['قيد المراجعة', 'Under review'],
  INFORMATION_REQUIRED: ['مطلوب معلومات', 'Information required'],
  PRE_ACCEPTED: ['قبول أولي', 'Pre-accepted'],
  WAITING_FOR_SCHEDULE: ['بانتظار الجدولة', 'Awaiting schedule'],
  WAITLISTED: ['قائمة الانتظار', 'Waitlisted'],
  SCHEDULE_PROPOSED: ['جدول مقترح', 'Schedule proposed'],
  AWAITING_CONFIRMATION: ['بانتظار التأكيد', 'Awaiting confirmation'],
  CONFIRMED: ['مؤكد', 'Confirmed'],
  ENROLLED: ['مسجّل', 'Enrolled'],
  IN_TRAINING: ['قيد التدريب', 'In training'],
  COMPLETED: ['مكتمل', 'Completed'],
  REJECTED: ['مرفوض', 'Rejected'],
  WITHDRAWN: ['منسحب', 'Withdrawn'],
  CANCELLED: ['ملغى', 'Cancelled'],
  draft: ['مسودة', 'Draft'],
  published: ['منشورة', 'Published'],
  closed: ['مغلقة', 'Closed'],
  archived: ['مؤرشفة', 'Archived'],
  open: ['مفتوحة', 'Open'],
  full: ['ممتلئة', 'Full'],
  in_progress: ['جارية', 'In progress'],
  completed: ['مكتملة', 'Completed'],
  cancelled: ['ملغاة', 'Cancelled'],
  scheduled: ['مجدولة', 'Scheduled'],
  sun: ['الأحد', 'Sun'],
  mon: ['الاثنين', 'Mon'],
  tue: ['الثلاثاء', 'Tue'],
  wed: ['الأربعاء', 'Wed'],
  thu: ['الخميس', 'Thu'],
  fri: ['الجمعة', 'Fri'],
  sat: ['السبت', 'Sat'],
  morning: ['صباحًا', 'Morning'],
  midday: ['ظهرًا', 'Midday'],
  afternoon: ['بعد الظهر', 'Afternoon'],
  evening: ['مساءً', 'Evening'],
  any: ['أي وقت', 'Any time'],
};

const CATEGORIES = ['UNIVERSITY_FT', 'BTEC_IT', 'BTEC_BUSINESS'];
const DELIVERY = ['FACE_TO_FACE', 'ONLINE', 'HYBRID'];
const APP_STATUSES = ['SUBMITTED', 'UNDER_REVIEW', 'INFORMATION_REQUIRED', 'PRE_ACCEPTED', 'WAITING_FOR_SCHEDULE', 'WAITLISTED', 'SCHEDULE_PROPOSED', 'AWAITING_CONFIRMATION', 'CONFIRMED', 'ENROLLED', 'IN_TRAINING', 'COMPLETED', 'REJECTED', 'WITHDRAWN', 'CANCELLED'];
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const PERIODS = ['morning', 'midday', 'afternoon', 'evening', 'any'];
const PAGE_SIZE = 25;

const EMPTY_CAMPAIGN = { code: '', name_ar: '', name_en: '', status: 'draft', public_visible: true, categories: CATEGORIES, delivery_modes: DELIVERY, opens_at: '', closes_at: '', capacity_limit: '' };
const EMPTY_GROUP = { code: '', nameAr: '', nameEn: '', category: 'UNIVERSITY_FT', deliveryMode: 'FACE_TO_FACE', maxCapacity: 20, requiredHours: 160, status: 'open', days: [], period: 'morning', startsOn: '', endsOn: '', roomId: '', trainerProfileId: '' };
const EMPTY_ROOM = { nameAr: '', nameEn: '', seatCapacity: 20, computerCount: '' };
const EMPTY_PATHWAY = { code: '', nameAr: '', nameEn: '', categories: CATEGORIES };
const EMPTY_SCHOOL = { nameAr: '', nameEn: '', governorate: '' };
const EMPTY_TRAINER = { email: '', specializations: '', maxWeeklyHours: 30 };
const EMPTY_SESSION = { groupId: '', titleAr: '', startsAt: '', endsAt: '' };

const day = (value) => (value ? String(value).slice(0, 10) : '');
const errorText = (err) => err?.response?.data?.message || err?.message || 'Error';

function Field({ label, children }) {
  return (
    <label className="ta-admin__field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export function TrainingAdmissionAdminPage() {
  const { isArabic } = useLocale();
  const tr = (ar, en) => (isArabic ? ar : en);
  const label = (code) => (LABELS[code] ? LABELS[code][isArabic ? 0 : 1] : code);
  const name = (row) => (row ? (isArabic ? row.name_ar : row.name_en || row.name_ar) : '—');
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const tab = [...TABS].reverse().find((t) => location.pathname === t.path || location.pathname.startsWith(`${t.path}/`))?.id || 'overview';

  const [data, setData] = useState({ overview: null, campaigns: [], groups: [], rooms: [], pathways: [], schools: [], trainers: [], sessions: [] });
  const [applications, setApplications] = useState({ rows: [], total: 0 });
  const [detail, setDetail] = useState(null);
  const [preview, setPreview] = useState(null);
  const [scheduleCampaign, setScheduleCampaign] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [campaign, setCampaign] = useState(EMPTY_CAMPAIGN);
  const [group, setGroup] = useState(EMPTY_GROUP);
  const [room, setRoom] = useState(EMPTY_ROOM);
  const [pathway, setPathway] = useState(EMPTY_PATHWAY);
  const [school, setSchool] = useState(EMPTY_SCHOOL);
  const [trainer, setTrainer] = useState(EMPTY_TRAINER);
  const [session, setSession] = useState(EMPTY_SESSION);

  const statusFilter = tab === 'waitlists' ? 'WAITLISTED' : params.get('status') || '';
  const categoryFilter = params.get('category') || '';
  const search = params.get('q') || '';
  const page = Number(params.get('page') || 1);

  const loadCore = useCallback(async () => {
    try {
      const [overview, campaigns, groups, rooms, pathways, schools, trainers, sessions] = await Promise.all([
        fetchAdmissionOverview(),
        fetchAdmissionCampaigns(),
        fetchAdmissionGroups(),
        fetchAdmissionRooms(),
        fetchAdmissionResource('pathways'),
        fetchAdmissionResource('schools'),
        fetchAdmissionResource('trainers'),
        fetchAdmissionResource('sessions'),
      ]);
      setData({ overview, campaigns, groups, rooms, pathways, schools, trainers, sessions });
    } catch (err) {
      setError(errorText(err));
    }
  }, []);

  const loadApplications = useCallback(async () => {
    try {
      setApplications(await fetchAdmissionApplications({
        status: statusFilter || undefined,
        category: categoryFilter || undefined,
        q: search || undefined,
        page,
        pageSize: PAGE_SIZE,
      }));
    } catch (err) {
      setError(errorText(err));
    }
  }, [statusFilter, categoryFilter, search, page]);

  useEffect(() => { loadCore(); }, [loadCore]);
  useEffect(() => {
    if (tab === 'applications' || tab === 'waitlists') loadApplications();
    setDetail(null);
  }, [tab, loadApplications]);

  async function run(action) {
    setBusy(true);
    setError(null);
    try {
      await action();
      await loadCore();
      if (tab === 'applications' || tab === 'waitlists') await loadApplications();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const submit = (action) => (e) => {
    e.preventDefault();
    run(action);
  };
  const bind = (state, setState, key) => ({
    value: state[key] ?? '',
    onChange: (e) => setState((s) => ({ ...s, [key]: e.target.value })),
  });
  const options = (codes) => codes.map((c) => <option key={c} value={c}>{label(c)}</option>);
  const toggles = (codes, selected, onChange) => (
    <div className="ta-admin__toggles">
      {codes.map((c) => (
        <label key={c}>
          <input
            type="checkbox"
            checked={selected.includes(c)}
            onChange={(e) => onChange(e.target.checked ? [...selected, c] : selected.filter((x) => x !== c))}
          />
          {label(c)}
        </label>
      ))}
    </div>
  );
  const setFilter = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next);
  };
  const saveLabel = tr('حفظ', 'Save');
  const editLabel = tr('تعديل', 'Edit');
  const cancelLabel = tr('إلغاء', 'Cancel');
  const empty = <p className="ta-admin__muted">{tr('لا توجد سجلات بعد.', 'No records yet.')}</p>;

  const metrics = useMemo(() => {
    const m = data.overview;
    const count = (s) => (m ? m.byStatus?.[s] ?? 0 : '—');
    return [
      ['total', isArabic ? 'إجمالي الطلبات' : 'Total applications', m ? m.total : '—'],
      ...['SUBMITTED', 'UNDER_REVIEW', 'PRE_ACCEPTED', 'WAITING_FOR_SCHEDULE', 'WAITLISTED', 'SCHEDULE_PROPOSED', 'CONFIRMED', 'ENROLLED']
        .map((s) => [s, LABELS[s][isArabic ? 0 : 1], count(s)]),
    ];
  }, [data.overview, isArabic]);

  const metricGrid = (
    <div className="ta-admin__metrics">
      {metrics.map(([key, text, value]) => (
        <div key={key} className="ta-admin__metric"><span>{text}</span><strong>{value}</strong></div>
      ))}
    </div>
  );

  const openDetail = (id) => run(async () => setDetail(await fetchAdmissionApplication(id)));
  const transition = (id, status) => run(async () => {
    await transitionAdmissionApplication(id, { status });
    if (detail?.id === id) setDetail(await fetchAdmissionApplication(id));
  });

  const appColumns = [
    { key: 'reference_code', label: tr('المرجع', 'Reference') },
    { key: 'full_name_ar', label: tr('الاسم', 'Name') },
    { key: 'category', label: tr('الفئة', 'Category'), render: (r) => label(r.category) },
    { key: 'pathway', label: tr('المسار', 'Pathway'), render: (r) => name(r.pathway) },
    { key: 'status', label: tr('الحالة', 'Status'), render: (r) => label(r.status) },
    {
      key: 'actions',
      label: tr('إجراءات', 'Actions'),
      render: (r) => (
        <div className="ta-admin__row-actions">
          <Button size="sm" variant="outline" disabled={busy} onClick={() => openDetail(r.id)}>{tr('عرض', 'View')}</Button>
          {(r.allowed_transitions || []).length ? (
            <select aria-label={tr('تغيير الحالة', 'Change status')} value="" disabled={busy} onChange={(e) => e.target.value && transition(r.id, e.target.value)}>
              <option value="">{tr('تغيير الحالة', 'Change status')}</option>
              {options(r.allowed_transitions)}
            </select>
          ) : null}
        </div>
      ),
    },
  ];

  const campaignId = scheduleCampaign || data.campaigns[0]?.id || '';
  const groupCampaign = group.campaignId || data.campaigns[0]?.id || '';
  const groupPathway = group.pathwayId || data.pathways.find((p) => p.is_active)?.id || '';
  const trainerName = (id) => data.trainers.find((t) => t.id === id)?.user?.full_name || '—';

  return (
    <div className="ta-admin">
      <AdminPageHeader
        title={tr('القبول والجدولة التدريبية', 'Training Admission & Scheduling')}
        description={tr('إدارة طلبات التدريب والمجموعات والجدولة', 'Manage training applications, groups, and scheduling')}
        icon={ClipboardList}
      />
      <nav className="ta-admin__tabs" aria-label={tr('أقسام القبول', 'Admission sections')}>
        {TABS.map((item) => (
          <Link key={item.id} to={item.path} className={`ta-admin__tab ${tab === item.id ? 'is-active' : ''}`} aria-current={tab === item.id ? 'page' : undefined}>
            {tr(item.ar, item.en)}
          </Link>
        ))}
      </nav>
      {error ? <div className="ta-admin__error" role="alert">{error}</div> : null}

      {tab === 'overview' ? (
        <SectionCard title={tr('مؤشرات التشغيل', 'Operational metrics')} icon={LayoutDashboard}>{metricGrid}</SectionCard>
      ) : null}

      {tab === 'applications' || tab === 'waitlists' ? (
        <SectionCard title={tab === 'waitlists' ? tr('قائمة الانتظار', 'Waiting list') : tr('طلبات التدريب', 'Training applications')} icon={Users}>
          <div className="ta-admin__filters">
            {tab === 'applications' ? (
              <select aria-label={tr('الحالة', 'Status')} value={statusFilter} onChange={(e) => setFilter('status', e.target.value)}>
                <option value="">{tr('كل الحالات', 'All statuses')}</option>
                {options(APP_STATUSES)}
              </select>
            ) : null}
            <select aria-label={tr('الفئة', 'Category')} value={categoryFilter} onChange={(e) => setFilter('category', e.target.value)}>
              <option value="">{tr('كل الفئات', 'All categories')}</option>
              {options(CATEGORIES)}
            </select>
            <input
              type="search"
              aria-label={tr('بحث', 'Search')}
              placeholder={tr('ابحث بالاسم أو البريد أو المرجع', 'Search name, email or reference')}
              defaultValue={search}
              onKeyDown={(e) => e.key === 'Enter' && setFilter('q', e.currentTarget.value.trim())}
              onBlur={(e) => e.currentTarget.value.trim() !== search && setFilter('q', e.currentTarget.value.trim())}
            />
          </div>
          <DataTable columns={appColumns} rows={applications.rows || []} emptyTitle={tr('لا توجد طلبات', 'No applications')} emptyDescription={tr('لم يتم العثور على طلبات مطابقة.', 'No matching applications were found.')} />
          <div className="ta-admin__row-actions">
            <span className="ta-admin__muted">{tr('الإجمالي', 'Total')}: {applications.total}</span>
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setFilter('page', String(page - 1))}>{tr('السابق', 'Previous')}</Button>
            <Button size="sm" variant="outline" disabled={page * PAGE_SIZE >= applications.total} onClick={() => setFilter('page', String(page + 1))}>{tr('التالي', 'Next')}</Button>
          </div>
          {detail ? (
            <div className="ta-admin__detail">
              <h3>{detail.full_name_ar} · <span dir="ltr">{detail.reference_code}</span></h3>
              <dl>
                {[
                  [tr('البريد الإلكتروني', 'Email'), detail.email],
                  [tr('الهاتف', 'Phone'), detail.phone],
                  [tr('الحملة', 'Campaign'), name(detail.campaign)],
                  [tr('الجامعة / المدرسة', 'University / school'), detail.university_label || (detail.school ? name(detail.school) : detail.school_label_suggested)],
                  [tr('الكلية', 'Faculty'), detail.faculty_label],
                  [tr('التخصص', 'Major'), detail.major_label],
                  [tr('الساعات المطلوبة', 'Required hours'), detail.required_hours],
                  [tr('نمط التدريب', 'Delivery mode'), label(detail.delivery_mode)],
                  [tr('التوفر', 'Availability'), DAYS.filter((d) => detail.availability_json?.hard?.[d]?.length).map((d) => `${label(d)} (${[].concat(detail.availability_json.hard[d]).map(label).join(tr('، ', ', '))})`).join(' · ')],
                  [tr('المجموعة', 'Group'), detail.assignments?.filter((a) => ['proposed', 'confirmed'].includes(a.status)).map((a) => a.group.code).join(', ')],
                ].map(([k, val]) => (<div key={k}><dt>{k}</dt><dd>{val || '—'}</dd></div>))}
              </dl>
              <h4>{tr('سجل الحالات', 'Status history')}</h4>
              <ul className="ta-admin__list">
                {detail.status_history.map((ev) => (
                  <li key={ev.id}>{label(ev.to_status)} · {new Date(ev.created_at).toLocaleString(isArabic ? 'ar-JO' : 'en-GB')}</li>
                ))}
              </ul>
              <Button variant="outline" onClick={() => setDetail(null)}>{tr('إغلاق', 'Close')}</Button>
            </div>
          ) : null}
        </SectionCard>
      ) : null}

      {tab === 'campaigns' ? (
        <SectionCard title={tr('حملات القبول', 'Admission campaigns')}>
          <form className="ta-admin__form" onSubmit={submit(async () => {
            await upsertAdmissionCampaign({ ...campaign, opens_at: campaign.opens_at || null, closes_at: campaign.closes_at ? `${campaign.closes_at}T23:59:59+03:00` : null });
            setCampaign(EMPTY_CAMPAIGN);
          })}>
            <Field label={tr('الرمز', 'Code')}><input required {...bind(campaign, setCampaign, 'code')} /></Field>
            <Field label={tr('الاسم بالعربية', 'Arabic name')}><input required {...bind(campaign, setCampaign, 'name_ar')} /></Field>
            <Field label={tr('الاسم بالإنجليزية', 'English name')}><input required {...bind(campaign, setCampaign, 'name_en')} /></Field>
            <Field label={tr('الحالة', 'Status')}><select {...bind(campaign, setCampaign, 'status')}>{options(['draft', 'published', 'closed', 'archived'])}</select></Field>
            <Field label={tr('تاريخ الفتح', 'Opens')}><input type="date" {...bind(campaign, setCampaign, 'opens_at')} /></Field>
            <Field label={tr('تاريخ الإغلاق', 'Closes')}><input type="date" {...bind(campaign, setCampaign, 'closes_at')} /></Field>
            <Field label={tr('الحد الأقصى للطلبات', 'Application limit')}><input type="number" min={1} {...bind(campaign, setCampaign, 'capacity_limit')} /></Field>
            <div className="ta-admin__field ta-admin__field--wide"><span>{tr('الفئات', 'Categories')}</span>{toggles(CATEGORIES, campaign.categories, (c) => setCampaign((s) => ({ ...s, categories: c })))}</div>
            <div className="ta-admin__field ta-admin__field--wide"><span>{tr('أنماط التدريب', 'Delivery modes')}</span>{toggles(DELIVERY, campaign.delivery_modes, (c) => setCampaign((s) => ({ ...s, delivery_modes: c })))}</div>
            <div className="ta-admin__row-actions">
              <Button type="submit" disabled={busy}>{saveLabel}</Button>
              {campaign.id ? <Button type="button" variant="outline" onClick={() => setCampaign(EMPTY_CAMPAIGN)}>{cancelLabel}</Button> : null}
            </div>
          </form>
          <ul className="ta-admin__list">
            {data.campaigns.map((c) => (
              <li key={c.id} className="ta-admin__item">
                <span><strong>{name(c)}</strong> · {c.code} · {label(c.status)}</span>
                <Button size="sm" variant="outline" onClick={() => {
                  const { pathways: _p, created_at: _c, updated_at: _u, created_by_id: _b, ...rest } = c;
                  setCampaign({ ...rest, public_visible: true, opens_at: day(c.opens_at), closes_at: day(c.closes_at), capacity_limit: c.capacity_limit ?? '' });
                }}>{editLabel}</Button>
              </li>
            ))}
          </ul>
          {!data.campaigns.length ? empty : null}
        </SectionCard>
      ) : null}

      {tab === 'pathways' ? (
        <SectionCard title={tr('مسارات التدريب', 'Training pathways')}>
          <form className="ta-admin__form" onSubmit={submit(async () => { await saveAdmissionResource('pathways', pathway); setPathway(EMPTY_PATHWAY); })}>
            <Field label={tr('الرمز', 'Code')}><input required {...bind(pathway, setPathway, 'code')} /></Field>
            <Field label={tr('الاسم بالعربية', 'Arabic name')}><input required {...bind(pathway, setPathway, 'nameAr')} /></Field>
            <Field label={tr('الاسم بالإنجليزية', 'English name')}><input required {...bind(pathway, setPathway, 'nameEn')} /></Field>
            <div className="ta-admin__field ta-admin__field--wide"><span>{tr('الفئات', 'Categories')}</span>{toggles(CATEGORIES, pathway.categories, (c) => setPathway((s) => ({ ...s, categories: c })))}</div>
            <div className="ta-admin__row-actions">
              <Button type="submit" disabled={busy}>{saveLabel}</Button>
              {pathway.id ? <Button type="button" variant="outline" onClick={() => setPathway(EMPTY_PATHWAY)}>{cancelLabel}</Button> : null}
            </div>
          </form>
          <ul className="ta-admin__list">
            {data.pathways.map((p) => {
              const form = { id: p.id, campaignId: p.campaign_id, code: p.code, nameAr: p.name_ar, nameEn: p.name_en, categories: p.categories, deliveryModes: p.delivery_modes.length ? p.delivery_modes : DELIVERY, isActive: p.is_active };
              return (
                <li key={p.id} className="ta-admin__item">
                  <span><strong>{name(p)}</strong> · {p.categories.map(label).join(tr('، ', ', '))} · {p.is_active ? tr('نشط', 'Active') : tr('متوقف', 'Inactive')}</span>
                  <span className="ta-admin__row-actions">
                    <Button size="sm" variant="outline" onClick={() => setPathway(form)}>{editLabel}</Button>
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => saveAdmissionResource('pathways', { ...form, isActive: !p.is_active }))}>{p.is_active ? tr('إيقاف', 'Deactivate') : tr('تفعيل', 'Activate')}</Button>
                  </span>
                </li>
              );
            })}
          </ul>
        </SectionCard>
      ) : null}

      {tab === 'institutions' ? (
        <SectionCard title={tr('مدارس BTEC', 'BTEC schools')}>
          <form className="ta-admin__form" onSubmit={submit(async () => { await saveAdmissionResource('schools', school); setSchool(EMPTY_SCHOOL); })}>
            <Field label={tr('الاسم بالعربية', 'Arabic name')}><input required {...bind(school, setSchool, 'nameAr')} /></Field>
            <Field label={tr('الاسم بالإنجليزية', 'English name')}><input {...bind(school, setSchool, 'nameEn')} /></Field>
            <Field label={tr('المحافظة', 'Governorate')}><input {...bind(school, setSchool, 'governorate')} /></Field>
            <div className="ta-admin__row-actions">
              <Button type="submit" disabled={busy}>{saveLabel}</Button>
              {school.id ? <Button type="button" variant="outline" onClick={() => setSchool(EMPTY_SCHOOL)}>{cancelLabel}</Button> : null}
            </div>
          </form>
          <ul className="ta-admin__list">
            {data.schools.map((s) => {
              const form = { id: s.id, nameAr: s.name_ar, nameEn: s.name_en || '', governorate: s.governorate || '', supportsBtecIt: s.supports_btec_it, supportsBtecBiz: s.supports_btec_biz, isVerified: s.is_verified, isActive: s.is_active };
              return (
                <li key={s.id} className="ta-admin__item">
                  <span><strong>{name(s)}</strong> · {s.governorate || '—'} · {s.is_active ? tr('نشطة', 'Active') : tr('متوقفة', 'Inactive')}</span>
                  <span className="ta-admin__row-actions">
                    <Button size="sm" variant="outline" onClick={() => setSchool(form)}>{editLabel}</Button>
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => saveAdmissionResource('schools', { ...form, isActive: !s.is_active }))}>{s.is_active ? tr('إيقاف', 'Deactivate') : tr('تفعيل', 'Activate')}</Button>
                  </span>
                </li>
              );
            })}
          </ul>
          {!data.schools.length ? empty : null}
        </SectionCard>
      ) : null}

      {tab === 'groups' ? (
        <SectionCard title={tr('مجموعات التدريب', 'Training groups')}>
          <form className="ta-admin__form" onSubmit={submit(async () => {
            const { days, period, ...rest } = group;
            await upsertAdmissionGroup({ ...rest, campaignId: groupCampaign, pathwayId: groupPathway, weeklySchedule: Object.fromEntries(days.map((d) => [d, [period]])) });
            setGroup(EMPTY_GROUP);
          })}>
            <Field label={tr('الحملة', 'Campaign')}><select required value={groupCampaign} onChange={(e) => setGroup((s) => ({ ...s, campaignId: e.target.value }))}>{data.campaigns.map((c) => <option key={c.id} value={c.id}>{name(c)}</option>)}</select></Field>
            <Field label={tr('المسار', 'Pathway')}><select required value={groupPathway} onChange={(e) => setGroup((s) => ({ ...s, pathwayId: e.target.value }))}>{data.pathways.filter((p) => p.is_active).map((p) => <option key={p.id} value={p.id}>{name(p)}</option>)}</select></Field>
            <Field label={tr('الرمز', 'Code')}><input required {...bind(group, setGroup, 'code')} /></Field>
            <Field label={tr('الاسم بالعربية', 'Arabic name')}><input required {...bind(group, setGroup, 'nameAr')} /></Field>
            <Field label={tr('الاسم بالإنجليزية', 'English name')}><input {...bind(group, setGroup, 'nameEn')} /></Field>
            <Field label={tr('الفئة', 'Category')}><select {...bind(group, setGroup, 'category')}>{options(CATEGORIES)}</select></Field>
            <Field label={tr('نمط التدريب', 'Delivery mode')}><select {...bind(group, setGroup, 'deliveryMode')}>{options(DELIVERY)}</select></Field>
            <Field label={tr('السعة', 'Capacity')}><input type="number" min={1} required {...bind(group, setGroup, 'maxCapacity')} /></Field>
            <Field label={tr('الساعات', 'Hours')}><input type="number" min={0} required {...bind(group, setGroup, 'requiredHours')} /></Field>
            <Field label={tr('البداية', 'Starts')}><input type="date" {...bind(group, setGroup, 'startsOn')} /></Field>
            <Field label={tr('النهاية', 'Ends')}><input type="date" {...bind(group, setGroup, 'endsOn')} /></Field>
            <Field label={tr('القاعة', 'Room')}><select {...bind(group, setGroup, 'roomId')}><option value="">—</option>{data.rooms.map((r) => <option key={r.id} value={r.id}>{name(r)}</option>)}</select></Field>
            <Field label={tr('المدرب', 'Trainer')}><select {...bind(group, setGroup, 'trainerProfileId')}><option value="">—</option>{data.trainers.filter((t) => t.is_active).map((t) => <option key={t.id} value={t.id}>{t.user?.full_name}</option>)}</select></Field>
            <Field label={tr('الحالة', 'Status')}><select {...bind(group, setGroup, 'status')}>{options(['draft', 'open', 'full', 'in_progress', 'completed', 'cancelled'])}</select></Field>
            <Field label={tr('الفترة', 'Period')}><select {...bind(group, setGroup, 'period')}>{options(PERIODS)}</select></Field>
            <div className="ta-admin__field ta-admin__field--wide"><span>{tr('أيام التدريب', 'Training days')}</span>{toggles(DAYS, group.days, (d) => setGroup((s) => ({ ...s, days: d })))}</div>
            <div className="ta-admin__row-actions">
              <Button type="submit" disabled={busy || !groupCampaign}>{saveLabel}</Button>
              {group.id ? <Button type="button" variant="outline" onClick={() => setGroup(EMPTY_GROUP)}>{cancelLabel}</Button> : null}
            </div>
          </form>
          <ul className="ta-admin__list">
            {data.groups.map((g) => (
              <li key={g.id} className="ta-admin__item">
                <span>
                  <strong>{g.code}</strong> · {name(g)} · {label(g.status)} · {tr('مؤكد', 'Confirmed')} {g.confirmed_seats} · {tr('محجوز', 'Held')} {g.reserved_seats} / {g.max_capacity}
                  {g.room ? ` · ${name(g.room)}` : ''}{g.trainer_profile_id ? ` · ${trainerName(g.trainer_profile_id)}` : ''}
                </span>
                <Button size="sm" variant="outline" onClick={() => {
                  const schedule = g.weekly_schedule || {};
                  const days = Object.keys(schedule);
                  setGroup({ id: g.id, campaignId: g.campaign_id, pathwayId: g.pathway_id, code: g.code, nameAr: g.name_ar, nameEn: g.name_en, category: g.category, deliveryMode: g.delivery_mode, maxCapacity: g.max_capacity, minCapacity: g.min_capacity, requiredHours: g.required_hours, status: g.status, startsOn: day(g.starts_on), endsOn: day(g.ends_on), roomId: g.room_id || '', trainerProfileId: g.trainer_profile_id || '', days, period: schedule[days[0]]?.[0] || 'morning' });
                }}>{editLabel}</Button>
              </li>
            ))}
          </ul>
          {!data.groups.length ? empty : null}
        </SectionCard>
      ) : null}

      {tab === 'rooms' ? (
        <SectionCard title={tr('قاعات التدريب', 'Training rooms')}>
          <form className="ta-admin__form" onSubmit={submit(async () => { await upsertAdmissionRoom(room); setRoom(EMPTY_ROOM); })}>
            <Field label={tr('الاسم بالعربية', 'Arabic name')}><input required {...bind(room, setRoom, 'nameAr')} /></Field>
            <Field label={tr('الاسم بالإنجليزية', 'English name')}><input {...bind(room, setRoom, 'nameEn')} /></Field>
            <Field label={tr('عدد المقاعد', 'Seats')}><input type="number" min={1} required {...bind(room, setRoom, 'seatCapacity')} /></Field>
            <Field label={tr('عدد الحواسيب', 'Computers')}><input type="number" min={0} {...bind(room, setRoom, 'computerCount')} /></Field>
            <div className="ta-admin__row-actions">
              <Button type="submit" disabled={busy}>{saveLabel}</Button>
              {room.id ? <Button type="button" variant="outline" onClick={() => setRoom(EMPTY_ROOM)}>{cancelLabel}</Button> : null}
            </div>
          </form>
          <ul className="ta-admin__list">
            {data.rooms.map((r) => (
              <li key={r.id} className="ta-admin__item">
                <span><strong>{name(r)}</strong> · {tr('مقاعد', 'Seats')} {r.seat_capacity} · {tr('حواسيب', 'Computers')} {r.computer_count ?? '—'}</span>
                <Button size="sm" variant="outline" onClick={() => setRoom({ id: r.id, nameAr: r.name_ar, nameEn: r.name_en || '', locationAr: r.location_ar, locationEn: r.location_en, seatCapacity: r.seat_capacity, computerCount: r.computer_count ?? '', isActive: r.is_active })}>{editLabel}</Button>
              </li>
            ))}
          </ul>
          {!data.rooms.length ? empty : null}
        </SectionCard>
      ) : null}

      {tab === 'trainers' ? (
        <SectionCard title={tr('المدربون', 'Trainers')}>
          <form className="ta-admin__form" onSubmit={submit(async () => {
            await saveAdmissionResource('trainers', { ...trainer, specializations: trainer.specializations.split(',').map((s) => s.trim()).filter(Boolean) });
            setTrainer(EMPTY_TRAINER);
          })}>
            <Field label={tr('بريد حساب المدرب', 'Trainer account email')}><input type="email" required {...bind(trainer, setTrainer, 'email')} /></Field>
            <Field label={tr('التخصصات (مفصولة بفواصل)', 'Specializations (comma separated)')}><input {...bind(trainer, setTrainer, 'specializations')} /></Field>
            <Field label={tr('الحد الأسبوعي للساعات', 'Weekly hour limit')}><input type="number" min={1} max={80} {...bind(trainer, setTrainer, 'maxWeeklyHours')} /></Field>
            <div className="ta-admin__row-actions"><Button type="submit" disabled={busy}>{saveLabel}</Button></div>
          </form>
          <ul className="ta-admin__list">
            {data.trainers.map((t) => (
              <li key={t.id} className="ta-admin__item">
                <span><strong>{t.user?.full_name}</strong> · <span dir="ltr">{t.user?.email}</span> · {t.specializations.join(tr('، ', ', ')) || '—'}</span>
                <Button size="sm" variant="outline" disabled={busy || !t.user} onClick={() => run(() => saveAdmissionResource('trainers', { email: t.user.email, specializations: t.specializations, maxWeeklyHours: t.max_weekly_hours, isActive: !t.is_active }))}>{t.is_active ? tr('إيقاف', 'Deactivate') : tr('تفعيل', 'Activate')}</Button>
              </li>
            ))}
          </ul>
          {!data.trainers.length ? empty : null}
        </SectionCard>
      ) : null}

      {tab === 'scheduling' ? (
        <SectionCard title={tr('توزيع المتدربين', 'Trainee distribution')}>
          <p className="ta-admin__muted">{tr('توزّع المعاينة المتقدمين المقبولين مبدئيًا على المجموعات المفتوحة المتوافقة. الاعتماد يحجز المقاعد لمدة 48 ساعة بانتظار التأكيد.', 'The preview matches pre-accepted applicants to compatible open groups. Committing holds seats for 48 hours pending confirmation.')}</p>
          <div className="ta-admin__row-actions">
            <select aria-label={tr('الحملة', 'Campaign')} value={campaignId} onChange={(e) => { setScheduleCampaign(e.target.value); setPreview(null); }}>
              {data.campaigns.map((c) => <option key={c.id} value={c.id}>{name(c)}</option>)}
            </select>
            <Button disabled={busy || !campaignId} onClick={() => run(async () => setPreview(await previewAdmissionSchedule({ campaignId })))}>{tr('تشغيل المعاينة', 'Run preview')}</Button>
            <Button disabled={busy || !preview?.assignments?.length} onClick={() => run(async () => { await commitAdmissionSchedule({ campaignId, assignments: preview.assignments }); setPreview(null); })}>{tr('اعتماد التوزيع', 'Commit distribution')}</Button>
          </div>
          {preview ? (
            <div className="ta-admin__preview">
              <h3>{tr('التعيينات المقترحة', 'Proposed assignments')} ({preview.assignments.length})</h3>
              <ul className="ta-admin__list">{preview.assignments.map((a) => <li key={a.applicationId}><span dir="ltr">{a.referenceCode} → {a.groupCode}</span></li>)}</ul>
              <h3>{tr('غير المعيّنين', 'Unassigned')} ({preview.unassigned.length})</h3>
              <ul className="ta-admin__list">{preview.unassigned.map((u) => <li key={u.applicationId}><span dir="ltr">{u.referenceCode}</span> · {tr('لا توجد مجموعة متوافقة', 'No compatible group')}</li>)}</ul>
              <h3>{tr('الإشغال', 'Utilization')}</h3>
              <ul className="ta-admin__list">{preview.utilization.map((u) => <li key={u.groupId}>{u.code}: {tr('المتبقي', 'Remaining')} {u.remainingAfterPreview} / {u.maxCapacity}</li>)}</ul>
            </div>
          ) : null}
        </SectionCard>
      ) : null}

      {tab === 'calendar' ? (
        <SectionCard title={tr('جلسات التدريب', 'Training sessions')} icon={CalendarRange}>
          <form className="ta-admin__form" onSubmit={submit(async () => {
            await saveAdmissionResource('sessions', { ...session, startsAt: new Date(session.startsAt).toISOString(), endsAt: new Date(session.endsAt).toISOString() }, 'post');
            setSession(EMPTY_SESSION);
          })}>
            <Field label={tr('المجموعة', 'Group')}><select required {...bind(session, setSession, 'groupId')}><option value="">—</option>{data.groups.map((g) => <option key={g.id} value={g.id}>{g.code} · {name(g)}</option>)}</select></Field>
            <Field label={tr('العنوان', 'Title')}><input {...bind(session, setSession, 'titleAr')} /></Field>
            <Field label={tr('البداية', 'Starts')}><input type="datetime-local" required {...bind(session, setSession, 'startsAt')} /></Field>
            <Field label={tr('النهاية', 'Ends')}><input type="datetime-local" required {...bind(session, setSession, 'endsAt')} /></Field>
            <div className="ta-admin__row-actions"><Button type="submit" disabled={busy}>{saveLabel}</Button></div>
          </form>
          <ul className="ta-admin__list">
            {data.sessions.map((s) => (
              <li key={s.id} className="ta-admin__item">
                <span><strong>{s.group.code}</strong> · {s.title_ar || name(s.group)} · {new Date(s.starts_at).toLocaleString(isArabic ? 'ar-JO' : 'en-GB')} · {label(s.status)}</span>
                {s.status === 'scheduled' ? <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => saveAdmissionResource(`sessions/${s.id}/cancel`, {}, 'post'))}>{cancelLabel}</Button> : null}
              </li>
            ))}
          </ul>
          {!data.sessions.length ? empty : null}
        </SectionCard>
      ) : null}

      {tab === 'reports' ? (
        <SectionCard title={tr('التقارير', 'Reports')}>
          {metricGrid}
          <h3>{tr('الطلبات حسب الفئة', 'Applications by category')}</h3>
          <ul className="ta-admin__list">
            {CATEGORIES.map((c) => <li key={c}>{label(c)}: {data.overview?.byCategory?.[c] ?? 0}</li>)}
          </ul>
          <h3>{tr('إشغال المجموعات', 'Group occupancy')}</h3>
          <ul className="ta-admin__list">
            {data.groups.map((g) => <li key={g.id}>{g.code}: {g.confirmed_seats + g.reserved_seats} / {g.max_capacity}</li>)}
          </ul>
        </SectionCard>
      ) : null}
    </div>
  );
}
