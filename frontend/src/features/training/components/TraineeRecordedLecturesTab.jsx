import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PlayCircle, Video } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import '../../fieldTraining/styles/ensureFieldTrainingStyles.js';
import { ensureI18nNamespace } from '../../../i18n/loadNamespaces.js';
import { StatusBadge } from '../../../components/admin/StatusBadge.jsx';
import { EmptyState } from '../../../components/common/EmptyState.jsx';
import { LoadingSpinner } from '../../../components/common/LoadingSpinner.jsx';
import { listRecordedLectures } from '../training.service.js';
import {
  formatHumanDuration,
  watchStatusBadgeVariant,
  watchStatusKey,
} from '../../fieldTraining/recordedLectureTime.js';
import { lectureCtaKey, summarizeStudentLectures } from '../../fieldTraining/recordedLectureStudentUx.js';
import { getApiErrorMessage } from '../../../services/apiHelpers.js';

function Thumbnail({ src }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <span className="ft-student-recorded-card__ph" aria-hidden>
        <Video size={28} />
      </span>
    );
  }
  return <img src={src} alt="" onError={() => setFailed(true)} />;
}

export function TraineeRecordedLecturesTab({ programId }) {
  const { t, i18n } = useTranslation('fieldTraining');
  const [lectures, setLectures] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    ensureI18nNamespace('fieldTraining', i18n.language);
  }, [i18n.language]);

  useEffect(() => {
    let cancelled = false;
    listRecordedLectures(programId)
      .then((rows) => {
        if (!cancelled) setLectures(Array.isArray(rows) ? rows : []);
      })
      .catch((err) => {
        if (!cancelled) setError(getApiErrorMessage(err));
      });
    return () => {
      cancelled = true;
    };
  }, [programId]);

  const summary = useMemo(() => summarizeStudentLectures(lectures || []), [lectures]);

  if (lectures == null && !error) return <LoadingSpinner />;
  if (error) return <p className="form-field__error">{error}</p>;

  return (
    <div className="ft-student-recorded" dir={i18n.dir()}>
      <header className="ft-student-recorded__head">
        <h2 className="ft-student-recorded__title">{t('recordedLectures.title')}</h2>
        <p className="ft-student-recorded__counts">
          {t('recordedLectures.studentWatch.overallProgress', {
            completed: summary.completed,
            total: summary.total,
          })}
        </p>
      </header>
      {(lectures || []).length ? (
        <ul className="ft-student-recorded-list">
          {lectures.map((lec) => {
            const statusKey = watchStatusKey(lec.progress);
            return (
              <li key={lec.id} className={`ft-student-recorded-card${statusKey === 'completed' ? ' ft-student-recorded-card--done' : ''}`}>
                <div className="ft-student-recorded-card__media">
                  <Thumbnail src={lec.thumbnailUrl} />
                </div>
                <div className="ft-student-recorded-card__body">
                  <h3 className="ft-student-recorded-card__title">{lec.title}</h3>
                  <p className="ft-student-recorded-card__meta">{formatHumanDuration(lec.durationSeconds, t)}</p>
                  {lec.progress?.progressPercentage != null ? (
                    <p className="ft-student-recorded-card__meta">
                      {t('recordedLectures.studentWatch.progressLabel')}: {Math.round(Number(lec.progress.progressPercentage))}%
                    </p>
                  ) : null}
                  <StatusBadge variant={watchStatusBadgeVariant(statusKey)}>
                    {t(`recordedLectures.studentWatch.${statusKey}`)}
                  </StatusBadge>
                  <div className="ft-student-recorded-card__actions">
                    <Link className="btn btn--primary btn--sm" to={`/trainee/courses/${programId}/lectures/${lec.id}`}>
                      <PlayCircle size={16} aria-hidden /> {t(`recordedLectures.studentWatch.${lectureCtaKey(lec.progress)}`)}
                    </Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState title={t('recordedLectures.studentWatch.emptyAvailable')} />
      )}
    </div>
  );
}
