import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { FormInput } from '../../components/forms/FormInput.jsx';
import { FormTextarea } from '../../components/forms/FormTextarea.jsx';
import { apiClient } from '../../services/apiClient.js';
import { getApiErrorMessage, unwrapApiData } from '../../services/apiHelpers.js';
import { I18nNamespaceGate } from '../../i18n/index.js';
import '../../features/fieldTraining/styles/ensureFieldTrainingStyles.js';

function StudentIntegrityBody() {
  const { t } = useTranslation('fieldTraining');
  const [workspace, setWorkspace] = useState({ submissions: [], cases: [], limitations: [] });
  const [selected, setSelected] = useState(null);
  const [declaration, setDeclaration] = useState({
    tools_used: '',
    purpose: '',
    sections_assisted: '',
    verification_performed: '',
    own_contribution: '',
  });
  const [evidence, setEvidence] = useState({
    development_history: '',
    source_references: '',
    implementation_explanation: '',
    design_decisions: '',
    screenshot_names: '',
    repository_revision: '',
  });
  const [response, setResponse] = useState('');
  const [error, setError] = useState('');

  async function load() {
    setError('');
    try {
      const res = await apiClient.get('/api/v1/student/field-training/integrity');
      setWorkspace(unwrapApiData(res));
    } catch (err) {
      setWorkspace({ submissions: [], cases: [], limitations: [] });
      setError(getApiErrorMessage(err));
    }
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="ft-integrity">
      <header>
        <h1>{t('integrity.studentTitle')}</h1>
        <p>{t('integrity.studentHelp')}</p>
        <Link to="/student/field-training">{t('skills.backToTraining')}</Link>
      </header>
      {error ? <p className="form-error">{error}</p> : null}
      <p>{t('integrity.noAutoPenalty')}</p>
      <ul>
        {(workspace.submissions || []).map((row) => (
          <li key={row.id}>
            <Button type="button" variant="outline" onClick={() => setSelected(row)}>
              {row.title}
            </Button>
            {row.require_ai_declaration ? ` · ${t('integrity.declarationRequired')}` : ''}
          </li>
        ))}
      </ul>
      {selected ? (
        <section>
          <form
            className="ft-integrity__form"
            onSubmit={async (event) => {
              event.preventDefault();
              setError('');
              try {
                await apiClient.post(`/api/v1/student/field-training/integrity/submissions/${selected.id}/declaration`, declaration);
                await load();
              } catch (err) {
                setError(getApiErrorMessage(err));
              }
            }}
          >
            <h2>{t('integrity.declaration')}</h2>
            {Object.keys(declaration).map((key) => (
              <FormTextarea
                key={key}
                id={`declaration-${key}`}
                label={t(`integrity.declarationFields.${key}`)}
                value={declaration[key]}
                onChange={(e) => setDeclaration({ ...declaration, [key]: e.target.value })}
              />
            ))}
            <Button type="submit" variant="primary">
              {t('integrity.saveDeclaration')}
            </Button>
          </form>
          <form
            className="ft-integrity__form"
            onSubmit={async (event) => {
              event.preventDefault();
              setError('');
              try {
                await apiClient.post(`/api/v1/student/field-training/integrity/submissions/${selected.id}/evidence`, evidence);
                await load();
              } catch (err) {
                setError(getApiErrorMessage(err));
              }
            }}
          >
            <h2>{t('integrity.evidence')}</h2>
            {Object.keys(evidence).map((key) => (
              <FormTextarea
                key={key}
                id={`evidence-${key}`}
                label={t(`integrity.evidenceFields.${key}`)}
                value={evidence[key]}
                onChange={(e) => setEvidence({ ...evidence, [key]: e.target.value })}
              />
            ))}
            <Button type="submit" variant="outline">
              {t('integrity.saveEvidence')}
            </Button>
          </form>
        </section>
      ) : null}
      <ul>
        {(workspace.cases || []).map((row) => (
          <li key={row.id}>
            {t(`integrity.statuses.${row.status}`, row.status)}
            {row.clarification_requested ? (
              <form
                className="ft-integrity__form"
                onSubmit={async (event) => {
                  event.preventDefault();
                  setError('');
                  try {
                    await apiClient.post(`/api/v1/student/field-training/integrity/cases/${row.id}/clarification`, { response });
                    setResponse('');
                    await load();
                  } catch (err) {
                    setError(getApiErrorMessage(err));
                  }
                }}
              >
                <FormTextarea id={`clarification-${row.id}`} label={t('integrity.clarification')} value={response} onChange={(e) => setResponse(e.target.value)} />
                <Button type="submit" variant="primary">
                  {t('integrity.sendClarification')}
                </Button>
              </form>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function StudentFieldTrainingIntegrityPage() {
  return (
    <I18nNamespaceGate ns={['fieldTraining']}>
      <StudentIntegrityBody />
    </I18nNamespaceGate>
  );
}
