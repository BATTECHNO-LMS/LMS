import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { FormInput } from '../../components/forms/FormInput.jsx';
import { apiClient } from '../../services/apiClient.js';
import { getApiErrorMessage, unwrapApiData } from '../../services/apiHelpers.js';
import { I18nNamespaceGate } from '../../i18n/index.js';
import '../../features/fieldTraining/styles/ensureFieldTrainingStyles.js';

function roleLabel(t, roles, code, language) {
  const catalog = (roles || []).find((row) => row.code === code);
  if (catalog) return language === 'ar' ? catalog.name_ar || catalog.name_en || code : catalog.name_en || catalog.name_ar || code;
  return t(`teamProjects.roles.${code}`, code);
}

function StudentTeamProjectsBody() {
  const { t, i18n } = useTranslation('fieldTraining');
  const [projects, setProjects] = useState([]);
  const [workspace, setWorkspace] = useState(null);
  const [notes, setNotes] = useState('');
  const [repositoryUrl, setRepositoryUrl] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [error, setError] = useState('');

  async function load() {
    setError('');
    try {
      const res = await apiClient.get('/api/v1/student/field-training/team-projects');
      setProjects(unwrapApiData(res).projects || []);
    } catch (err) {
      setProjects([]);
      setError(getApiErrorMessage(err));
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function openWorkspace(projectId) {
    setError('');
    try {
      const res = await apiClient.get(`/api/v1/student/field-training/team-projects/${projectId}/workspace`);
      setWorkspace(unwrapApiData(res));
    } catch (err) {
      setWorkspace(null);
      setError(getApiErrorMessage(err));
    }
  }

  async function submit(taskId) {
    setError('');
    try {
      await apiClient.post(`/api/v1/student/field-training/team-projects/${workspace.project.id}/submissions`, {
        project_task_id: taskId,
        notes,
        repository_url: repositoryUrl || undefined,
        attachment_name: attachmentName || undefined,
      });
      await openWorkspace(workspace.project.id);
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  async function move(taskId, status) {
    setError('');
    try {
      await apiClient.patch(`/api/v1/student/field-training/team-projects/tasks/${taskId}/kanban`, { kanban_status: status });
      await openWorkspace(workspace.project.id);
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  return (
    <div className="ft-team-project">
      <header>
        <h1>{t('teamProjects.studentTitle')}</h1>
        <p>{t('teamProjects.studentHelp')}</p>
        <Link to="/student/field-training">{t('skills.backToTraining')}</Link>
      </header>
      {error ? <p className="form-error">{error}</p> : null}
      <ul>
        {projects.map((project) => (
          <li key={project.id}>
            <Button type="button" variant="outline" onClick={() => openWorkspace(project.id)}>
              {project.title}
            </Button>
          </li>
        ))}
      </ul>
      {workspace ? (
        <section className="ft-team-project__workspace">
          <h2>{workspace.project.title}</h2>
          <p>{workspace.project.description}</p>
          <p>{workspace.project.requirements}</p>
          <p>
            {t('teamProjects.progress')}: {workspace.progress?.tasks_done || 0}/{workspace.progress?.tasks_total || 0} · {t('teamProjects.milestones')}: {workspace.progress?.milestones_complete || 0}/{workspace.progress?.milestones_total || 0}
          </p>
          {(workspace.teams || []).map((team) => (
            <article key={team.id} className="ft-team-project__card">
              <h3>{team.name}</h3>
              <ul>
                {(team.members || [])
                  .filter((row) => row.status === 'ACTIVE')
                  .map((row) => (
                    <li key={row.id}>
                      {row.display_name || t('teamProjects.member')} · {roleLabel(t, workspace.roles, row.role_code, i18n.language)}
                      {row.responsibilities ? ` · ${row.responsibilities}` : ''}
                    </li>
                  ))}
              </ul>
            </article>
          ))}
          {(workspace.milestones || []).map((milestone) => (
            <p key={milestone.id}>
              {milestone.title} · {t(`teamProjects.status.${milestone.status}`, milestone.status)} · {milestone.due_date ? String(milestone.due_date).slice(0, 10) : t('teamProjects.noDeadline')}
            </p>
          ))}
          <FormInput id="team-notes" label={t('teamProjects.notes')} value={notes} onChange={(e) => setNotes(e.target.value)} />
          <FormInput id="team-repo" label={t('teamProjects.repositoryUrl')} value={repositoryUrl} onChange={(e) => setRepositoryUrl(e.target.value)} />
          <FormInput id="team-attachment" label={t('teamProjects.attachmentName')} value={attachmentName} onChange={(e) => setAttachmentName(e.target.value)} />
          <div className="ft-team-project__kanban">
            {['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'].map((status) => (
              <section key={status}>
                <h3>{t(`teamProjects.kanban.${status}`, status)}</h3>
                {(workspace.tasks || [])
                  .filter((task) => task.kanban_status === status)
                  .map((task) => (
                    <article key={task.id} className="ft-team-project__card">
                      <strong>{task.title}</strong>
                      <p>{t(`teamProjects.scopeValue.${task.scope}`, task.scope)}</p>
                      <Button type="button" variant="outline" onClick={() => move(task.id, 'IN_PROGRESS')}>
                        {t('teamProjects.start')}
                      </Button>
                      <Button type="button" variant="outline" onClick={() => submit(task.id)}>
                        {t('teamProjects.submit')}
                      </Button>
                    </article>
                  ))}
              </section>
            ))}
          </div>
          <h3>{t('teamProjects.submissions')}</h3>
          <ul>
            {(workspace.submissions || []).map((row) => (
              <li key={row.id}>
                v{row.version} · {row.notes || row.repository_url || t('teamProjects.submissionRecorded')}
                {Array.isArray(row.membership_snapshot_json) ? ` · ${t('teamProjects.membershipSnapshot')}: ${row.membership_snapshot_json.length}` : ''}
              </li>
            ))}
          </ul>
          <ul>
            {(workspace.evaluations || [])
              .filter((row) => row.published)
              .map((row) => (
                <li key={row.id}>
                  {t('teamProjects.teamScore')}: {String(row.team_score || '—')} · {t('teamProjects.individualScore')}: {String(row.individual_score || '—')} · {t('teamProjects.combinedScore')}: {String(row.combined_score || row.team_score || '—')}
                  {row.instructor_feedback ? ` · ${row.instructor_feedback}` : ''}
                </li>
              ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

export function StudentFieldTrainingTeamProjectsPage() {
  return (
    <I18nNamespaceGate ns={['fieldTraining']}>
      <StudentTeamProjectsBody />
    </I18nNamespaceGate>
  );
}
