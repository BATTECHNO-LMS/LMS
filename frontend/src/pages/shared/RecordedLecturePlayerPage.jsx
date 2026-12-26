import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, RotateCcw, Video } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import '../../features/fieldTraining/styles/ensureFieldTrainingStyles.js';
import { ensureI18nNamespace } from '../../i18n/loadNamespaces.js';
import { StatusBadge } from '../../components/admin/StatusBadge.jsx';
import { LoadingSpinner } from '../../components/common/LoadingSpinner.jsx';
import { getMaterialPlaybackUrl, getRecordedLecture, listRecordedLectures } from '../../features/training/training.service.js';
import {
  formatClock,
  formatHumanDuration,
  formatPercentValue,
  watchStatusBadgeVariant,
  watchStatusKey,
} from '../../features/fieldTraining/recordedLectureTime.js';
import { YouTubeRecordedLecturePlayer } from '../student/fieldTraining/components/YouTubeRecordedLecturePlayer.jsx';
import { InstitutionHtml5LecturePlayer } from '../../features/training/components/InstitutionHtml5LecturePlayer.jsx';
import { useInstitutionRecordedLectureWatch } from '../../features/training/components/useInstitutionRecordedLectureWatch.js';
import { getApiErrorMessage } from '../../services/apiHelpers.js';

function resolveRole(pathname) {
  if (pathname.includes('/admin/')) return 'admin';
  if (pathname.includes('/trainer/')) return 'trainer';
  return 'trainee';
}

export function RecordedLecturePlayerPage() {
  const { programId, lectureId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation('fieldTraining');
  const roleBase = resolveRole(location.pathname);
  const isLearner = roleBase === 'trainee';
  const [lectures, setLectures] = useState([]);
  const [lecture, setLecture] = useState(null);
  const [neighbors, setNeighbors] = useState({ previous: null, next: null });
  const [playbackUrl, setPlaybackUrl] = useState('');
  const [mimeType, setMimeType] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [restarted, setRestarted] = useState(false);
  const [hasPlayed, setHasPlayed] = useState(false);
  const seekApiRef = useRef(null);

  const {
    progress: liveProgress,
    saveWarning,
    accessError,
    playerEnded,
    playerUnavailable,
    handlePlaybackEvent,
  } = useInstitutionRecordedLectureWatch({
    programId,
    lectureId,
    enabled: Boolean(isLearner && lecture),
  });

  useEffect(() => {
    ensureI18nNamespace('fieldTraining', i18n.language);
  }, [i18n.language]);

  const coursePath =
    roleBase === 'trainer'
      ? `/trainer/courses/${programId}/lectures`
      : roleBase === 'admin'
        ? `/admin/training-courses/${programId}`
        : `/trainee/courses/${programId}/lectures`;

  const lecturePath = (id) =>
    roleBase === 'admin'
      ? `/admin/training-courses/${programId}/lectures/${id}`
      : `/${roleBase}/courses/${programId}/lectures/${id}`;

  useEffect(() => {
    let cancelled = false;
    setRestarted(false);
    setHasPlayed(false);
    (async () => {
      setLoading(true);
      setError('');
      try {
        const rows = await listRecordedLectures(programId);
        if (cancelled) return;
        setLectures(Array.isArray(rows) ? rows : []);
        try {
          const detail = await getRecordedLecture(programId, lectureId);
          if (!cancelled) {
            setLecture(detail?.lecture || rows.find((l) => l.id === lectureId) || null);
            setNeighbors({ previous: detail?.previous || null, next: detail?.next || null });
          }
        } catch {
          if (!cancelled) setLecture(rows.find((l) => l.id === lectureId) || null);
        }
        const current = (Array.isArray(rows) ? rows : []).find((l) => l.id === lectureId);
        if (current?.hasFile) {
          const data = await getMaterialPlaybackUrl(lectureId);
          if (!cancelled) {
            setPlaybackUrl(data?.url || '');
            setMimeType(data?.mimeType || '');
          }
        } else {
          setPlaybackUrl('');
          setMimeType('');
        }
      } catch (err) {
        if (!cancelled) setError(getApiErrorMessage(err, t('recordedLectures.studentWatch.unavailable')));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [programId, lectureId, t]);

  const current = lecture || lectures.find((l) => l.id === lectureId) || null;
  const progress = liveProgress || current?.progress || {};
  const statusKey = watchStatusKey(progress);
  const percent = formatPercentValue(progress.progressPercentage);
  const startSeconds = restarted ? 0 : Number(current?.progress?.resumePositionSeconds || progress.resumePositionSeconds || 0);
  const youtubeId = current?.providerVideoId;
  const prev = neighbors.previous || (lectures.findIndex((l) => l.id === lectureId) > 0
    ? lectures[lectures.findIndex((l) => l.id === lectureId) - 1]
    : null);
  const nextIndex = lectures.findIndex((l) => l.id === lectureId);
  const next = neighbors.next || (nextIndex >= 0 && nextIndex < lectures.length - 1 ? lectures[nextIndex + 1] : null);

  if (loading) {
    return (
      <div className="page page--dashboard" dir={i18n.dir()}>
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="page page--dashboard ft-student-detail ft-recorded-player-page" dir={i18n.dir()}>
      <p>
        <Link className="link" to={coursePath}>
          {t('recordedLectures.studentWatch.back')}
        </Link>
      </p>
      {error ? (
        <p className="form-field__error" role="alert">
          {error}
        </p>
      ) : null}
      <header className="ft-recorded-player-page__head">
        <Video size={22} aria-hidden />
        <div>
          <h1 className="ft-recorded-player-page__title">{current?.title || t('recordedLectures.title')}</h1>
          <p className="ft-recorded-player-page__meta">
            {t('recordedLectures.studentWatch.duration')}: {formatHumanDuration(current?.durationSeconds, t)}
          </p>
        </div>
      </header>

      {isLearner ? (
        <div className="ft-recorded-player-page__progress">
          {t('recordedLectures.studentWatch.progressLabel')}:{' '}
          {percent == null ? '—' : t('recordedLectures.studentWatch.percent', { value: percent })}
          <StatusBadge variant={watchStatusBadgeVariant(statusKey)}>
            {t(`recordedLectures.studentWatch.${statusKey}`)}
          </StatusBadge>
        </div>
      ) : null}

      {!restarted && !hasPlayed && startSeconds > 0 ? (
        <p className="ft-recorded-player-page__resume">
          {t('recordedLectures.studentWatch.resumeFrom')} {formatClock(startSeconds)}
        </p>
      ) : null}

      {playerUnavailable || accessError === 'unavailable' ? (
        <p>{t('recordedLectures.studentWatch.unavailable')}</p>
      ) : youtubeId ? (
        <YouTubeRecordedLecturePlayer
          videoId={youtubeId}
          startSeconds={startSeconds}
          title={current?.title}
          onPlaybackEvent={(event) => {
            if ((event?.playerState || event?.type) === 'PLAYING') setHasPlayed(true);
            if (isLearner) handlePlaybackEvent(event);
          }}
          seekApiRef={seekApiRef}
        />
      ) : playbackUrl ? (
        <InstitutionHtml5LecturePlayer
          src={playbackUrl}
          startSeconds={startSeconds}
          seekApiRef={seekApiRef}
          onPlaybackEvent={(event) => {
            if ((event?.playerState || event?.type) === 'PLAYING') setHasPlayed(true);
            if (isLearner) handlePlaybackEvent(event);
          }}
        />
      ) : current?.url && !current?.providerVideoId ? (
        <p>
          <a className="link" href={current.url} target="_blank" rel="noreferrer" dir="ltr">
            فتح الرابط الخارجي
          </a>
        </p>
      ) : (
        <div className="ft-recorded-player__unsupported">{t('recordedLectures.studentWatch.providerUnsupported')}</div>
      )}

      {isLearner ? (
        <>
          <button
            type="button"
            className="btn btn--outline btn--sm"
            onClick={() => {
              setRestarted(true);
              seekApiRef.current?.(0);
            }}
          >
            <RotateCcw size={14} aria-hidden /> {t('recordedLectures.studentWatch.restartFromStart')}
          </button>
          {saveWarning ? <p className="ft-recorded-player-page__warn">{t('recordedLectures.studentWatch.progressSaveWarning')}</p> : null}
          {accessError === 'auth' ? <p>{t('recordedLectures.studentWatch.authExpired')}</p> : null}
          {progress.completedAt || statusKey === 'completed' ? (
            <p className="ft-recorded-player-page__end-note">{t('recordedLectures.studentWatch.lectureCompleted')}</p>
          ) : playerEnded ? (
            <p>{t('recordedLectures.studentWatch.endNotComplete')}</p>
          ) : null}
        </>
      ) : null}

      {current?.description ? (
        <p className="ft-recorded-player-page__desc" style={{ display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
          {current.description}
        </p>
      ) : null}

      <nav className="ft-recorded-player-page__nav" aria-label={t('recordedLectures.title')}>
        <button type="button" className="btn btn--outline" disabled={!prev} onClick={() => prev && navigate(lecturePath(prev.id))}>
          <ArrowRight size={14} aria-hidden /> {t('recordedLectures.studentWatch.previous')}
        </button>
        <button type="button" className="btn btn--outline" disabled={!next} onClick={() => next && navigate(lecturePath(next.id))}>
          {t('recordedLectures.studentWatch.next')} <ArrowLeft size={14} aria-hidden />
        </button>
      </nav>
    </div>
  );
}
