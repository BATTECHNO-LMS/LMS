import { useTranslation } from 'react-i18next';

export function StudentLearningPathPanel({ journey }) {
  const { t, i18n } = useTranslation('fieldTraining');
  const english = String(i18n.language || '').toLowerCase().startsWith('en');
  if (!journey) return null;

  const stageTitle = (stage) => (english ? stage?.title_en || stage?.title_ar : stage?.title_ar || stage?.title_en) || t('tasks.learningPath.unassigned');

  return (
    <section className="ft-path ft-path--student" aria-labelledby="student-path-title">
      <h3 id="student-path-title">{t('tasks.learningPath.studentTitle')}</h3>
      <p>
        {t('tasks.learningPath.mode')}: {t(`tasks.learningPath.modes.${journey.path?.progression_mode || 'ALL_AVAILABLE'}`)}
      </p>
      <div className="ft-path__summary">
        <p>
          <strong>{t('tasks.learningPath.currentStage')}:</strong> {stageTitle(journey.current_stage)}
        </p>
        <p>
          <strong>{t('tasks.learningPath.progress')}:</strong> {journey.mandatory_progress?.completed || 0}/{journey.mandatory_progress?.total || 0}
        </p>
        {journey.recommended_next_task ? (
          <p>
            <strong>{t('tasks.learningPath.recommended')}:</strong> {journey.recommended_next_task.title}
            {journey.recommended_next_task.optional ? ` (${t('tasks.optionalBadge')})` : ` (${t('tasks.requiredBadge')})`}
          </p>
        ) : null}
      </div>
      {journey.completed_stages?.length ? (
        <p>
          {t('tasks.learningPath.completedStages')}: {journey.completed_stages.map(stageTitle).join(', ')}
        </p>
      ) : null}
      {journey.upcoming_milestones?.length ? (
        <p>
          {t('tasks.learningPath.upcomingMilestones')}: {journey.upcoming_milestones.map(stageTitle).join(', ')}
        </p>
      ) : null}
      {journey.optional_opportunities?.length ? (
        <p>
          {t('tasks.learningPath.optionalOpportunities')}: {journey.optional_opportunities.map((item) => item.title).join(', ')}
        </p>
      ) : null}
      {journey.upcoming_deadlines?.length ? (
        <ul>
          {journey.upcoming_deadlines.map((item) => (
            <li key={item.task_id}>
              {item.title} — {item.due_date}
              {item.optional ? ` (${t('tasks.optionalBadge')})` : ''}
            </li>
          ))}
        </ul>
      ) : null}
      {journey.locked_tasks?.length ? (
        <div>
          <h4>{t('tasks.learningPath.lockedTasks')}</h4>
          <ul>
            {journey.locked_tasks.map((item) => (
              <li key={item.task_id}>
                {item.title}: {(item.reasons || []).map((reason) => reason.message).join('; ')}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
