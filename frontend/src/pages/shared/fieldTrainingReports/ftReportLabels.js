import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * Localized labels for field-training enum values shown in report pages.
 * Unknown values fall back to the raw code so data is never silently hidden.
 */
export function useFtReportLabels() {
  const { t, i18n } = useTranslation('fieldTraining');
  const { t: tReports } = useTranslation('fieldTrainingReports');
  return useMemo(() => {
    const label = (group, value) =>
      value == null || value === '' ? null : t(`${group}.${value}`, { defaultValue: String(value) });
    const unavailable = tReports('common.unavailable');
    return {
      mode: (v) => label('modes', v),
      applicationStatus: (v) => label('applicationStatus', v),
      trainingStatus: (v) => label('trainingStatus', v),
      eligibility: (v) => label('eligibility', v),
      finalTaskStatus: (v) => label('finalTaskStatus', v),
      opportunityStatus: (v) => label('status', v),
      unavailable,
      or: (v) => (v == null || v === '' ? unavailable : v),
      listSeparator: String(i18n.language || '').startsWith('ar') ? '، ' : ', ',
    };
  }, [t, tReports, i18n.language]);
}
