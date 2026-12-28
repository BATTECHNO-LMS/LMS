import { lazy, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '../../../components/common/Button.jsx';
import { FormInput } from '../../../components/forms/FormInput.jsx';
import { apiClient } from '../../../services/apiClient.js';
import { getApiErrorMessage, unwrapApiData } from '../../../services/apiHelpers.js';
import { I18nNamespaceGate } from '../../../i18n/index.js';
import '../../../features/fieldTraining/styles/ensureFieldTrainingStyles.js';

const AnalyticsCharts = lazy(() => import('./components/TaskAnalyticsCharts.jsx'));

const EMPTY_FILTERS = {
  university_id: '',
  faculty: '',
  specialization_id: '',
  institution: '',
  opportunity_id: '',
  cohort_id: '',
  instructor_id: '',
  student_id: '',
  task_category: '',
  assignment_type: '',
  difficulty: '',
  status: '',
  date_from: '',
  date_to: '',
};

function MetricCard({ label, value, definition }) {
  return (
    <article className="ft-analytics__card">
      <h3>{label}</h3>
      <p className="ft-analytics__value">{value == null ? '—' : value}</p>
      <p className="ft-analytics__definition">{definition}</p>
    </article>
  );
}

function AdminFieldTrainingTaskAnalyticsBody({ apiScope = 'admin' }) {
  const { t } = useTranslation('fieldTraining');
  const base =
    apiScope === 'instructor'
      ? '/api/v1/instructor/field-training'
      : apiScope === 'academic'
        ? '/api/v1/academic/field-training'
        : '/api/v1/admin/field-training';
  const canMutate = apiScope !== 'academic';
  const canConfigure = apiScope === 'admin';
  const skillsPath =
    apiScope === 'instructor'
      ? '/instructor/field-training/skills'
      : apiScope === 'academic'
        ? '/academic/field-training/skills'
        : '/admin/field-training/skills';
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [payload, setPayload] = useState(null);
  const [warnings, setWarnings] = useState([]);
  const [warningTotal, setWarningTotal] = useState(0);
  const [rules, setRules] = useState(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [opportunities, setOpportunities] = useState([]);
  const [universities, setUniversities] = useState([]);
  const [students, setStudents] = useState([]);

  function paramsFromFilters(extra = {}) {
    return {
      ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)),
      page,
      page_size: 25,
      ...extra,
    };
  }

  async function load(nextPage = page) {
    setLoading(true);
    setError('');
    setPayload(null);
    try {
      const params = paramsFromFilters({ page: nextPage });
      const [analyticsRes, warningRes, rulesRes] = await Promise.all([
        apiClient.get(`${base}/task-analytics`, { params }),
        apiClient.get(`${base}/task-analytics/warnings`, { params }),
        apiClient.get(`${base}/task-analytics/rules`),
      ]);
      setPayload(unwrapApiData(analyticsRes));
      const warningPayload = unwrapApiData(warningRes);
      setWarnings(warningPayload.warnings || []);
      setWarningTotal(warningPayload.total || 0);
      setRules(unwrapApiData(rulesRes));
    } catch (err) {
      setPayload(null);
      setWarnings([]);
      setWarningTotal(0);
      setRules(null);
      setError(getApiErrorMessage(err) || t('analytics.loadFailed'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(1);
    apiClient
      .get(base, { params: { page: 1, page_size: 50 } })
      .then((res) => {
        const data = unwrapApiData(res);
        setOpportunities(data.items || data.opportunities || data.rows || []);
      })
      .catch(() => setOpportunities([]));
    if (apiScope === 'admin') {
      apiClient
        .get('/api/v1/universities')
        .then((res) => {
          const data = unwrapApiData(res);
          setUniversities(data.universities || data.items || data || []);
        })
        .catch(() => setUniversities([]));
    }
  }, [base, apiScope]);

  useEffect(() => {
    const rows = payload?.instances?.rows || [];
    const unique = [];
    const seen = new Set();
    for (const row of rows) {
      const id = row.student_id || row.student?.id;
      const name = row.student_name || row.student?.full_name;
      if (id && !seen.has(id)) {
        seen.add(id);
        unique.push({ id, name: name || id });
      }
    }
    if (unique.length) setStudents(unique);
  }, [payload]);

  async function run(path, body) {
    setError('');
    try {
      await apiClient.post(`${base}${path}`, body || {}, { params: paramsFromFilters() });
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err) || t('analytics.loadFailed'));
    }
  }

  async function saveWarningRule(indicator, threshold) {
    setError('');
    try {
      await apiClient.put(`${base}/task-analytics/rules`, {
        indicator_code: indicator,
        enabled: true,
        threshold_json: threshold,
      });
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err) || t('analytics.loadFailed'));
    }
  }

  async function saveNotificationRules(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError('');
    try {
      await apiClient.put(`${base}/task-analytics/notification-rules`, {
        reminder_frequency_hours: Number(form.get('reminder_frequency_hours')),
        escalate_after_hours: Number(form.get('escalate_after_hours')),
        recipient_roles: String(form.get('recipient_roles') || 'instructor,admin')
          .split(',')
          .map((value) => value.trim())
          .filter(Boolean),
        enabled: true,
      });
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err) || t('analytics.loadFailed'));
    }
  }

  const metrics = payload?.metrics;
  const definitions = metrics?.definitions || {};
  const instances = payload?.instances;

  return (
    <div className="ft-analytics">
      <header>
        <h1>{t('analytics.pageTitle')}</h1>
        <p>{t('analytics.pageHelp')}</p>
        <Link to={skillsPath}>{t('skills.pageTitle')}</Link>
        <Link
          to={
            apiScope === 'instructor'
              ? '/instructor/field-training/team-projects'
              : apiScope === 'academic'
                ? '/academic/field-training/team-projects'
                : '/admin/field-training/team-projects'
          }
        >
          {t('teamProjects.pageTitle')}
        </Link>
        <Link
          to={
            apiScope === 'instructor'
              ? '/instructor/field-training/integrity'
              : apiScope === 'academic'
                ? '/academic/field-training/integrity'
                : '/admin/field-training/integrity'
          }
        >
          {t('integrity.pageTitle')}
        </Link>
        <Link
          to={
            apiScope === 'instructor'
              ? '/instructor/field-training/career-portfolio'
              : apiScope === 'academic'
                ? '/academic/field-training/career-portfolio'
                : '/admin/field-training/career-portfolio'
          }
        >
          {t('careerPortfolio.pageTitle')}
        </Link>
      </header>
      <form
        className="ft-analytics__filters"
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          load(1);
        }}
      >
        {apiScope === 'admin' ? (
          <label className="form-field">
            <span className="form-field__label">{t('analytics.filters.university_id')}</span>
            <select className="form-field__control" value={filters.university_id} onChange={(e) => setFilters({ ...filters, university_id: e.target.value })}>
              <option value="">{t('analytics.filters.all')}</option>
              {universities.map((row) => (
                <option key={row.id} value={row.id}>{row.name || row.name_en || row.name_ar}</option>
              ))}
            </select>
          </label>
        ) : null}
        <label className="form-field">
          <span className="form-field__label">{t('analytics.filters.opportunity_id')}</span>
          <select className="form-field__control" value={filters.opportunity_id} onChange={(e) => setFilters({ ...filters, opportunity_id: e.target.value })}>
            <option value="">{t('analytics.filters.all')}</option>
            {opportunities.map((row) => (
              <option key={row.id} value={row.id}>{row.title}</option>
            ))}
          </select>
        </label>
        <label className="form-field">
          <span className="form-field__label">{t('analytics.filters.student_id')}</span>
          <select className="form-field__control" value={filters.student_id} onChange={(e) => setFilters({ ...filters, student_id: e.target.value })}>
            <option value="">{t('analytics.filters.all')}</option>
            {students.map((row) => (
              <option key={row.id} value={row.id}>{row.name}</option>
            ))}
          </select>
        </label>
        {['faculty', 'institution', 'task_category', 'assignment_type', 'difficulty', 'status', 'date_from', 'date_to'].map((key) => (
          <FormInput
            key={key}
            id={`analytics-${key}`}
            label={t(`analytics.filters.${key}`)}
            type={key.startsWith('date_') ? 'date' : 'text'}
            value={filters[key]}
            onChange={(e) => setFilters({ ...filters, [key]: e.target.value })}
          />
        ))}
        <Button type="submit" variant="primary">
          {t('analytics.applyFilters')}
        </Button>
      </form>

      {error ? <p className="form-error">{error}</p> : null}
      {loading ? <p>{t('analytics.loading')}</p> : null}

      {metrics ? (
        <>
          <p>
            {t('analytics.queryMeta', {
              queries: payload.meta.query_count,
              ms: payload.meta.duration_ms,
            })}
          </p>
          <div className="ft-analytics__grid">
            <MetricCard label={t('analytics.metrics.unique_students')} value={metrics.unique_students} definition={t('analytics.definitions.unique_students', { defaultValue: definitions.unique_students })} />
            <MetricCard label={t('analytics.metrics.total_applicable_assignments')} value={metrics.total_applicable_assignments} definition={t('analytics.definitions.total_applicable_assignments', { defaultValue: definitions.total_applicable_assignments })} />
            <MetricCard label={t('analytics.metrics.mandatory_assignments')} value={metrics.mandatory_assignments} definition={t('analytics.definitions.mandatory_assignments', { defaultValue: definitions.mandatory_assignments })} />
            <MetricCard label={t('analytics.metrics.optional_assignments')} value={metrics.optional_assignments} definition={t('analytics.definitions.optional_assignments', { defaultValue: definitions.optional_assignments })} />
            <MetricCard label={t('analytics.metrics.submitted_tasks')} value={metrics.submitted_tasks} definition={t('analytics.definitions.submitted_tasks', { defaultValue: definitions.submitted_tasks })} />
            <MetricCard label={t('analytics.metrics.awaiting_grading')} value={metrics.awaiting_grading} definition={t('analytics.definitions.awaiting_grading', { defaultValue: definitions.awaiting_grading })} />
            <MetricCard label={t('analytics.metrics.passed_tasks')} value={metrics.passed_tasks} definition={t('analytics.definitions.passed_tasks', { defaultValue: definitions.passed_tasks })} />
            <MetricCard label={t('analytics.metrics.failed_tasks')} value={metrics.failed_tasks} definition={t('analytics.definitions.failed_tasks', { defaultValue: definitions.failed_tasks })} />
            <MetricCard label={t('analytics.metrics.overdue_mandatory_tasks')} value={metrics.overdue_mandatory_tasks} definition={t('analytics.definitions.overdue_mandatory_tasks', { defaultValue: definitions.overdue_mandatory_tasks })} />
            <MetricCard label={t('analytics.metrics.resubmissions')} value={metrics.resubmissions} definition={t('analytics.definitions.resubmissions', { defaultValue: definitions.resubmissions })} />
            <MetricCard label={t('analytics.metrics.average_task_scores')} value={metrics.average_task_scores} definition={t('analytics.definitions.average_task_scores', { defaultValue: definitions.average_task_scores })} />
            <MetricCard label={t('analytics.metrics.average_grading_turnaround_hours')} value={metrics.average_grading_turnaround_hours} definition={t('analytics.definitions.average_grading_turnaround_hours', { defaultValue: definitions.average_grading_turnaround_hours })} />
            <MetricCard label={t('analytics.metrics.completion_rate')} value={metrics.completion_rate} definition={t('analytics.definitions.completion_rate', { defaultValue: definitions.completion_rate })} />
            <MetricCard label={t('analytics.metrics.milestone_delays')} value={metrics.milestone_delays} definition={t('analytics.definitions.milestone_delays', { defaultValue: definitions.milestone_delays })} />
            <MetricCard label={t('analytics.metrics.competency_gaps')} value={metrics.competency_gaps} definition={t('analytics.definitions.competency_gaps', { defaultValue: definitions.competency_gaps })} />
          </div>
          <Suspense fallback={<p>{t('analytics.loadingCharts')}</p>}>
            <AnalyticsCharts metrics={metrics} />
          </Suspense>
          <section>
            <h2>{t('analytics.instancesTitle')}</h2>
            <p>
              {t('analytics.pageMeta', {
                page: instances.page,
                total: instances.total,
              })}
            </p>
            <div className="ft-analytics__table-wrap">
              <table className="ft-analytics__table">
                <thead>
                  <tr>
                    <th>{t('analytics.columns.student')}</th>
                    <th>{t('analytics.columns.task')}</th>
                    <th>{t('analytics.columns.requirement')}</th>
                    <th>{t('analytics.columns.status')}</th>
                    <th>{t('analytics.columns.score')}</th>
                  </tr>
                </thead>
                <tbody>
                  {(instances.rows || []).map((row) => (
                    <tr key={`${row.student_id}:${row.task_id}`}>
                      <td>{row.student_name || row.student_id}</td>
                      <td>{row.task_title || row.task_id}</td>
                      <td>{row.requirement}</td>
                      <td>{row.review_status || (row.overdue ? t('analytics.overdue') : '—')}</td>
                      <td>{row.score_percent == null ? '—' : row.score_percent}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="ft-analytics__actions">
              <Button
                type="button"
                variant="outline"
                disabled={page <= 1}
                onClick={() => {
                  const next = Math.max(1, page - 1);
                  setPage(next);
                  load(next);
                }}
              >
                {t('analytics.previousPage')}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={page * (instances.page_size || 25) >= instances.total}
                onClick={() => {
                  const next = page + 1;
                  setPage(next);
                  load(next);
                }}
              >
                {t('analytics.nextPage')}
              </Button>
            </div>
          </section>
        </>
      ) : null}

      {canConfigure && rules ? (
        <section className="ft-analytics__card">
          <h2>{t('analytics.rulesTitle')}</h2>
          <ul>
            {Object.entries(rules.warning_rules || {}).map(([code, rule]) => (
              <li key={code}>
                <strong>{code}</strong>
                <span> {JSON.stringify(rule.threshold_json || rule)}</span>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    saveWarningRule(code, {
                      ...(rule.threshold_json || {}),
                      min_count: rule.threshold_json?.min_count || rule.min_count,
                      days: rule.threshold_json?.days || rule.days,
                      max_completion_rate: rule.threshold_json?.max_completion_rate || rule.max_completion_rate,
                    })
                  }
                >
                  {t('analytics.saveRule')}
                </Button>
              </li>
            ))}
          </ul>
          <form className="ft-analytics__filters" onSubmit={saveNotificationRules}>
            <FormInput
              id="reminder_frequency_hours"
              name="reminder_frequency_hours"
              label={t('analytics.reminderFrequency')}
              defaultValue={rules.notification_rules?.reminder_frequency_hours || 72}
            />
            <FormInput
              id="escalate_after_hours"
              name="escalate_after_hours"
              label={t('analytics.escalateAfter')}
              defaultValue={rules.notification_rules?.escalate_after_hours || 168}
            />
            <FormInput
              id="recipient_roles"
              name="recipient_roles"
              label={t('analytics.recipientRoles')}
              defaultValue={(rules.notification_rules?.recipient_roles || ['instructor', 'admin']).join(',')}
            />
            <Button type="submit" variant="primary">
              {t('analytics.saveNotificationRules')}
            </Button>
          </form>
        </section>
      ) : null}

      {canMutate ? (
        <div className="ft-analytics__actions">
          <Button type="button" variant="outline" onClick={() => run('/task-analytics/warnings/evaluate')}>
            {t('analytics.evaluateWarnings')}
          </Button>
          <Button type="button" variant="outline" onClick={() => run('/task-analytics/warnings/notify')}>
            {t('analytics.sendReminders')}
          </Button>
        </div>
      ) : null}

      <section>
        <h2>{t('analytics.warningsTitle')}</h2>
        <p>{t('analytics.warningsHelp')}</p>
        <p>{t('analytics.warningCount', { total: warningTotal })}</p>
        {canMutate ? (
          <FormInput
            id="analytics-support-note"
            label={t('analytics.supportNote')}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        ) : null}
        <ul className="ft-analytics__warnings">
          {warnings.map((warning) => (
            <li key={warning.id}>
              <strong>{warning.title}</strong> · {warning.indicator_code} · {warning.status}
              <p>{(warning.trigger_json?.conditions || []).join(' · ')}</p>
              <pre>{JSON.stringify(warning.trigger_json?.supporting_records || [], null, 2)}</pre>
              {canMutate ? (
                <div className="ft-analytics__actions">
                  <Button type="button" variant="outline" onClick={() => run(`/task-analytics/warnings/${warning.id}/acknowledge`, { note: note || 'Acknowledged' })}>
                    {t('analytics.acknowledge')}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => run(`/task-analytics/warnings/${warning.id}/notes`, { note: note || 'Support note' })}>
                    {t('analytics.addNote')}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => run(`/task-analytics/warnings/${warning.id}/follow-up`, { note: note || 'Follow-up assigned' })}>
                    {t('analytics.followUp')}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => run(`/task-analytics/warnings/${warning.id}/contact`, { note: note || 'Contacted student' })}>
                    {t('analytics.contact')}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => run(`/task-analytics/warnings/${warning.id}/resolve`, { note: note || 'Resolved' })}>
                    {t('analytics.resolve')}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => run(`/task-analytics/warnings/${warning.id}/reopen`, { note: note || 'Reopened' })}>
                    {t('analytics.reopen')}
                  </Button>
                </div>
              ) : null}
              <ol>
                {(warning.field_training_task_warning_events || []).map((event) => (
                  <li key={event.id}>
                    {event.action}: {event.note || '—'}
                  </li>
                ))}
              </ol>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function AdminFieldTrainingTaskAnalyticsPage(props) {
  return (
    <I18nNamespaceGate ns={['fieldTraining']}>
      <AdminFieldTrainingTaskAnalyticsBody {...props} />
    </I18nNamespaceGate>
  );
}
