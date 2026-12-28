import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { apiClient } from '../../../../services/apiClient.js';
import { unwrapApiData } from '../../../../services/apiHelpers.js';
import { GRADING_MODES } from '../../../../features/fieldTraining/fieldTrainingGrading.js';

const ORDER = ['AI', 'MANUAL', 'AUTOMATED', 'HYBRID', 'LIVE', 'NONE'];
const GATED = new Set(['AI', 'AUTOMATED', 'HYBRID']);

export function GradingModeSelect({ id, value, onChange, apiScope = 'admin', currentMode = null }) {
  const { t } = useTranslation('fieldTraining');
  const base = apiScope === 'instructor' ? '/api/v1/instructor/field-training' : '/api/v1/admin/field-training';
  const { data } = useQuery({
    queryKey: ['field-training', 'grading-mode-availability', apiScope],
    queryFn: async () => unwrapApiData(await apiClient.get(`${base}/grading-modes/availability`)),
    staleTime: 60_000,
  });
  const modes = data?.modes || {};
  const selected = modes[value];
  const fallbackToManual = Boolean(data) && GATED.has(value) && selected?.available === false && value !== currentMode;

  useEffect(() => {
    if (fallbackToManual) onChange(GRADING_MODES.MANUAL);
  }, [fallbackToManual, onChange]);

  return (
    <>
      <select id={id} className="form-field__control" value={value} onChange={(e) => onChange(e.target.value)}>
        {ORDER.map((mode) => {
          const unavailable = GATED.has(mode) && (data || mode !== 'AI') && modes[mode]?.available !== true && mode !== currentMode;
          return (
            <option key={mode} value={GRADING_MODES[mode]} disabled={unavailable}>
              {t(`tasks.gradingModes.${mode}`)}
              {unavailable ? ` — ${t('tasks.gradingAvailability.unavailable')}` : ''}
            </option>
          );
        })}
      </select>
      {selected && !selected.available ? (
        <p className="form-field__hint" role="status">{t(`tasks.gradingAvailability.${selected.reason}`)}</p>
      ) : null}
      {data && (!modes.AUTOMATED?.available || !modes.HYBRID?.available) ? (
        <p className="form-field__hint">
          {t(modes.HYBRID?.available ? 'tasks.gradingAvailability.automatedOnlyDisabled' : 'tasks.gradingAvailability.assistedDisabled')}
        </p>
      ) : null}
    </>
  );
}
