import { useTranslation } from 'react-i18next';

export default function TaskAnalyticsCharts({ metrics }) {
  const { t } = useTranslation('fieldTraining');
  const bars = [
    ['mandatory_assignments', metrics.mandatory_assignments],
    ['optional_assignments', metrics.optional_assignments],
    ['submitted_tasks', metrics.submitted_tasks],
    ['passed_tasks', metrics.passed_tasks],
    ['failed_tasks', metrics.failed_tasks],
    ['overdue_mandatory_tasks', metrics.overdue_mandatory_tasks],
  ];
  const max = Math.max(1, ...bars.map(([, value]) => Number(value) || 0));
  return (
    <section className="ft-analytics__charts" aria-label={t('analytics.pageTitle')}>
      {bars.map(([label, value]) => (
        <div key={label} className="ft-analytics__bar">
          <span>{t(`analytics.metrics.${label}`)}</span>
          <span className="ft-analytics__bar-track">
            <span className="ft-analytics__bar-fill" style={{ width: `${((Number(value) || 0) / max) * 100}%` }} />
          </span>
          <span>{value ?? '—'}</span>
        </div>
      ))}
    </section>
  );
}
