import { useMemo } from 'react';
import { BarChart3, Bell, Briefcase, Award } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { AdminPageHeader } from '../../components/admin/AdminPageHeader.jsx';
import { ContextualHelpButton } from '../../components/help/ContextualHelpButton.jsx';
import { AdminStatsGrid } from '../../components/admin/AdminStatsGrid.jsx';
import { SectionCard } from '../../components/admin/SectionCard.jsx';
import { StatCard } from '../../components/common/StatCard.jsx';
import { LoadingSpinner } from '../../components/common/LoadingSpinner.jsx';
import { DataTable } from '../../components/tables/DataTable.jsx';
import { TableIconActions } from '../../components/crud/TableIconActions.jsx';
import { useAuth, resolveAuthUniversityId } from '../../features/auth/index.js';
import { useReport } from '../../features/reports/index.js';
import { useFieldTrainingDashboard } from '../../features/fieldTrainingReports/index.js';
import { useUnreadNotificationCount } from '../../features/notifications/hooks/useUnreadNotificationCount.js';
import { formatFtDate } from '../../features/fieldTraining/fieldTrainingUi.js';
import { useFtReportLabels } from '../shared/fieldTrainingReports/ftReportLabels.js';
import { getApiErrorMessage } from '../../services/apiHelpers.js';

export function ReviewerDashboardPage() {
  const { t } = useTranslation('dashboard');
  const { t: tCommon } = useTranslation('common');
  const { t: tFt } = useTranslation('fieldTrainingReports');
  const labels = useFtReportLabels();
  const { user } = useAuth();
  const universityId = resolveAuthUniversityId(user);
  const universityName = user?.university?.name || user?.primary_university?.name || '';
  const universityParam = universityId ? { university_id: universityId } : {};
  const isUniversity = user?.organizationType !== 'INSTITUTION';
  const {
    data: reportsPayload,
    isLoading: reportsLoading,
    isError: reportsError,
    error: reportsErrorObj,
  } = useReport('universities', universityParam, { staleTime: 30_000, enabled: !isUniversity });
  const {
    data: ftDashboard,
    isLoading: ftLoading,
    isError: ftError,
    error: ftErrorObj,
  } = useFieldTrainingDashboard(universityParam, {
    enabled: Boolean(universityId) && isUniversity,
    staleTime: 30_000,
    mode: 'academic',
  });
  const { data: unreadData } = useUnreadNotificationCount();
  const unreadCount = typeof unreadData?.unread_count === 'number' ? unreadData.unread_count : null;

  const reports = reportsPayload?.rows ?? [];
  const ftSummary = ftDashboard?.summary ?? {};
  const recentApplications = ftDashboard?.recent_applications ?? [];
  const loading = isUniversity ? ftLoading && Boolean(universityId) : reportsLoading;
  const loadError = isUniversity
    ? ftError
      ? getApiErrorMessage(ftErrorObj, tCommon('errors.generic'))
      : ''
    : reportsError
      ? getApiErrorMessage(reportsErrorObj, tCommon('errors.generic'))
      : '';

  const certificatesTotal = useMemo(
    () => reports.reduce((sum, row) => sum + Number(row.certificates_count || 0), 0),
    [reports]
  );

  return (
    <div className="page page--dashboard page--reviewer">
      <div className="ug-page-tools">
        <AdminPageHeader
          title={<>{t('reviewer.title')}</>}
          description={
            <>
              {t('reviewer.description')}
              {universityName ? ` — ${universityName}` : ''}
            </>
          }
        />
        <ContextualHelpButton contextualKey="progress" route="/reviewer/dashboard" />
      </div>
      {isUniversity && !universityId ? (
        <SectionCard title={<>{tFt('hub.universityRequiredTitle')}</>}>
          <p className="crud-muted" role="alert">
            {tFt('hub.universityRequired')}
          </p>
        </SectionCard>
      ) : null}
      <AdminStatsGrid>
        {isUniversity ? (
          <>
            <StatCard
              label={t('reviewer.eligibleOpportunities')}
              value={ftDashboard ? String(ftSummary.eligible_opportunities ?? 0) : '—'}
              hint={t('reviewer.statsHint')}
              icon={BarChart3}
            />
            <StatCard
              label={t('reviewer.fieldTrainingApplicants')}
              value={ftDashboard ? String(ftSummary.total_applicants ?? 0) : '—'}
              hint={t('reviewer.fieldTrainingHint')}
              icon={Briefcase}
            />
            <StatCard
              label={t('reviewer.fieldTrainingInTraining')}
              value={ftDashboard ? String(ftSummary.in_training_students ?? 0) : '—'}
              hint={t('reviewer.fieldTrainingHint')}
              icon={Briefcase}
            />
          </>
        ) : (
          <>
            <StatCard
              label={t('reviewer.universitiesInScope')}
              value={reportsPayload ? String(reports.length) : '—'}
              hint={t('reviewer.statsHint')}
              icon={BarChart3}
            />
            <StatCard
              label={t('reviewer.certificates')}
              value={reportsPayload ? String(certificatesTotal) : '—'}
              hint={t('reviewer.statsHint')}
              icon={Award}
            />
          </>
        )}
        <StatCard
          label={t('reviewer.unreadAlerts')}
          value={unreadCount != null ? String(unreadCount) : '—'}
          icon={Bell}
        />
      </AdminStatsGrid>
      {isUniversity && universityParam.university_id ? (
        <p className="crud-muted">
          <Link to="/reviewer/field-training/reports">{t('reviewer.fieldTrainingPortal')}</Link>
        </p>
      ) : null}
      <SectionCard title={<>{isUniversity ? t('reviewer.latestApplications') : t('reviewer.latest')}</>}>
        {loading ? <LoadingSpinner /> : null}
        {loadError ? <p className="crud-muted">{loadError}</p> : null}
        {!loading && isUniversity ? (
          <DataTable
            emptyTitle={tFt('states.emptyReviewer')}
            columns={[
              {
                key: 'created_at',
                label: t('reviewer.applicationsTable.date'),
                render: (row) => formatFtDate(row.created_at) || labels.unavailable,
              },
              { key: 'student_name', label: t('reviewer.applicationsTable.student') },
              { key: 'opportunity_title', label: t('reviewer.applicationsTable.opportunity') },
              {
                key: 'training_status',
                label: t('reviewer.applicationsTable.status'),
                render: (row) => labels.or(labels.trainingStatus(row.training_status)),
              },
              {
                key: 'actions',
                label: tFt('table.actions'),
                render: (row) => (
                  <TableIconActions viewTo={`/reviewer/field-training/reports/student/${row.id ?? row.application_id}`} />
                ),
              },
            ]}
            rows={loadError ? [] : recentApplications.slice(0, 8)}
          />
        ) : null}
        {!loading && !isUniversity ? (
          <DataTable
            emptyTitle={tCommon('tenant.emptyForScope')}
            emptyDescription={tCommon('tenant.emptyGeneric')}
            columns={[
              { key: 'university_name', label: t('reviewer.universitiesInScope') },
              { key: 'certificates_count', label: t('reviewer.certificates') },
            ]}
            rows={loadError ? [] : reports.slice(0, 8)}
          />
        ) : null}
      </SectionCard>
    </div>
  );
}
