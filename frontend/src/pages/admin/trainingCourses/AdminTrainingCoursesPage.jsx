import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BookOpen, Plus } from 'lucide-react';
import { AdminPageHeader } from '../../../components/admin/AdminPageHeader.jsx';
import { AdminActionBar } from '../../../components/admin/AdminActionBar.jsx';
import { AdminFilterBar } from '../../../components/admin/AdminFilterBar.jsx';
import { SectionCard } from '../../../components/admin/SectionCard.jsx';
import { SearchInput } from '../../../components/admin/SearchInput.jsx';
import { StatusBadge } from '../../../components/admin/StatusBadge.jsx';
import { FormSelect } from '../../../components/forms/FormSelect.jsx';
import { LoadingSpinner } from '../../../components/common/LoadingSpinner.jsx';
import { EmptyState } from '../../../components/common/EmptyState.jsx';
import { DataTable } from '../../../components/tables/DataTable.jsx';
import { listTrainingCourses } from '../../../features/training/training.service.js';
import { listOrganizations } from '../../../features/organizations/organizations.service.js';
import { getApiErrorMessage } from '../../../services/apiHelpers.js';
import { useAuth } from '../../../features/auth/index.js';
import { ROLES } from '../../../constants/roles.js';
import { courseLabel, normalizeCourseLocale } from '../../../features/training/courseManagement/courseManagementLabels.js';
import { courseCopy } from '../../../features/training/courseManagement/courseCopy.js';
import '../../../features/training/courseManagement/courseManagement.css';

const COURSE_LIST_STATUS_FILTERS = ['DRAFT', 'PUBLISHED', 'REGISTRATION_OPEN', 'IN_PROGRESS', 'COMPLETED', 'ARCHIVED'];

export function AdminTrainingCoursesPage() {
  const { user } = useAuth();
  const { i18n } = useTranslation();
  const locale = normalizeCourseLocale(i18n.language);
  const copy = (key) => courseCopy(key, locale);
  const isSuperAdmin = Boolean(user?.isGlobal || user?.role === ROLES.SUPER_ADMIN);
  const [searchParams, setSearchParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [institutions, setInstitutions] = useState([]);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState(searchParams.get('status') || '');
  const [organizationId, setOrganizationId] = useState(searchParams.get('organizationId') || '');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function refresh() {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (status) params.status = status;
      if (isSuperAdmin && organizationId) params.organizationId = organizationId;
      const [courses, orgs] = await Promise.all([
        listTrainingCourses(params),
        isSuperAdmin ? listOrganizations({ type: 'INSTITUTION' }) : Promise.resolve([]),
      ]);
      setItems(Array.isArray(courses) ? courses : []);
      setInstitutions(Array.isArray(orgs) ? orgs : []);
    } catch (err) {
      setItems([]);
      setError(getApiErrorMessage(err, copy('listLoadFailed')));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, organizationId, isSuperAdmin]);

  useEffect(() => {
    const next = {};
    if (status) next.status = status;
    if (organizationId) next.organizationId = organizationId;
    setSearchParams(next, { replace: true });
  }, [status, organizationId, setSearchParams]);

  const rows = useMemo(() => {
    const qq = q.trim().toLowerCase();
    return items
      .filter(
        (c) =>
          !qq ||
          String(c.title || '')
            .toLowerCase()
            .includes(qq) ||
          String(c.organizationName || '')
            .toLowerCase()
            .includes(qq)
      )
      .map((c) => ({
        id: c.id,
        title: c.title || '—',
        organizationName: c.organizationName || '—',
        organizationId: c.organizationId,
        status: c.status || '',
        startDate: c.startDate ? String(c.startDate).slice(0, 10) : '—',
        endDate: c.endDate ? String(c.endDate).slice(0, 10) : '—',
        cohortCount: c.cohortCount ?? 0,
        trainerCount: c.trainerCount ?? 0,
        traineeCount: c.traineeCount ?? 0,
        requiredHours: c.requiredHours ?? '—',
      }));
  }, [items, q]);

  const columns = [
    {
      key: 'title',
      label: copy('title'),
      mobileTitle: true,
      render: (row) => (
        <Link className="link" to={`/admin/training-courses/${row.id}`}>
          {row.title}
        </Link>
      ),
    },
    { key: 'organizationName', label: copy('institution'), mobileSubtitle: true },
    {
      key: 'status',
      label: copy('status'),
      render: (row) => <StatusBadge variant="info">{courseLabel(row.status, locale)}</StatusBadge>,
    },
    { key: 'startDate', label: copy('start') },
    { key: 'endDate', label: copy('end') },
    { key: 'cohortCount', label: copy('cohorts') },
    { key: 'trainerCount', label: copy('trainers') },
    { key: 'traineeCount', label: copy('trainees') },
    { key: 'requiredHours', label: copy('hoursShort') },
    {
      key: 'actions',
      label: copy('actions'),
      render: (row) => (
        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
          <Link className="btn btn--outline btn--sm" to={`/admin/training-courses/${row.id}`}>
            {copy('manage')}
          </Link>
          <Link className="btn btn--primary btn--sm" to={`/admin/training-courses/${row.id}/edit`}>
            {copy('edit')}
          </Link>
        </div>
      ),
    },
  ];

  return (
    <div className="page page--dashboard page--admin crud-page ccm" dir={locale === 'en' ? 'ltr' : 'rtl'}>
      <AdminPageHeader
        title={copy('listTitle')}
        description={copy('listDescription')}
      />

      <AdminActionBar>
        <span className="text-muted" style={{ fontSize: '0.9rem' }}>
          {copy('totalCourses')}: {items.length}
        </span>
        <Link className="btn btn--primary btn--sm" to="/admin/training-courses/create">
          <Plus size={16} aria-hidden /> {copy('createCourse')}
        </Link>
      </AdminActionBar>

      <AdminFilterBar>
        <SearchInput
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={copy('searchCourses')}
          aria-label={copy('search')}
        />
        <FormSelect id="course-status" label={copy('status')} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">{copy('allStatuses')}</option>
          {COURSE_LIST_STATUS_FILTERS.map((code) => (
              <option key={code} value={code}>
                {courseLabel(code, locale)}
              </option>
            ))}
        </FormSelect>
        {isSuperAdmin ? (
          <FormSelect
            id="course-org"
            label={copy('institution')}
            value={organizationId}
            onChange={(e) => setOrganizationId(e.target.value)}
          >
            <option value="">{copy('allInstitutions')}</option>
            {institutions.map((org) => (
              <option key={org.id} value={org.id}>
                {org.name}
              </option>
            ))}
          </FormSelect>
        ) : null}
      </AdminFilterBar>

      <SectionCard title={copy('courseList')}>
        {loading ? (
          <LoadingSpinner />
        ) : error ? (
          <p className="form-field__error" role="alert">
            {error}
          </p>
        ) : rows.length === 0 && !q ? (
          <EmptyState
            icon={BookOpen}
            title={copy('emptyCourses')}
            description={copy('emptyCoursesHelp')}
            action={
              <Link className="btn btn--primary btn--sm" to="/admin/training-courses/create">
                {copy('createFirstCourse')}
              </Link>
            }
          />
        ) : (
          <DataTable
            columns={columns}
            rows={rows}
            emptyTitle={copy('noResults')}
            emptyDescription={copy('noResultsHelp')}
          />
        )}
      </SectionCard>
    </div>
  );
}
