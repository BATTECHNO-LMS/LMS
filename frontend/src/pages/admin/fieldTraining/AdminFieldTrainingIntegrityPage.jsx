import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '../../../components/common/Button.jsx';
import { FormInput } from '../../../components/forms/FormInput.jsx';
import { FormTextarea } from '../../../components/forms/FormTextarea.jsx';
import { apiClient } from '../../../services/apiClient.js';
import { getApiErrorMessage, unwrapApiData } from '../../../services/apiHelpers.js';
import { I18nNamespaceGate } from '../../../i18n/index.js';
import '../../../features/fieldTraining/styles/ensureFieldTrainingStyles.js';

function homePath(apiScope) {
  if (apiScope === 'instructor') return '/instructor/field-training';
  if (apiScope === 'academic') return '/academic/field-training/task-analytics';
  return '/admin/field-training/task-analytics';
}

function AdminFieldTrainingIntegrityBody({ apiScope = 'admin' }) {
  const { t } = useTranslation('fieldTraining');
  const base =
    apiScope === 'instructor'
      ? '/api/v1/instructor/field-training'
      : apiScope === 'academic'
        ? '/api/v1/academic/field-training'
        : '/api/v1/admin/field-training';
  const canMutate = apiScope !== 'academic';
  const [cases, setCases] = useState([]);
  const [limitations, setLimitations] = useState([]);
  const [detail, setDetail] = useState(null);
  const [policy, setPolicy] = useState({
    task_id: '',
    require_ai_declaration: true,
    ai_use_policy: 'ALLOWED_WITH_DECLARATION',
    starter_code: '',
    approved_template: '',
    assignment_instructions: '',
    reference_material: '',
  });
  const [submissionId, setSubmissionId] = useState('');
  const [flagReason, setFlagReason] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  async function load() {
    setError('');
    try {
      const res = await apiClient.get(`${base}/integrity/cases`);
      const data = unwrapApiData(res);
      setCases(data.cases || []);
      setLimitations(data.limitations || []);
    } catch (err) {
      setCases([]);
      setError(getApiErrorMessage(err));
    }
  }

  useEffect(() => {
    load();
  }, [base]);

  async function openCase(caseId) {
    setError('');
    try {
      const res = await apiClient.get(`${base}/integrity/cases/${caseId}`);
      setDetail(unwrapApiData(res));
    } catch (err) {
      setDetail(null);
      setError(getApiErrorMessage(err));
    }
  }

  async function mutate(path, body) {
    setError('');
    try {
      await apiClient.post(`${base}${path}`, body || {});
      if (detail?.case?.id) await openCase(detail.case.id);
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  return (
    <div className="ft-integrity">
      <header>
        <h1>{t('integrity.pageTitle')}</h1>
        <p>{t('integrity.pageHelp')}</p>
        <Link to={homePath(apiScope)}>{t('analytics.pageTitle')}</Link>
      </header>
      {error ? <p className="form-error">{error}</p> : null}
      <ul className="ft-integrity__list">
        {[1, 2, 3, 4, 5, 6, 7].map((index) => (
          <li key={index}>{t(`integrity.limitations.${index}`)}</li>
        ))}
      </ul>
      <p>{t('integrity.noAutoPenalty')}</p>

      {canMutate ? (
        <>
          <form
            className="ft-integrity__form"
            onSubmit={async (event) => {
              event.preventDefault();
              setError('');
              try {
                await apiClient.put(`${base}/integrity/tasks/${policy.task_id}/policy`, policy);
              } catch (err) {
                setError(getApiErrorMessage(err));
              }
            }}
          >
            <h2>{t('integrity.policyTitle')}</h2>
            <FormInput
              id="integrity-policy-task_id"
              label={t('integrity.fields.task_id')}
              value={policy.task_id}
              onChange={(e) => setPolicy({ ...policy, task_id: e.target.value })}
            />
            {['starter_code', 'approved_template', 'assignment_instructions', 'reference_material'].map((key) => (
              <FormTextarea
                key={key}
                id={`integrity-policy-${key}`}
                label={t(`integrity.fields.${key}`)}
                value={policy[key]}
                onChange={(e) => setPolicy({ ...policy, [key]: e.target.value })}
              />
            ))}
            <label>
              <input
                type="checkbox"
                checked={policy.require_ai_declaration}
                onChange={(e) => setPolicy({ ...policy, require_ai_declaration: e.target.checked })}
              />
              {t('integrity.requireDeclaration')}
            </label>
            <label>
              {t('integrity.aiUsePolicy')}
              <select value={policy.ai_use_policy} onChange={(e) => setPolicy({ ...policy, ai_use_policy: e.target.value })}>
                <option value="ALLOWED_WITH_DECLARATION">{t('integrity.allowedWithDeclaration')}</option>
                <option value="RESTRICTED">{t('integrity.restricted')}</option>
                <option value="PROHIBITED">{t('integrity.prohibited')}</option>
              </select>
            </label>
            <Button type="submit" variant="primary">
              {t('integrity.savePolicy')}
            </Button>
          </form>
          <form
            className="ft-integrity__form"
            onSubmit={async (event) => {
              event.preventDefault();
              setError('');
              try {
                await apiClient.post(`${base}/integrity/submissions/${submissionId}/analyze`);
                await apiClient.post(`${base}/integrity/cases`, { submission_id: submissionId, flag_reason: flagReason });
                await load();
              } catch (err) {
                setError(getApiErrorMessage(err));
              }
            }}
          >
            <FormInput id="integrity-submission" label={t('integrity.submissionId')} value={submissionId} onChange={(e) => setSubmissionId(e.target.value)} />
            <FormInput id="integrity-flag" label={t('integrity.flagReason')} value={flagReason} onChange={(e) => setFlagReason(e.target.value)} />
            <Button type="submit" variant="outline">
              {t('integrity.analyzeAndFlag')}
            </Button>
          </form>
        </>
      ) : null}

      <ul className="ft-integrity__list">
        {cases.map((row) => (
          <li key={row.id}>
            {t(`integrity.statuses.${row.status}`, row.status)} · {row.student_name || t('integrity.student')}
            <Button type="button" variant="outline" onClick={() => openCase(row.id)}>
              {t('integrity.openCase')}
            </Button>
          </li>
        ))}
      </ul>

      {detail ? (
        <section className="ft-integrity__detail">
          <h2>
            {t('integrity.caseTitle')} · {t(`integrity.statuses.${detail.case.status}`, detail.case.status)}
          </h2>
          <p>{detail.case.flag_reason}</p>
          <p>{t('integrity.gradeUnchanged')}</p>
          {detail.declaration ? (
            <article className="ft-integrity__card">
              <h3>{t('integrity.declaration')}</h3>
              <p>{detail.declaration.tools_used}</p>
              <p>{detail.declaration.purpose}</p>
              <p>{detail.declaration.own_contribution}</p>
            </article>
          ) : (
            <p>{t('integrity.noDeclaration')}</p>
          )}
          {detail.evidence ? (
            <article className="ft-integrity__card">
              <h3>{t('integrity.evidence')}</h3>
              <p>{detail.evidence.implementation_explanation}</p>
              <p>{detail.evidence.design_decisions}</p>
              <p>{detail.evidence.repository_revision}</p>
            </article>
          ) : null}
          <ul>
            {(detail.similarity_reports || []).map((row) => (
              <li key={row.id}>
                {t('integrity.indicator')}: {row.indicator_level} · {t('integrity.adjustedScore')} {String(row.adjusted_score)} · {t('integrity.rawScore')} {String(row.raw_score)}
                {row.team_context ? ` · ${t('integrity.teamContext')}` : ''}
              </li>
            ))}
          </ul>
          <ol>
            {(detail.case.field_training_integrity_case_events || []).map((row) => (
              <li key={row.id}>
                {row.action}: {row.reason || row.to_status}
              </li>
            ))}
          </ol>
          {canMutate ? (
            <div className="ft-integrity__actions">
              <FormTextarea id="integrity-reason" label={t('integrity.reviewReason')} value={reason} onChange={(e) => setReason(e.target.value)} />
              <Button type="button" variant="outline" onClick={() => mutate(`/integrity/cases/${detail.case.id}/transition`, { status: 'UNDER_REVIEW', reason })}>
                {t('integrity.startReview')}
              </Button>
              <Button type="button" variant="outline" onClick={() => mutate(`/integrity/cases/${detail.case.id}/clarification`, { reason })}>
                {t('integrity.requestClarification')}
              </Button>
              <Button type="button" variant="outline" onClick={() => mutate(`/integrity/cases/${detail.case.id}/questions/generate`)}>
                {t('integrity.generateQuestions')}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={async () => {
                  for (const question of detail.case.field_training_integrity_questions || []) {
                    if (!question.reviewed) await apiClient.post(`${base}/integrity/questions/${question.id}/review`);
                  }
                  await openCase(detail.case.id);
                }}
              >
                {t('integrity.reviewQuestions')}
              </Button>
              <Button type="button" variant="outline" onClick={() => mutate(`/integrity/cases/${detail.case.id}/oral`, { method: 'ORAL', result_notes: reason || 'Oral verification recorded' })}>
                {t('integrity.recordOral')}
              </Button>
              <Button type="button" variant="outline" onClick={() => mutate(`/integrity/cases/${detail.case.id}/transition`, { status: 'REVIEWED_NO_ISSUE', reason })}>
                {t('integrity.noIssue')}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => mutate(`/integrity/cases/${detail.case.id}/transition`, { status: 'CONFIRMED_ISSUE', reason, human_reviewed: true })}
              >
                {t('integrity.confirmIssue')}
              </Button>
              <Button type="button" variant="outline" onClick={() => mutate(`/integrity/cases/${detail.case.id}/transition`, { status: 'CLOSED', reason })}>
                {t('integrity.closeCase')}
              </Button>
              <Button type="button" variant="outline" onClick={() => mutate(`/integrity/cases/${detail.case.id}/transition`, { status: 'REOPENED', reason })}>
                {t('integrity.reopenCase')}
              </Button>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

export function AdminFieldTrainingIntegrityPage(props) {
  return (
    <I18nNamespaceGate ns={['fieldTraining']}>
      <AdminFieldTrainingIntegrityBody {...props} />
    </I18nNamespaceGate>
  );
}
