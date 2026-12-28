import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '../../../components/common/Button.jsx';
import { FormInput } from '../../../components/forms/FormInput.jsx';
import { apiClient } from '../../../services/apiClient.js';
import { getApiErrorMessage, unwrapApiData } from '../../../services/apiHelpers.js';
import { I18nNamespaceGate } from '../../../i18n/index.js';
import '../../../features/fieldTraining/styles/ensureFieldTrainingStyles.js';

const EMPTY_PROJECT = {
  opportunity_id: '',
  title: '',
  description: '',
  requirements: '',
  min_team_size: '3',
  max_team_size: '5',
  team_score_weight: '0.4',
  individual_score_weight: '0.6',
  supervisor_id: '',
};

const EMPTY_EVALUATION = {
  team_id: '',
  student_id: '',
  team_score: '80',
  responsibilities_score: '80',
  deliverables_score: '80',
  technical_understanding_score: '80',
  instructor_evaluation_score: '80',
  contribution_evidence: '',
  instructor_feedback: '',
  commit_count_recorded: '',
};

function homePath(apiScope) {
  if (apiScope === 'instructor') return '/instructor/field-training';
  if (apiScope === 'academic') return '/academic/field-training/task-analytics';
  return '/admin/field-training/task-analytics';
}

function AdminFieldTrainingTeamProjectsBody({ apiScope = 'admin' }) {
  const { t, i18n } = useTranslation('fieldTraining');
  const base =
    apiScope === 'instructor'
      ? '/api/v1/instructor/field-training'
      : apiScope === 'academic'
        ? '/api/v1/academic/field-training'
        : '/api/v1/admin/field-training';
  const canMutate = apiScope !== 'academic';
  const [projects, setProjects] = useState([]);
  const [roles, setRoles] = useState([]);
  const [opportunities, setOpportunities] = useState([]);
  const [workspace, setWorkspace] = useState(null);
  const [form, setForm] = useState(EMPTY_PROJECT);
  const [teamForm, setTeamForm] = useState({ name: '', supervisor_id: '' });
  const [milestoneForm, setMilestoneForm] = useState({ title: '', due_date: '' });
  const [taskForm, setTaskForm] = useState({
    title: '',
    scope: 'TEAM',
    team_id: '',
    milestone_id: '',
    assigned_student_id: '',
    due_date: '',
  });
  const [member, setMember] = useState({
    team_id: '',
    student_id: '',
    role_code: 'FULL_STACK_DEVELOPER',
    responsibilities: '',
  });
  const [membership, setMembership] = useState({ student_id: '', to_team_id: '', action: 'MOVE', note: '' });
  const [roleForm, setRoleForm] = useState({ code: '', name_en: '', name_ar: '' });
  const [evaluation, setEvaluation] = useState(EMPTY_EVALUATION);
  const [error, setError] = useState('');
  const roleName = (role) => (i18n.language === 'ar' ? role.name_ar || role.name_en : role.name_en || role.code);

  async function load() {
    setError('');
    try {
      const [projectRes, roleRes, opportunityRes] = await Promise.all([
        apiClient.get(`${base}/team-projects`),
        apiScope === 'academic' ? Promise.resolve({ data: { data: { roles: [] } } }) : apiClient.get(`${base}/team-projects/roles`),
        apiScope === 'academic'
          ? Promise.resolve({ data: { data: { items: [] } } })
          : apiClient.get(base, { params: { page: 1, page_size: 50 } }),
      ]);
      setProjects(unwrapApiData(projectRes).projects || []);
      setRoles(unwrapApiData(roleRes).roles || []);
      const opportunityPayload = unwrapApiData(opportunityRes);
      setOpportunities(opportunityPayload.items || opportunityPayload.opportunities || opportunityPayload.rows || []);
    } catch (err) {
      setProjects([]);
      setError(getApiErrorMessage(err));
    }
  }

  useEffect(() => {
    load();
  }, [base]);

  async function createProject(event) {
    event.preventDefault();
    setError('');
    try {
      await apiClient.post(`${base}/team-projects`, form);
      setForm(EMPTY_PROJECT);
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  async function openWorkspace(projectId) {
    setError('');
    try {
      const res = await apiClient.get(`${base}/team-projects/${projectId}/workspace`);
      setWorkspace(unwrapApiData(res));
    } catch (err) {
      setWorkspace(null);
      setError(getApiErrorMessage(err));
    }
  }

  async function mutate(path, body) {
    setError('');
    try {
      await apiClient.post(`${base}${path}`, body || {});
      if (workspace?.project?.id) await openWorkspace(workspace.project.id);
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  return (
    <div className="ft-team-project">
      <header>
        <h1>{t('teamProjects.pageTitle')}</h1>
        <p>{t('teamProjects.pageHelp')}</p>
        <Link to={homePath(apiScope)}>{t('analytics.pageTitle')}</Link>
      </header>
      {error ? <p className="form-error">{error}</p> : null}

      {apiScope === 'admin' ? (
        <form
          className="ft-team-project__form"
          onSubmit={async (event) => {
            event.preventDefault();
            setError('');
            try {
              await apiClient.post(`${base}/team-projects/roles`, roleForm);
              setRoleForm({ code: '', name_en: '', name_ar: '' });
              await load();
            } catch (err) {
              setError(getApiErrorMessage(err));
            }
          }}
        >
          <h2>{t('teamProjects.roleCatalog')}</h2>
          <FormInput id="role-code" label={t('teamProjects.roleCode')} value={roleForm.code} onChange={(e) => setRoleForm({ ...roleForm, code: e.target.value })} />
          <FormInput id="role-en" label={t('teamProjects.roleNameEn')} value={roleForm.name_en} onChange={(e) => setRoleForm({ ...roleForm, name_en: e.target.value })} />
          <FormInput id="role-ar" label={t('teamProjects.roleNameAr')} value={roleForm.name_ar} onChange={(e) => setRoleForm({ ...roleForm, name_ar: e.target.value })} />
          <Button type="submit" variant="outline">
            {t('teamProjects.saveRole')}
          </Button>
        </form>
      ) : null}

      {canMutate ? (
        <form className="ft-team-project__form" onSubmit={createProject}>
          <label className="form-field">
            <span className="form-field__label">{t('teamProjects.opportunity')}</span>
            <select
              className="form-field__control"
              value={form.opportunity_id}
              onChange={(e) => setForm({ ...form, opportunity_id: e.target.value })}
            >
              <option value="">{t('teamProjects.selectOpportunity')}</option>
              {opportunities.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.title}
                </option>
              ))}
            </select>
          </label>
          {Object.keys(EMPTY_PROJECT)
            .filter((key) => key !== 'opportunity_id' && key !== 'supervisor_id')
            .map((key) => (
              <FormInput
                key={key}
                id={`team-project-${key}`}
                label={t(`teamProjects.fields.${key}`)}
                value={form[key]}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
              />
            ))}
          <Button type="submit" variant="primary">
            {t('teamProjects.createProject')}
          </Button>
        </form>
      ) : null}

      <ul className="ft-team-project__list">
        {projects.map((project) => (
          <li key={project.id}>
            <strong>{project.title}</strong> · {t(`teamProjects.status.${project.status}`, project.status)} · {t('teamProjects.teams')}: {project.team_count || project.field_training_project_teams?.length || 0}
            {project.weights ? (
              <span>
                {' '}
                · {t('teamProjects.weights')}: {String(project.weights.team)} / {String(project.weights.individual)}
              </span>
            ) : null}
            <Button type="button" variant="outline" onClick={() => openWorkspace(project.id)}>
              {t('teamProjects.openWorkspace')}
            </Button>
            {canMutate && project.status !== 'published' ? (
              <Button type="button" variant="outline" onClick={() => mutate(`/team-projects/${project.id}/publish`)}>
                {t('teamProjects.publish')}
              </Button>
            ) : null}
          </li>
        ))}
      </ul>

      {workspace ? (
        <section className="ft-team-project__workspace">
          <h2>{workspace.project.title}</h2>
          <p>{workspace.project.description}</p>
          <p>{workspace.project.requirements}</p>
          <p>
            {t('teamProjects.weights')}: {String(workspace.project.team_score_weight)} / {String(workspace.project.individual_score_weight)}
          </p>
          <p>
            {t('teamProjects.supervisor')}: {workspace.project.supervisor_display_name || t('teamProjects.unassigned')}
          </p>
          <p>
            {t('teamProjects.progress')}: {workspace.progress?.tasks_done || 0}/{workspace.progress?.tasks_total || 0} · {t('teamProjects.milestones')}: {workspace.progress?.milestones_complete || 0}/{workspace.progress?.milestones_total || 0}
          </p>
          <p>{t('teamProjects.officialScoringUnchanged')}</p>

          {canMutate ? (
            <>
              <form
                className="ft-team-project__form"
                onSubmit={(event) => {
                  event.preventDefault();
                  mutate(`/team-projects/${workspace.project.id}/teams`, teamForm);
                  setTeamForm({ name: '', supervisor_id: '' });
                }}
              >
                <FormInput id="team-name" label={t('teamProjects.teamName')} value={teamForm.name} onChange={(e) => setTeamForm({ ...teamForm, name: e.target.value })} />
                <FormInput id="team-supervisor" label={t('teamProjects.supervisor')} value={teamForm.supervisor_id} onChange={(e) => setTeamForm({ ...teamForm, supervisor_id: e.target.value })} />
                <Button type="submit" variant="outline">
                  {t('teamProjects.createTeam')}
                </Button>
              </form>
              <form
                className="ft-team-project__form"
                onSubmit={(event) => {
                  event.preventDefault();
                  mutate(`/team-projects/${workspace.project.id}/milestones`, milestoneForm);
                  setMilestoneForm({ title: '', due_date: '' });
                }}
              >
                <FormInput id="milestone-title" label={t('teamProjects.milestoneTitle')} value={milestoneForm.title} onChange={(e) => setMilestoneForm({ ...milestoneForm, title: e.target.value })} />
                <FormInput id="milestone-due" label={t('teamProjects.dueDate')} value={milestoneForm.due_date} onChange={(e) => setMilestoneForm({ ...milestoneForm, due_date: e.target.value })} />
                <Button type="submit" variant="outline">
                  {t('teamProjects.addMilestone')}
                </Button>
              </form>
              <form
                className="ft-team-project__form"
                onSubmit={(event) => {
                  event.preventDefault();
                  mutate(`/team-projects/${workspace.project.id}/tasks`, taskForm);
                }}
              >
                <FormInput id="task-title" label={t('teamProjects.taskTitle')} value={taskForm.title} onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })} />
                <label>
                  {t('teamProjects.scope')}
                  <select value={taskForm.scope} onChange={(e) => setTaskForm({ ...taskForm, scope: e.target.value })}>
                    <option value="TEAM">{t('teamProjects.teamTask')}</option>
                    <option value="INDIVIDUAL">{t('teamProjects.individualTask')}</option>
                  </select>
                </label>
                <label className="form-field">
                  <span className="form-field__label">{t('teamProjects.team')}</span>
                  <select className="form-field__control" value={taskForm.team_id} onChange={(e) => setTaskForm({ ...taskForm, team_id: e.target.value })}>
                    <option value="">{t('teamProjects.selectTeam')}</option>
                    {(workspace.teams || []).map((team) => (
                      <option key={team.id} value={team.id}>{team.name}</option>
                    ))}
                  </select>
                </label>
                <label className="form-field">
                  <span className="form-field__label">{t('teamProjects.milestones')}</span>
                  <select className="form-field__control" value={taskForm.milestone_id} onChange={(e) => setTaskForm({ ...taskForm, milestone_id: e.target.value })}>
                    <option value="">{t('teamProjects.selectMilestone')}</option>
                    {(workspace.milestones || []).map((milestone) => (
                      <option key={milestone.id} value={milestone.id}>{milestone.title}</option>
                    ))}
                  </select>
                </label>
                <label className="form-field">
                  <span className="form-field__label">{t('teamProjects.member')}</span>
                  <select className="form-field__control" value={taskForm.assigned_student_id} onChange={(e) => setTaskForm({ ...taskForm, assigned_student_id: e.target.value })}>
                    <option value="">{t('teamProjects.selectStudent')}</option>
                    {(workspace.eligible_students || []).map((student) => (
                      <option key={student.id} value={student.id}>{student.full_name}</option>
                    ))}
                  </select>
                </label>
                <FormInput id="task-due" label={t('teamProjects.dueDate')} value={taskForm.due_date} onChange={(e) => setTaskForm({ ...taskForm, due_date: e.target.value })} />
                <Button type="submit" variant="outline">
                  {t('teamProjects.addTask')}
                </Button>
              </form>
            </>
          ) : null}

          {(workspace.milestones || []).map((milestone) => (
            <article key={milestone.id} className="ft-team-project__card">
              <h3>{milestone.title}</h3>
              <p>
                {t(`teamProjects.status.${milestone.status}`, milestone.status)} · {milestone.due_date ? String(milestone.due_date).slice(0, 10) : t('teamProjects.noDeadline')}
              </p>
            </article>
          ))}

          {(workspace.teams || []).map((team) => (
            <article key={team.id} className="ft-team-project__card">
              <h3>{team.name}</h3>
              <p>
                {t('teamProjects.supervisor')}: {team.supervisor_display_name || t('teamProjects.unassigned')} · {team.composition_ok ? t('teamProjects.compositionReady') : t('teamProjects.compositionIncomplete')}
              </p>
              <ul>
                {(team.members || []).map((row) => (
                  <li key={row.id}>
                    {row.display_name || t('teamProjects.member')} · {roleName((roles.length ? roles : workspace.roles || []).find((role) => role.code === row.role_code) || { code: row.role_code })} · {t(`teamProjects.status.${row.status}`, row.status)}
                    {row.responsibilities ? ` · ${row.responsibilities}` : ''}
                  </li>
                ))}
              </ul>
            </article>
          ))}

          {canMutate ? (
            <>
              <form
                className="ft-team-project__form"
                onSubmit={(event) => {
                  event.preventDefault();
                  mutate(`/team-projects/teams/${member.team_id}/members`, member);
                }}
              >
                <label className="form-field">
                  <span className="form-field__label">{t('teamProjects.team')}</span>
                  <select className="form-field__control" value={member.team_id} onChange={(e) => setMember({ ...member, team_id: e.target.value })}>
                    <option value="">{t('teamProjects.selectTeam')}</option>
                    {(workspace.teams || []).map((team) => (
                      <option key={team.id} value={team.id}>{team.name}</option>
                    ))}
                  </select>
                </label>
                <label className="form-field">
                  <span className="form-field__label">{t('teamProjects.member')}</span>
                  <select className="form-field__control" value={member.student_id} onChange={(e) => setMember({ ...member, student_id: e.target.value })}>
                    <option value="">{t('teamProjects.selectStudent')}</option>
                    {(workspace.eligible_students || []).map((student) => (
                      <option key={student.id} value={student.id}>{student.full_name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  {t('teamProjects.role')}
                  <select value={member.role_code} onChange={(e) => setMember({ ...member, role_code: e.target.value })}>
                    {roles.map((role) => (
                      <option key={role.code} value={role.code}>
                        {roleName(role)}
                      </option>
                    ))}
                  </select>
                </label>
                <FormInput id="member-responsibilities" label={t('teamProjects.responsibilities')} value={member.responsibilities} onChange={(e) => setMember({ ...member, responsibilities: e.target.value })} />
                <Button type="submit" variant="primary">
                  {t('teamProjects.addMember')}
                </Button>
              </form>
              <form
                className="ft-team-project__form"
                onSubmit={(event) => {
                  event.preventDefault();
                  mutate(`/team-projects/${workspace.project.id}/membership`, {
                    student_id: membership.student_id,
                    to_team_id: membership.action === 'LEAVE' ? undefined : membership.to_team_id,
                    action: membership.action === 'LEAVE' ? 'LEAVE' : undefined,
                    note: membership.note,
                  });
                }}
              >
                <label className="form-field">
                  <span className="form-field__label">{t('teamProjects.member')}</span>
                  <select className="form-field__control" value={membership.student_id} onChange={(e) => setMembership({ ...membership, student_id: e.target.value })}>
                    <option value="">{t('teamProjects.selectStudent')}</option>
                    {(workspace.eligible_students || []).map((student) => (
                      <option key={student.id} value={student.id}>{student.full_name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  {t('teamProjects.membershipAction')}
                  <select value={membership.action} onChange={(e) => setMembership({ ...membership, action: e.target.value })}>
                    <option value="MOVE">{t('teamProjects.moveMember')}</option>
                    <option value="LEAVE">{t('teamProjects.leaveProject')}</option>
                  </select>
                </label>
                <label className="form-field">
                  <span className="form-field__label">{t('teamProjects.targetTeam')}</span>
                  <select className="form-field__control" value={membership.to_team_id} onChange={(e) => setMembership({ ...membership, to_team_id: e.target.value })}>
                    <option value="">{t('teamProjects.selectTeam')}</option>
                    {(workspace.teams || []).map((team) => (
                      <option key={team.id} value={team.id}>{team.name}</option>
                    ))}
                  </select>
                </label>
                <FormInput id="move-note" label={t('teamProjects.membershipNote')} value={membership.note} onChange={(e) => setMembership({ ...membership, note: e.target.value })} />
                <Button type="submit" variant="outline">
                  {t('teamProjects.recordMembershipChange')}
                </Button>
              </form>
            </>
          ) : null}

          <div className="ft-team-project__kanban">
            {['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'].map((status) => (
              <section key={status}>
                <h3>{t(`teamProjects.kanban.${status}`, status)}</h3>
                {(workspace.tasks || [])
                  .filter((task) => task.kanban_status === status)
                  .map((task) => (
                    <article key={task.id} className="ft-team-project__card">
                      <p>
                        {task.title} · {t(`teamProjects.scopeValue.${task.scope}`, task.scope)}
                      </p>
                      {canMutate ? (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={async () => {
                            try {
                              await apiClient.patch(`${base}/team-projects/tasks/${task.id}/kanban`, {
                                kanban_status: status === 'DONE' ? 'REVIEW' : 'DONE',
                              });
                              await openWorkspace(workspace.project.id);
                            } catch (err) {
                              setError(getApiErrorMessage(err));
                            }
                          }}
                        >
                          {status === 'DONE' ? t('teamProjects.reopenTask') : t('teamProjects.markDone')}
                        </Button>
                      ) : null}
                    </article>
                  ))}
              </section>
            ))}
          </div>

          <h3>{t('teamProjects.submissions')}</h3>
          <ul>
            {(workspace.submissions || []).map((row) => (
              <li key={row.id}>
                v{row.version} · {row.notes || '—'} · {row.repository_url || t('teamProjects.noRepository')} · {row.attachment_name || t('teamProjects.noAttachment')}
                {row.is_current ? ` · ${t('teamProjects.currentRevision')}` : ''}
              </li>
            ))}
          </ul>

          <h3>{t('teamProjects.membershipHistory')}</h3>
          <ol>
            {(workspace.history || []).map((row) => (
              <li key={row.id}>
                {t(`teamProjects.status.${row.action}`, row.action)}: {row.display_name || t('teamProjects.member')}
                {row.note ? ` · ${row.note}` : ''}
              </li>
            ))}
          </ol>

          {canMutate ? (
            <form
              className="ft-team-project__form"
              onSubmit={async (event) => {
                event.preventDefault();
                setError('');
                try {
                  const saved = await apiClient.post(`${base}/team-projects/${workspace.project.id}/evaluations`, evaluation);
                  const evaluationId = unwrapApiData(saved).evaluation.id;
                  await apiClient.post(`${base}/team-projects/evaluations/${evaluationId}/publish`);
                  await openWorkspace(workspace.project.id);
                } catch (err) {
                  setError(getApiErrorMessage(err));
                }
              }}
            >
              <label className="form-field">
                <span className="form-field__label">{t('teamProjects.team')}</span>
                <select className="form-field__control" value={evaluation.team_id} onChange={(e) => setEvaluation({ ...evaluation, team_id: e.target.value })}>
                  <option value="">{t('teamProjects.selectTeam')}</option>
                  {(workspace.teams || []).map((team) => (
                    <option key={team.id} value={team.id}>{team.name}</option>
                  ))}
                </select>
              </label>
              <label className="form-field">
                <span className="form-field__label">{t('teamProjects.member')}</span>
                <select className="form-field__control" value={evaluation.student_id} onChange={(e) => setEvaluation({ ...evaluation, student_id: e.target.value })}>
                  <option value="">{t('teamProjects.selectStudent')}</option>
                  {(workspace.eligible_students || []).map((student) => (
                    <option key={student.id} value={student.id}>{student.full_name}</option>
                  ))}
                </select>
              </label>
              {Object.keys(EMPTY_EVALUATION)
                .filter((key) => key !== 'team_id' && key !== 'student_id')
                .map((key) => (
                  <FormInput
                    key={key}
                    id={`evaluation-${key}`}
                    label={t(`teamProjects.evaluation.${key}`)}
                    value={evaluation[key]}
                    onChange={(e) => setEvaluation({ ...evaluation, [key]: e.target.value })}
                  />
                ))}
              <p>{t('teamProjects.commitCountNotice')}</p>
              <Button type="submit" variant="primary">
                {t('teamProjects.publishEvaluation')}
              </Button>
            </form>
          ) : null}

          <ul>
            {(workspace.evaluations || []).map((row) => (
              <li key={row.id}>
                {row.display_name || t('teamProjects.teams')}: {t('teamProjects.teamScore')} {String(row.team_score || '—')} · {t('teamProjects.individualScore')} {String(row.individual_score || '—')} · {t('teamProjects.combinedScore')} {String(row.combined_score || row.team_score || '—')} · {row.published ? t('teamProjects.published') : t('teamProjects.draft')}
                {row.instructor_feedback ? ` · ${row.instructor_feedback}` : ''}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

export function AdminFieldTrainingTeamProjectsPage(props) {
  return (
    <I18nNamespaceGate ns={['fieldTraining']}>
      <AdminFieldTrainingTeamProjectsBody {...props} />
    </I18nNamespaceGate>
  );
}
