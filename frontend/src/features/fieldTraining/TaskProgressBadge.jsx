import { StatusBadge } from '../../components/admin/StatusBadge.jsx';
import { useTranslation } from 'react-i18next';
import { taskProgressVariant } from './fieldTrainingUi.js';

/**
 * Backend-derived required-task progress. Never compute counts on the client.
 */
function formatProgressLabel(progress, status, t, language) {
  const english = String(language || '').toLowerCase().startsWith('en');
  if (!english) {
    return progress.display || t(`taskProgress.${status}`, progress.label_ar || status);
  }
  if (status === 'no_required_tasks') return progress.label_en || t('taskProgress.no_required_tasks', 'No required tasks');
  if (progress.total_required != null && progress.submitted_required != null) {
    const evaluated =
      progress.evaluated_required != null
        ? ` · ${progress.evaluated_required} of ${progress.total_required} evaluated`
        : '';
    return `${progress.submitted_required} of ${progress.total_required} submitted${evaluated}`;
  }
  return progress.label_en || t(`taskProgress.${status}`, status);
}

export function TaskProgressBadge({ progress, showDisplay = true }) {
  const { t, i18n } = useTranslation('fieldTraining');
  if (!progress) return null;
  const status = progress.primary_status === 'cancelled' ? 'cancelled' : progress.status;
  if (!status) return null;
  const label = showDisplay
    ? formatProgressLabel(progress, status, t, i18n.language)
    : t(`taskProgress.${status}`, String(i18n.language || '').startsWith('en') ? progress.label_en || status : progress.label_ar || status);
  return (
    <StatusBadge variant={taskProgressVariant(status)} className="ft-task-progress-badge">
      {label}
    </StatusBadge>
  );
}

export function resolveTaskProgress(entity) {
  return entity?.task_progress || entity?.my_task_progress || entity?.progress?.task_progress || null;
}
