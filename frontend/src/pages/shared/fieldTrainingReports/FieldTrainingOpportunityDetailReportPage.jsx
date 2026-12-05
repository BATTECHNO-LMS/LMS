import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AdminPageHeader } from '../../../components/admin/AdminPageHeader.jsx';
import { AdminStatsGrid } from '../../../components/admin/AdminStatsGrid.jsx';
import { SectionCard } from '../../../components/admin/SectionCard.jsx';
import { StatCard } from '../../../components/common/StatCard.jsx';
import { LoadingSpinner } from '../../../components/common/LoadingSpinner.jsx';
import { DataTable } from '../../../components/tables/DataTable.jsx';
import { TableIconActions } from '../../../components/crud/TableIconActions.jsx';
import { UnauthorizedPage } from '../../../components/permissions/UnauthorizedPage.jsx';
import { useAuth } from '../../../features/auth/index.js';
import { useTenant } from '../../../features/tenant/index.js';
import {
  exportFieldTrainingStudentsExcel,
  useFieldTrainingOpportunityDetail,
} from '../../../features/fieldTrainingReports/index.js';
import { studentsExcelErrorMessage } from '../../../features/fieldTraining/fieldTrainingDownload.js';
import { resolveReportParams } from './FieldTrainingReportFilters.jsx';
import { FieldTrainingStudentsExcelButton } from './FieldTrainingStudentsExcelButton.jsx';
import { getApiErrorMessage } from '../../../services/apiHelpers.js';
import { formatFtDateRange } from '../../../features/fieldTraining/fieldTrainingUi.js';
import { Users, ClipboardList, CheckCircle2, BarChart3 } from 'lucide-react';
import { getReportPaths } from './reportCapabilities.js';
import { useFtReportLabels } from './ftReportLabels.js';

export function FieldTrainingOpportunityDetailReportPage({ basePath = '/academic/field-training/reports', mode = 'academic' }) {
  const { opportunityId } = useParams();
  const { t, i18n } = useTranslation('fieldTrainingReports');
  const { t: tCommon } = useTranslation('common');
  const labels = useFtReportLabels();
  const paths = getReportPaths(basePath, mode);
  const isAr = String(i18n.language || '').startsWith('ar');
  const { user } = useAuth();
  const { scopeId, isAllTenantsSelected } = useTenant();
  const params = useMemo(
    () => resolveReportParams({}, { mode, user, scopeId, isAllTenantsSelected }),
    [mode, user, scopeId, isAllTenantsSelected]
  );
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(null);
  const [exportSuccess, setExportSuccess] = useState(false);

  const { data, isLoading, isError, error, refetch } = useFieldTrainingOpportunityDetail(
    opportunityId,
    params,
    {
      enabled: Boolean(opportunityId) && Boolean(params.university_id),
      mode: 'academic',
    }
  );

  const opp = data?.opportunity;
  const students = data?.students ?? [];

  async function handleExportStudents() {
    if (!opportunityId || exporting) return;
    setExporting(true);
    setExportError(null);
    setExportSuccess(false);
    try {
      await exportFieldTrainingStudentsExcel({ ...params, opportunity_id: opportunityId }, mode);
      setExportSuccess(true);
    } catch (err) {
      setExportError(studentsExcelErrorMessage(err, t, getApiErrorMessage(err, t('studentsExcel.failed'))));
    } finally {
      setExporting(false);
    }
  }

  if (isError && error?.response?.status === 403) {
    return (
      <UnauthorizedPage title={t('global.forbiddenTitle')} description={t('global.forbiddenDescription')} />
    );
  }

  return (
    <div className="page page--field-training-reports">
      <AdminPageHeader
        title={opp?.title || t('opportunities.detailTitle')}
        description={t('opportunities.detailDescription')}
        actions={
          <div className="ft-report-hub__actions">
            <Link className="btn btn--ghost btn--sm" to={paths.opportunities}>
              {t('opportunities.backToList')}
            </Link>
            <Link
              className="btn btn--outline btn--sm"
              to={`${paths.students}?opportunity_id=${opportunityId}`}
            >
              {t('hub.applicationsLink')}
            </Link>
            <FieldTrainingStudentsExcelButton
              onClick={handleExportStudents}
              exporting={exporting}
              disabled={!params.university_id}
              label={t('studentsExcel.button')}
              exportingLabel={t('studentsExcel.exporting')}
            />
          </div>
        }
      />

      {isLoading ? <LoadingSpinner /> : null}
      {exportError ? (
        <p className="form-field__error" role="alert">
          {exportError}
        </p>
      ) : null}
      {exportSuccess && !exportError ? (
        <p className="ft-students-excel-status ft-students-excel-status--ok" role="status">
          {t('studentsExcel.success')}
        </p>
      ) : null}
      {isError && error?.response?.status !== 403 ? (
        <div className="ft-report-error" role="alert">
          <p className="crud-muted">{getApiErrorMessage(error, tCommon('errors.generic'))}</p>
          <button type="button" className="btn btn--outline btn--sm" onClick={() => refetch()}>
            {tCommon('actions.retry', { defaultValue: 'إعادة المحاولة' })}
          </button>
        </div>
      ) : null}

      {opp && !isLoading ? (
        <>
          <SectionCard title={t('sections.opportunity')}>
            <dl className="ft-report-detail-grid">
              <div className="ft-report-detail-grid__item">
                <dt>{t('opportunity.track')}</dt>
                <dd>
                  {labels.or(
                    isAr
                      ? opp.training_track?.name_ar || opp.training_track?.name_en
                      : opp.training_track?.name_en || opp.training_track?.name_ar
                  )}
                </dd>
              </div>
              <div className="ft-report-detail-grid__item">
                <dt>{t('opportunity.instructor')}</dt>
                <dd>{labels.or(opp.assigned_instructor?.full_name)}</dd>
              </div>
              <div className="ft-report-detail-grid__item">
                <dt>{t('opportunity.mode')}</dt>
                <dd>{labels.or(labels.mode(opp.training_mode))}</dd>
              </div>
              <div className="ft-report-detail-grid__item">
                <dt>{t('opportunity.dates')}</dt>
                <dd>{formatFtDateRange(opp.start_date, opp.end_date, i18n.language) || labels.unavailable}</dd>
              </div>
              <div className="ft-report-detail-grid__item">
                <dt>{t('opportunity.specialties')}</dt>
                <dd>
                  {labels.or(
                    (opp.eligible_specialties || []).map((s) => s.label).filter(Boolean).join(labels.listSeparator)
                  )}
                </dd>
              </div>
            </dl>
          </SectionCard>

          <AdminStatsGrid>
            <StatCard label={t('opportunity.applicants')} value={String(opp.applicants_count ?? 0)} icon={Users} />
            <StatCard label={t('metrics.accepted')} value={String(opp.accepted_count ?? 0)} icon={CheckCircle2} />
            <StatCard
              label={t('metrics.inTraining')}
              value={String(opp.in_training_count ?? 0)}
              icon={ClipboardList}
            />
            <StatCard label={t('metrics.completed')} value={String(opp.completed_count ?? 0)} icon={BarChart3} />
          </AdminStatsGrid>

          <SectionCard title={t('opportunities.universityStudentsOnly')}>
            <DataTable
              emptyTitle={t('hub.noApplications')}
              columns={[
                { key: 'student_name', label: t('table.student') },
                { key: 'university_specialty_label', label: t('table.specialty') },
                {
                  key: 'application_status',
                  label: t('table.applicationStatus'),
                  render: (row) => labels.or(labels.applicationStatus(row.application_status)),
                },
                {
                  key: 'training_status',
                  label: t('table.trainingStatus'),
                  render: (row) => labels.or(labels.trainingStatus(row.training_status)),
                },
                {
                  key: 'attendance_percentage',
                  label: t('table.attendance'),
                  render: (row) =>
                    row.attendance_percentage != null ? `${row.attendance_percentage}%` : labels.unavailable,
                },
                {
                  key: 'eligibility_status',
                  label: t('table.eligibility'),
                  render: (row) => labels.or(labels.eligibility(row.eligibility_status)),
                },
                {
                  key: 'actions',
                  label: t('table.actions'),
                  render: (row) => (
                    <TableIconActions
                      viewTo={`${paths.student}/${row.application_id}`}
                    />
                  ),
                },
              ]}
              rows={students}
            />
          </SectionCard>
        </>
      ) : null}
    </div>
  );
}
