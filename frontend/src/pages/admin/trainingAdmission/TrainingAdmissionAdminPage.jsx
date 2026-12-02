import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { CalendarRange, ClipboardList, LayoutDashboard, Users } from 'lucide-react';
import { AdminPageHeader, SectionCard } from '../../../components/admin/index.js';
import { Button } from '../../../components/common/Button.jsx';
import { DataTable } from '../../../components/tables/DataTable.jsx';
import { useLocale, useTr } from '../../../features/locale/index.js';
import {
  fetchAdmissionOverview,
  fetchAdmissionApplications,
  fetchAdmissionCampaigns,
  upsertAdmissionCampaign,
  fetchAdmissionGroups,
  upsertAdmissionGroup,
  fetchAdmissionRooms,
  upsertAdmissionRoom,
  previewAdmissionSchedule,
  commitAdmissionSchedule,
  transitionAdmissionApplication,
} from '../../../features/trainingAdmission/trainingAdmission.api.js';
import './training-admission-admin.css';

const TABS = [
  { id: 'overview', path: '/admin/training-admission', labelAr: 'نظرة عامة', labelEn: 'Overview' },
  { id: 'applications', path: '/admin/training-admission/applications', labelAr: 'طلبات التدريب', labelEn: 'Applications' },
  { id: 'campaigns', path: '/admin/training-admission/campaigns', labelAr: 'حملات القبول', labelEn: 'Campaigns' },
  { id: 'pathways', path: '/admin/training-admission/pathways', labelAr: 'المسارات', labelEn: 'Pathways' },
  { id: 'institutions', path: '/admin/training-admission/institutions', labelAr: 'الجامعات والمدارس', labelEn: 'Universities & Schools' },
  { id: 'groups', path: '/admin/training-admission/groups', labelAr: 'المجموعات', labelEn: 'Groups' },
  { id: 'scheduling', path: '/admin/training-admission/scheduling', labelAr: 'مركز الجدولة', labelEn: 'Scheduling' },
  { id: 'calendar', path: '/admin/training-admission/calendar', labelAr: 'التقويم', labelEn: 'Calendar' },
  { id: 'trainers', path: '/admin/training-admission/trainers', labelAr: 'المدربون', labelEn: 'Trainers' },
  { id: 'rooms', path: '/admin/training-admission/rooms', labelAr: 'القاعات', labelEn: 'Rooms' },
  { id: 'waitlists', path: '/admin/training-admission/waitlists', labelAr: 'قوائم الانتظار', labelEn: 'Waiting lists' },
  { id: 'notifications', path: '/admin/training-admission/notifications', labelAr: 'الإشعارات', labelEn: 'Notifications' },
  { id: 'reports', path: '/admin/training-admission/reports', labelAr: 'التقارير', labelEn: 'Reports' },
  { id: 'settings', path: '/admin/training-admission/settings', labelAr: 'الإعدادات', labelEn: 'Settings' },
];

function activeTabFromPath(pathname) {
  const hit = [...TABS].reverse().find((t) => pathname === t.path || pathname.startsWith(`${t.path}/`));
  return hit?.id || 'overview';
}

export function TrainingAdmissionAdminPage() {
  const t = useTr();
  const { isArabic } = useLocale();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const tab = activeTabFromPath(location.pathname);

  const [overview, setOverview] = useState(null);
  const [applications, setApplications] = useState({ items: [], total: 0 });
  const [campaigns, setCampaigns] = useState([]);
  const [groups, setGroups] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [selectedAppIds, setSelectedAppIds] = useState([]);
  const [campaignForm, setCampaignForm] = useState({
    code: '',
    name_ar: '',
    name_en: '',
    status: 'draft',
    public_visible: true,
    categories: ['UNIVERSITY_FT', 'BTEC_IT', 'BTEC_BUSINESS'],
  });
  const [roomForm, setRoomForm] = useState({ nameAr: '', seatCapacity: 20, computerCount: 15 });
  const [groupForm, setGroupForm] = useState({
    code: '',
    nameAr: '',
    nameEn: '',
    category: 'UNIVERSITY_FT',
    maxCapacity: 20,
    requiredHours: 160,
  });

  const statusFilter = params.get('status') || '';
  const categoryFilter = params.get('category') || '';
  const page = Number(params.get('page') || 1);

  const loadCore = useCallback(async () => {
    setError(null);
    try {
      const [ov, camps, grps, rms] = await Promise.all([
        fetchAdmissionOverview(),
        fetchAdmissionCampaigns(),
        fetchAdmissionGroups(),
        fetchAdmissionRooms(),
      ]);
      setOverview(ov || {});
      setCampaigns(camps || []);
      setGroups(grps || []);
      setRooms(rms || []);
      setGroupForm((f) => {
        if (f.campaignId) return f;
        const first = camps?.[0];
        if (!first) return f;
        return { ...f, campaignId: first.id, pathwayId: first.pathways?.[0]?.id || '' };
      });
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Load failed');
    }
  }, []);

  const loadApplications = useCallback(async () => {
    try {
      const data = await fetchAdmissionApplications({
        status: statusFilter || undefined,
        category: categoryFilter || undefined,
        page,
        pageSize: 25,
      });
      setApplications(data || { items: [], total: 0 });
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Applications load failed');
    }
  }, [statusFilter, categoryFilter, page]);

  useEffect(() => {
    loadCore();
  }, [loadCore]);

  useEffect(() => {
    if (tab === 'applications' || tab === 'waitlists' || tab === 'scheduling' || tab === 'overview') {
      loadApplications();
    }
  }, [tab, loadApplications]);

  const metrics = useMemo(() => {
    const m = overview || {};
    return [
      { key: 'total', label: isArabic ? 'إجمالي الطلبات' : 'Total', value: m.total ?? '—' },
      { key: 'submitted', label: isArabic ? 'جديد' : 'New', value: m.byStatus?.SUBMITTED ?? m.submitted ?? '—' },
      { key: 'review', label: isArabic ? 'قيد المراجعة' : 'Under review', value: m.byStatus?.UNDER_REVIEW ?? '—' },
      { key: 'waiting', label: isArabic ? 'بانتظار الجدولة' : 'Awaiting schedule', value: m.byStatus?.WAITING_FOR_SCHEDULE ?? '—' },
      { key: 'waitlisted', label: isArabic ? 'قائمة انتظار' : 'Waitlisted', value: m.byStatus?.WAITLISTED ?? '—' },
      { key: 'confirmed', label: isArabic ? 'مؤكد' : 'Confirmed', value: m.byStatus?.CONFIRMED ?? '—' },
      { key: 'enrolled', label: isArabic ? 'مسجّل' : 'Enrolled', value: m.byStatus?.ENROLLED ?? '—' },
    ];
  }, [overview, isArabic]);

  async function saveCampaign(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await upsertAdmissionCampaign(campaignForm);
      setCampaignForm({
        code: '',
        name_ar: '',
        name_en: '',
        status: 'draft',
        public_visible: true,
        categories: ['UNIVERSITY_FT', 'BTEC_IT', 'BTEC_BUSINESS'],
      });
      await loadCore();
    } catch (err) {
      setError(err?.response?.data?.message || err.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveRoom(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await upsertAdmissionRoom(roomForm);
      setRoomForm({ nameAr: '', seatCapacity: 20, computerCount: 15 });
      await loadCore();
    } catch (err) {
      setError(err?.response?.data?.message || err.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveGroup(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await upsertAdmissionGroup(groupForm);
      await loadCore();
    } catch (err) {
      setError(err?.response?.data?.message || err.message);
    } finally {
      setBusy(false);
    }
  }

  async function runPreview() {
    const campaignId = groupForm.campaignId || campaigns[0]?.id;
    if (!campaignId) {
      setError(isArabic ? 'أنشئ حملة أولاً' : 'Create a campaign first');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const data = await previewAdmissionSchedule({
        campaignId,
        applicationIds: selectedAppIds.length ? selectedAppIds : undefined,
        groupIds: groups.map((g) => g.id),
      });
      setPreview(data);
    } catch (err) {
      setError(err?.response?.data?.message || err.message);
    } finally {
      setBusy(false);
    }
  }

  async function commitPreview() {
    if (!preview?.assignments?.length) return;
    setBusy(true);
    try {
      await commitAdmissionSchedule({
        campaignId: groupForm.campaignId || campaigns[0]?.id,
        assignments: preview.assignments,
      });
      setPreview(null);
      await Promise.all([loadCore(), loadApplications()]);
    } catch (err) {
      setError(err?.response?.data?.message || err.message);
    } finally {
      setBusy(false);
    }
  }

  async function transition(id, status) {
    setBusy(true);
    try {
      await transitionAdmissionApplication(id, { status });
      await loadApplications();
      await loadCore();
    } catch (err) {
      setError(err?.response?.data?.message || err.message);
    } finally {
      setBusy(false);
    }
  }

  const appColumns = [
    {
      key: 'select',
      label: '',
      render: (row) => (
        <input
          type="checkbox"
          checked={selectedAppIds.includes(row.id)}
          onChange={(e) => {
            setSelectedAppIds((ids) =>
              e.target.checked ? [...ids, row.id] : ids.filter((x) => x !== row.id)
            );
          }}
        />
      ),
    },
    { key: 'reference_code', label: isArabic ? 'المرجع' : 'Reference' },
    { key: 'full_name_ar', label: isArabic ? 'الاسم' : 'Name' },
    { key: 'category', label: isArabic ? 'التصنيف' : 'Category' },
    { key: 'status', label: isArabic ? 'الحالة' : 'Status' },
    {
      key: 'actions',
      label: isArabic ? 'إجراءات' : 'Actions',
      render: (row) => (
        <div className="ta-admin__row-actions">
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => transition(row.id, 'UNDER_REVIEW')}>
            {isArabic ? 'مراجعة' : 'Review'}
          </Button>
          <Button size="sm" disabled={busy} onClick={() => transition(row.id, 'PRE_ACCEPTED')}>
            {isArabic ? 'قبول أولي' : 'Pre-accept'}
          </Button>
          <Button size="sm" variant="danger" disabled={busy} onClick={() => transition(row.id, 'REJECTED')}>
            {isArabic ? 'رفض' : 'Reject'}
          </Button>
        </div>
      ),
    },
  ];

  const title = isArabic ? 'القبول والتسجيل والجدولة التدريبية' : 'Training Admission & Scheduling';

  return (
    <div className="ta-admin">
      <AdminPageHeader
        title={title}
        description={
          isArabic
            ? 'إدارة طلبات التدريب والمجموعات والجدولة الذكية'
            : 'Manage training applications, groups, and smart scheduling'
        }
        icon={ClipboardList}
      />

      <nav className="ta-admin__tabs" aria-label={title}>
        {TABS.map((item) => (
          <Link
            key={item.id}
            to={item.path}
            className={`ta-admin__tab ${tab === item.id ? 'is-active' : ''}`}
          >
            {isArabic ? item.labelAr : item.labelEn}
          </Link>
        ))}
      </nav>

      {error ? <div className="ta-admin__error">{error}</div> : null}

      {tab === 'overview' ? (
        <SectionCard title={isArabic ? 'مؤشرات التشغيل' : 'Operational metrics'} icon={LayoutDashboard}>
          <div className="ta-admin__metrics">
            {metrics.map((m) => (
              <div key={m.key} className="ta-admin__metric">
                <span>{m.label}</span>
                <strong>{m.value}</strong>
              </div>
            ))}
          </div>
        </SectionCard>
      ) : null}

      {tab === 'applications' || tab === 'waitlists' ? (
        <SectionCard title={isArabic ? 'طلبات التدريب' : 'Training applications'} icon={Users}>
          <div className="ta-admin__filters">
            <select
              value={statusFilter}
              onChange={(e) => {
                const next = new URLSearchParams(params);
                if (e.target.value) next.set('status', e.target.value);
                else next.delete('status');
                next.set('page', '1');
                setParams(next);
              }}
            >
              <option value="">{isArabic ? 'كل الحالات' : 'All statuses'}</option>
              {(tab === 'waitlists'
                ? ['WAITLISTED']
                : [
                    'SUBMITTED',
                    'UNDER_REVIEW',
                    'INFORMATION_REQUIRED',
                    'PRE_ACCEPTED',
                    'WAITING_FOR_SCHEDULE',
                    'WAITLISTED',
                    'SCHEDULE_PROPOSED',
                    'CONFIRMED',
                    'ENROLLED',
                    'REJECTED',
                  ]
              ).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              value={categoryFilter}
              onChange={(e) => {
                const next = new URLSearchParams(params);
                if (e.target.value) next.set('category', e.target.value);
                else next.delete('category');
                next.set('page', '1');
                setParams(next);
              }}
            >
              <option value="">{isArabic ? 'كل التصنيفات' : 'All categories'}</option>
              <option value="UNIVERSITY_FT">University FT</option>
              <option value="BTEC_IT">BTEC IT</option>
              <option value="BTEC_BUSINESS">BTEC Business</option>
            </select>
          </div>
          <DataTable columns={appColumns} rows={applications.rows || applications.items || []} />
          <p className="ta-admin__muted">
            {isArabic ? 'الإجمالي' : 'Total'}: {applications.total ?? (applications.rows || []).length}
          </p>
        </SectionCard>
      ) : null}

      {tab === 'campaigns' ? (
        <SectionCard title={isArabic ? 'حملات القبول' : 'Admission campaigns'}>
          <form className="ta-admin__form" onSubmit={saveCampaign}>
            <input
              placeholder={isArabic ? 'الرمز' : 'Code'}
              value={campaignForm.code}
              onChange={(e) => setCampaignForm((f) => ({ ...f, code: e.target.value }))}
              required
            />
            <input
              placeholder={isArabic ? 'الاسم عربي' : 'Name AR'}
              value={campaignForm.name_ar}
              onChange={(e) => setCampaignForm((f) => ({ ...f, name_ar: e.target.value }))}
              required
            />
            <input
              placeholder={isArabic ? 'الاسم إنجليزي' : 'Name EN'}
              value={campaignForm.name_en}
              onChange={(e) => setCampaignForm((f) => ({ ...f, name_en: e.target.value }))}
              required
            />
            <select
              value={campaignForm.status}
              onChange={(e) => setCampaignForm((f) => ({ ...f, status: e.target.value }))}
            >
              <option value="draft">draft</option>
              <option value="published">published</option>
              <option value="closed">closed</option>
              <option value="archived">archived</option>
            </select>
            <Button type="submit" disabled={busy}>
              {isArabic ? 'حفظ الحملة' : 'Save campaign'}
            </Button>
          </form>
          <ul className="ta-admin__list">
            {campaigns.map((c) => (
              <li key={c.id}>
                <strong>{isArabic ? c.name_ar : c.name_en}</strong> · {c.code} · {c.status}
              </li>
            ))}
          </ul>
        </SectionCard>
      ) : null}

      {tab === 'pathways' || tab === 'institutions' || tab === 'trainers' || tab === 'notifications' || tab === 'settings' ? (
        <SectionCard title={isArabic ? TABS.find((x) => x.id === tab)?.labelAr : TABS.find((x) => x.id === tab)?.labelEn}>
          <p className="ta-admin__muted">
            {isArabic
              ? 'تُدار المسارات ضمن الحملات النشطة. المدارس منفصلة عن دليل الجامعات. المدربون يُعاد استخدام حساباتهم الحالية. الإشعارات عبر البنية الحالية للمنصة.'
              : 'Pathways are managed on active campaigns. Schools stay separate from the university directory. Trainers reuse existing accounts. Notifications use the current platform channels.'}
          </p>
          {tab === 'pathways' ? (
            <ul className="ta-admin__list">
              {campaigns.flatMap((c) => c.pathways || []).map((p) => (
                <li key={p.id}>
                  {isArabic ? p.name_ar : p.name_en || p.name_ar} · {(p.categories || []).join(', ')}
                </li>
              ))}
            </ul>
          ) : null}
        </SectionCard>
      ) : null}

      {tab === 'groups' ? (
        <SectionCard title={isArabic ? 'مجموعات التدريب' : 'Training groups'}>
          <form className="ta-admin__form" onSubmit={saveGroup}>
            <select
              value={groupForm.campaignId || ''}
              onChange={(e) => {
                const camp = campaigns.find((c) => c.id === e.target.value);
                setGroupForm((f) => ({
                  ...f,
                  campaignId: e.target.value,
                  pathwayId: camp?.pathways?.[0]?.id || '',
                }));
              }}
              required
            >
              <option value="">{isArabic ? 'الحملة' : 'Campaign'}</option>
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {isArabic ? c.name_ar : c.name_en}
                </option>
              ))}
            </select>
            <select
              value={groupForm.pathwayId || ''}
              onChange={(e) => setGroupForm((f) => ({ ...f, pathwayId: e.target.value }))}
              required
            >
              <option value="">{isArabic ? 'المسار' : 'Pathway'}</option>
              {(campaigns.find((c) => c.id === groupForm.campaignId)?.pathways || []).map((p) => (
                <option key={p.id} value={p.id}>
                  {isArabic ? p.name_ar : p.name_en || p.name_ar}
                </option>
              ))}
            </select>
            <input
              placeholder="Code"
              value={groupForm.code}
              onChange={(e) => setGroupForm((f) => ({ ...f, code: e.target.value }))}
              required
            />
            <input
              placeholder={isArabic ? 'اسم المجموعة' : 'Group name AR'}
              value={groupForm.nameAr}
              onChange={(e) => setGroupForm((f) => ({ ...f, nameAr: e.target.value }))}
              required
            />
            <input
              placeholder="Name EN"
              value={groupForm.nameEn}
              onChange={(e) => setGroupForm((f) => ({ ...f, nameEn: e.target.value }))}
            />
            <select
              value={groupForm.category}
              onChange={(e) => setGroupForm((f) => ({ ...f, category: e.target.value }))}
            >
              <option value="UNIVERSITY_FT">UNIVERSITY_FT</option>
              <option value="BTEC_IT">BTEC_IT</option>
              <option value="BTEC_BUSINESS">BTEC_BUSINESS</option>
            </select>
            <input
              type="number"
              min={1}
              value={groupForm.maxCapacity}
              onChange={(e) => setGroupForm((f) => ({ ...f, maxCapacity: Number(e.target.value) }))}
            />
            <Button type="submit" disabled={busy}>
              {isArabic ? 'حفظ المجموعة' : 'Save group'}
            </Button>
          </form>
          <ul className="ta-admin__list">
            {groups.map((g) => (
              <li key={g.id}>
                <strong>{g.code}</strong> · {isArabic ? g.name_ar : g.name_en || g.name_ar} · {g.status} ·{' '}
                {g.confirmed_seats || 0}/{g.max_capacity}
              </li>
            ))}
          </ul>
        </SectionCard>
      ) : null}

      {tab === 'rooms' ? (
        <SectionCard title={isArabic ? 'قاعات التدريب' : 'Training rooms'}>
          <form className="ta-admin__form" onSubmit={saveRoom}>
            <input
              placeholder={isArabic ? 'اسم القاعة' : 'Room name'}
              value={roomForm.nameAr}
              onChange={(e) => setRoomForm((f) => ({ ...f, nameAr: e.target.value }))}
              required
            />
            <input
              type="number"
              min={1}
              value={roomForm.seatCapacity}
              onChange={(e) => setRoomForm((f) => ({ ...f, seatCapacity: Number(e.target.value) }))}
            />
            <input
              type="number"
              min={0}
              value={roomForm.computerCount}
              onChange={(e) => setRoomForm((f) => ({ ...f, computerCount: Number(e.target.value) }))}
            />
            <Button type="submit" disabled={busy}>
              {isArabic ? 'حفظ القاعة' : 'Save room'}
            </Button>
          </form>
          <ul className="ta-admin__list">
            {rooms.map((r) => (
              <li key={r.id}>
                {isArabic ? r.name_ar : r.name_en || r.name_ar} · seats {r.seat_capacity} · PCs{' '}
                {r.computer_count ?? '—'}
              </li>
            ))}
          </ul>
        </SectionCard>
      ) : null}

      {tab === 'scheduling' ? (
        <SectionCard title={isArabic ? 'توزيع المتدربين تلقائيًا' : 'Automatically distribute trainees'}>
          <p className="ta-admin__muted">
            {isArabic
              ? 'معاينة حتمية دون حجز نهائي. التأكيد ينشئ حجوزات مقاعد قابلة للانتهاء.'
              : 'Deterministic preview without committing seats. Commit creates expiring seat holds.'}
          </p>
          <div className="ta-admin__row-actions">
            <Button disabled={busy} onClick={runPreview}>
              {isArabic ? 'تشغيل المعاينة' : 'Run preview'}
            </Button>
            <Button disabled={busy || !preview?.assignments?.length} onClick={commitPreview}>
              {isArabic ? 'اعتماد التوزيع' : 'Commit distribution'}
            </Button>
          </div>
          {preview ? (
            <div className="ta-admin__preview">
              <h3>{isArabic ? 'التعيينات المقترحة' : 'Proposed assignments'}</h3>
              <ul>
                {(preview.assignments || []).map((a) => (
                  <li key={`${a.applicationId}-${a.groupId}`}>
                    {a.referenceCode} → {a.groupCode} · {isArabic ? a.explanation_ar : a.explanation_en}
                  </li>
                ))}
              </ul>
              <h3>{isArabic ? 'غير المعيّنين' : 'Unassigned'}</h3>
              <ul>
                {(preview.unassigned || []).map((u) => (
                  <li key={u.applicationId}>
                    {u.referenceCode}: {(u.reasons || []).join(', ')}
                  </li>
                ))}
              </ul>
              <h3>{isArabic ? 'الاستغلال' : 'Utilization'}</h3>
              <ul>
                {(preview.utilization || []).map((u) => (
                  <li key={u.groupId}>
                    {u.code}: remaining {u.remainingAfterPreview}/{u.maxCapacity}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </SectionCard>
      ) : null}

      {tab === 'calendar' ? (
        <SectionCard title={isArabic ? 'تقويم التدريب' : 'Training calendar'} icon={CalendarRange}>
          <div className="ta-admin__calendar">
            {groups.map((g) => (
              <article key={g.id} className="ta-admin__cal-item">
                <strong>{g.code}</strong>
                <span>{isArabic ? g.name_ar : g.name_en || g.name_ar}</span>
                <span>
                  {g.starts_on ? String(g.starts_on).slice(0, 10) : '—'} →{' '}
                  {g.ends_on ? String(g.ends_on).slice(0, 10) : '—'}
                </span>
                <span>
                  {g.room?.name_ar || '—'} · {g.trainer_profile?.user_id || 'trainer TBD'}
                </span>
              </article>
            ))}
            {!groups.length ? (
              <p className="ta-admin__muted">{isArabic ? 'لا مجموعات بعد' : 'No groups yet'}</p>
            ) : null}
          </div>
        </SectionCard>
      ) : null}

      {tab === 'reports' ? (
        <SectionCard title={isArabic ? 'التقارير والتحليلات' : 'Reports & analytics'}>
          <div className="ta-admin__metrics">
            {metrics.map((m) => (
              <div key={m.key} className="ta-admin__metric">
                <span>{m.label}</span>
                <strong>{m.value}</strong>
              </div>
            ))}
          </div>
          <p className="ta-admin__muted">
            {t('admin.items.reports', { defaultValue: 'Exports reuse existing authorization boundaries.' })}
          </p>
        </SectionCard>
      ) : null}
    </div>
  );
}
