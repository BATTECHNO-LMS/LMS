import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckSquare, GripVertical, Square, Video } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import '../../../features/fieldTraining/styles/ensureFieldTrainingStyles.js';
import { ensureI18nNamespace } from '../../../i18n/loadNamespaces.js';
import { FormInput } from '../../../components/forms/FormInput.jsx';
import { FormSelect } from '../../../components/forms/FormSelect.jsx';
import { FormTextarea } from '../../../components/forms/FormTextarea.jsx';
import { FileUploader } from '../../../components/forms/FileUploader.jsx';
import { Button } from '../../../components/common/Button.jsx';
import { EmptyState } from '../../../components/common/EmptyState.jsx';
import { StatusBadge } from '../../../components/admin/StatusBadge.jsx';
import {
  applyRecordedLecturePlaylistSync,
  changeRecordedLectureStatus,
  createRecordedLecture,
  deleteRecordedLecture,
  fetchRecordedLectureProgramSummary,
  hideRecordedLecture,
  importYoutubeRecordedLecture,
  importYoutubeRecordedLecturePlaylist,
  listRecordedLectures,
  previewRecordedLecturePlaylistSync,
  previewYoutubeRecordedLecture,
  previewYoutubeRecordedLecturePlaylist,
  publishRecordedLecture,
  reorderRecordedLectures,
  updateRecordedLecture,
} from '../training.service.js';
import { getApiErrorMessage } from '../../../services/apiHelpers.js';
import {
  formatLectureDuration,
  lectureStatusKey,
  lectureStatusVariant,
} from '../../../pages/admin/fieldTraining/components/manage/recordedLectureOrder.js';
import { InstitutionManageRecordedLectureProgressPanel } from '../../../pages/admin/fieldTraining/components/manage/ManageRecordedLectureProgressPanel.jsx';

const EMPTY = {
  title: '',
  description: '',
  external_url: '',
  session_id: '',
  sort_order: '0',
  is_published: false,
  duration_seconds: '',
};

function formatDuration(sec) {
  return formatLectureDuration(sec);
}

export function RecordedLecturesManager({
  programId,
  sessions = [],
  canManage = true,
  viewBasePath,
}) {
  const { t, i18n } = useTranslation('fieldTraining');
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [upload, setUpload] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [mode, setMode] = useState('single');
  const [url, setUrl] = useState('');
  const [singlePreview, setSinglePreview] = useState(null);
  const [playlistPreview, setPlaylistPreview] = useState(null);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [filter, setFilter] = useState('all');
  const [progressLectureId, setProgressLectureId] = useState(null);
  const [syncPreview, setSyncPreview] = useState(null);

  useEffect(() => {
    ensureI18nNamespace('fieldTraining', i18n.language);
  }, [i18n.language]);

  const refresh = useCallback(async () => {
    const rows = await listRecordedLectures(programId);
    setItems(Array.isArray(rows) ? rows : []);
    try {
      setSummary(await fetchRecordedLectureProgramSummary(programId));
    } catch {
      setSummary(null);
    }
  }, [programId]);

  useEffect(() => {
    refresh().catch((err) => setError(getApiErrorMessage(err, 'تعذر تحميل المحاضرات.')));
  }, [refresh]);

  const playlistSources = useMemo(() => {
    const map = new Map();
    items.forEach((lec) => {
      if (lec.sourcePlaylistId) {
        map.set(lec.sourcePlaylistId, {
          playlistId: lec.sourcePlaylistId,
          playlistUrl: lec.sourcePlaylistUrl,
        });
      }
    });
    return [...map.values()];
  }, [items]);

  const visible = useMemo(() => {
    if (filter === 'all') return items;
    return items.filter((lec) => lectureStatusKey(lec.status || (lec.isPublished ? 'published' : 'draft')) === filter);
  }, [filter, items]);

  const newPlaylistIds = useMemo(
    () =>
      (playlistPreview?.videos || [])
        .filter((video) => video.duplicateStatus === 'NEW')
        .map((video) => video.providerVideoId)
        .filter(Boolean),
    [playlistPreview]
  );

  function resetImport() {
    setSinglePreview(null);
    setPlaylistPreview(null);
    setSelectedIds(new Set());
    setUrl('');
  }

  async function onManualSubmit(e) {
    e.preventDefault();
    if (!canManage || busy) return;
    if (!form.title.trim()) {
      setError(t('recordedLectures.titleRequired'));
      return;
    }
    if (!editingId && !upload?.id && !upload?.storageKey && !form.external_url.trim()) {
      setError('ارفع ملف المحاضرة أو أضف رابطًا.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const body = {
        title: form.title.trim(),
        description: form.description || null,
        external_url: form.external_url.trim() || null,
        session_id: form.session_id || null,
        sort_order: Number(form.sort_order || 0),
        is_published: form.is_published,
        duration_seconds: form.duration_seconds !== '' ? Number(form.duration_seconds) : null,
      };
      if (upload?.id || upload?.storageKey) {
        body.file_id = upload.id || null;
        body.storage_key = upload.storageKey || null;
        body.mime_type = upload.mimeType || null;
      }
      if (editingId) await updateRecordedLecture(editingId, body);
      else await createRecordedLecture(programId, body);
      setForm(EMPTY);
      setUpload(null);
      setEditingId(null);
      setShowAdd(false);
      await refresh();
    } catch (err) {
      setError(getApiErrorMessage(err, 'تعذر حفظ المحاضرة.'));
    } finally {
      setBusy(false);
    }
  }

  async function handlePreview(e) {
    e.preventDefault();
    if (!url.trim()) {
      setError(t('recordedLectures.urlRequired'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (mode === 'single') {
        const payload = await previewYoutubeRecordedLecture(programId, url.trim());
        setPlaylistPreview(null);
        setSinglePreview(payload?.preview || null);
      } else {
        const payload = await previewYoutubeRecordedLecturePlaylist(programId, url.trim());
        setSinglePreview(null);
        setPlaylistPreview(payload);
        setSelectedIds(
          new Set(
            (payload?.videos || [])
              .filter((video) => video.duplicateStatus === 'NEW')
              .map((video) => video.providerVideoId)
              .filter(Boolean)
          )
        );
      }
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function move(index, dir) {
    const next = [...items];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    const [row] = next.splice(index, 1);
    next.splice(target, 0, row);
    setItems(next);
    try {
      await reorderRecordedLectures(
        programId,
        next.map((lec) => lec.id)
      );
    } catch (err) {
      setError(getApiErrorMessage(err) || t('recordedLectures.reorderFailed'));
      await refresh();
    }
  }

  function openRoster(lectureId) {
    setProgressLectureId(lectureId);
  }

  const selectedPlaylistDuration = useMemo(() => {
    return (playlistPreview?.videos || [])
      .filter((video) => video.providerVideoId && selectedIds.has(video.providerVideoId))
      .reduce((sum, video) => sum + (Number(video.durationSeconds) || 0), 0);
  }, [playlistPreview, selectedIds]);

  const sessionLabel = (sessionId) => sessions.find((s) => s.id === sessionId)?.title || null;

  return (
    <div className="ft-manage-panel course-content-fade">
      <header className="ft-manage-panel__head">
        <div>
          <h2 className="ft-manage-panel__title">{t('recordedLectures.title')}</h2>
          <p className="ft-manage-panel__desc">
            {t('recordedLectures.lectureCount', { count: items.length })}
            {summary
              ? ` · ${t('recordedLectures.progressRoster.totalStudents')}: ${summary.traineeCount || 0} · ${t('recordedLectures.studentWatch.inProgress')}: ${summary.traineesStarted || 0}`
              : ''}
          </p>
        </div>
        {canManage ? (
          <Button type="button" onClick={() => setShowAdd((open) => !open)}>
            {t('recordedLectures.addButton')}
          </Button>
        ) : null}
      </header>

      {error ? (
        <p className="form-field__error" role="alert">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="auth-register__helper" role="status">
          {message}
        </p>
      ) : null}

      {summary ? (
        <div className="ft-rl-progress__kpis">
          <div className="ft-rl-progress__kpi">{t('recordedLectures.title')}: {summary.lectureCount}</div>
          <div className="ft-rl-progress__kpi">{t('recordedLectures.studentWatch.duration')}: {formatDuration(summary.totalAvailableDurationSeconds)}</div>
          <div className="ft-rl-progress__kpi">{t('recordedLectures.studentWatch.inProgress')}: {summary.traineesStarted}</div>
          <div className="ft-rl-progress__kpi">{t('recordedLectures.progressRoster.filter.not_started')}: {summary.traineesWithZeroProgress}</div>
        </div>
      ) : null}

      {canManage && showAdd ? (
        <section className="ft-recorded-import">
          <div className="ft-recorded-modes" role="tablist">
            {[
              ['single', t('recordedLectures.singleMode')],
              ['playlist', t('recordedLectures.playlistMode')],
              ['manual', i18n.language?.startsWith('en') ? 'Manual lecture' : 'إنشاء يدوي'],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`ft-recorded-mode${mode === key ? ' is-active' : ''}`}
                onClick={() => {
                  setMode(key);
                  resetImport();
                }}
              >
                {label}
              </button>
            ))}
          </div>

          {mode !== 'manual' ? (
            <>
              <form className="ft-manage-form" onSubmit={handlePreview}>
                <FormInput
                  label={mode === 'single' ? t('recordedLectures.videoUrl') : t('recordedLectures.playlistUrl')}
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder={
                    mode === 'single'
                      ? 'https://www.youtube.com/watch?v=...'
                      : 'https://www.youtube.com/playlist?list=...'
                  }
                  required
                />
                <div className="ft-manage-panel__head-actions">
                  <Button type="submit" disabled={busy}>
                    {mode === 'single' ? t('recordedLectures.previewVideo') : t('recordedLectures.previewPlaylist')}
                  </Button>
                </div>
              </form>
              {singlePreview ? (
                <article className="ft-recorded-preview-card">
                  {singlePreview.thumbnailUrl ? (
                    <img src={singlePreview.thumbnailUrl} alt="" className="ft-recorded-preview-card__thumb" />
                  ) : (
                    <div className="ft-recorded-preview-card__thumb ft-recorded-preview-card__thumb--empty">
                      <Video size={28} />
                    </div>
                  )}
                  <div>
                    <h4>{singlePreview.title}</h4>
                    <p>
                      {formatDuration(singlePreview.durationSeconds)} · {t('recordedLectures.providerYoutube')}
                      {singlePreview.channelTitle ? ` · ${singlePreview.channelTitle}` : ''}
                    </p>
                    {singlePreview.description ? <p>{singlePreview.description}</p> : null}
                    {singlePreview.duplicateStatus === 'ALREADY_IMPORTED' ? (
                      <StatusBadge variant="muted">{t('recordedLectures.alreadyImported')}</StatusBadge>
                    ) : (
                      <Button
                        type="button"
                        disabled={busy || singlePreview.duplicateStatus !== 'NEW'}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await importYoutubeRecordedLecture(programId, url.trim());
                            resetImport();
                            setShowAdd(false);
                            await refresh();
                          } catch (err) {
                            setError(getApiErrorMessage(err));
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        {t('recordedLectures.importLecture')}
                      </Button>
                    )}
                  </div>
                </article>
              ) : null}
              {playlistPreview ? (
                <section className="ft-recorded-playlist">
                  <header className="ft-recorded-playlist__head">
                    <div>
                      <h3>{playlistPreview.playlist?.title || t('recordedLectures.playlistMode')}</h3>
                      <p>
                        {t('recordedLectures.videosFound', {
                          count: playlistPreview.counts?.found ?? playlistPreview.videos?.length ?? 0,
                        })}
                        {` · ${selectedIds.size} · ${formatDuration(selectedPlaylistDuration)}`}
                      </p>
                    </div>
                    <div className="ft-manage-panel__head-actions">
                      <Button type="button" variant="secondary" onClick={() => setSelectedIds(new Set(newPlaylistIds))}>
                        {t('recordedLectures.selectAll')}
                      </Button>
                      <Button type="button" variant="secondary" onClick={() => setSelectedIds(new Set())}>
                        {t('recordedLectures.clearSelection')}
                      </Button>
                      <Button
                        type="button"
                        disabled={busy || selectedIds.size === 0}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await importYoutubeRecordedLecturePlaylist(programId, {
                              url: url.trim(),
                              video_ids: [...selectedIds],
                            });
                            resetImport();
                            setShowAdd(false);
                            await refresh();
                          } catch (err) {
                            setError(getApiErrorMessage(err));
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        {t('recordedLectures.importSelected')}
                      </Button>
                      <Button
                        type="button"
                        disabled={busy || newPlaylistIds.length === 0}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await importYoutubeRecordedLecturePlaylist(programId, {
                              url: url.trim(),
                              import_all: true,
                            });
                            resetImport();
                            setShowAdd(false);
                            await refresh();
                          } catch (err) {
                            setError(getApiErrorMessage(err));
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        {t('recordedLectures.importAll')}
                      </Button>
                    </div>
                  </header>
                  <ul className="ft-recorded-playlist__list">
                    {(playlistPreview.videos || []).map((video) => {
                      const disabled = video.duplicateStatus !== 'NEW';
                      const checked = Boolean(video.providerVideoId && selectedIds.has(video.providerVideoId));
                      return (
                        <li key={`${video.playlistPosition}-${video.providerVideoId || 'unavailable'}`}>
                          <label className={`ft-recorded-item${disabled ? ' is-disabled' : ''}`}>
                            <button
                              type="button"
                              className="ft-recorded-item__check"
                              disabled={disabled}
                              onClick={() => {
                                if (!video.providerVideoId) return;
                                setSelectedIds((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(video.providerVideoId)) next.delete(video.providerVideoId);
                                  else next.add(video.providerVideoId);
                                  return next;
                                });
                              }}
                              aria-pressed={checked}
                            >
                              {checked ? <CheckSquare size={18} /> : <Square size={18} />}
                            </button>
                            {video.thumbnailUrl ? (
                              <img src={video.thumbnailUrl} alt="" />
                            ) : (
                              <span className="ft-recorded-item__thumb-empty">
                                <Video size={18} />
                              </span>
                            )}
                            <span className="ft-recorded-item__body">
                              <strong>
                                {(video.playlistPosition ?? 0) + 1}. {video.title}
                              </strong>
                              <em>{formatDuration(video.durationSeconds)}</em>
                            </span>
                            {video.duplicateStatus === 'ALREADY_IMPORTED' ? (
                              <StatusBadge variant="muted">{t('recordedLectures.alreadyImported')}</StatusBadge>
                            ) : null}
                            {video.availability === 'UNAVAILABLE' ? (
                              <StatusBadge variant="danger">{t('recordedLectures.unavailable')}</StatusBadge>
                            ) : null}
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ) : null}
            </>
          ) : (
            <form className="crud-form course-lecture-form" onSubmit={onManualSubmit}>
              <div className="auth-form__fields-grid">
                <FormInput
                  id="lec-title"
                  label={t('recordedLectures.editTitle')}
                  required
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  className="auth-form__span-full"
                />
                <FormTextarea
                  id="lec-desc"
                  label={t('recordedLectures.editDescription')}
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  className="auth-form__span-full"
                />
                <FormInput
                  id="lec-url"
                  label={i18n.language?.startsWith('en') ? 'Optional URL' : 'رابط إضافي اختياري'}
                  value={form.external_url}
                  onChange={(e) => setForm((p) => ({ ...p, external_url: e.target.value }))}
                  className="auth-form__span-full"
                  dir="ltr"
                />
                <FormSelect
                  id="lec-session"
                  label={t('recordedLectures.linkedSession')}
                  value={form.session_id}
                  onChange={(e) => setForm((p) => ({ ...p, session_id: e.target.value }))}
                >
                  <option value="">{t('recordedLectures.noSession')}</option>
                  {sessions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </FormSelect>
                <FormInput
                  id="lec-duration"
                  label={i18n.language?.startsWith('en') ? 'Duration (seconds)' : 'المدة (ثوانٍ)'}
                  type="number"
                  value={form.duration_seconds}
                  onChange={(e) => setForm((p) => ({ ...p, duration_seconds: e.target.value }))}
                />
              </div>
              <FileUploader
                folder="training"
                visibility="private"
                relatedEntityType="training_program"
                relatedEntityId={programId}
                accept="video/mp4,video/webm,video/quicktime,video/x-msvideo,video/x-matroska"
                maxBytes={100 * 1024 * 1024}
                currentFileName={upload?.originalName}
                disabled={busy}
                onUploaded={setUpload}
              />
              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem' }}>
                <Button type="submit" variant="primary" disabled={busy}>
                  {i18n.language?.startsWith('en') ? 'Save lecture' : 'حفظ المحاضرة'}
                </Button>
              </div>
            </form>
          )}
        </section>
      ) : null}

      {canManage
        ? playlistSources.map((source) => (
            <section key={source.playlistId} className="ft-recorded-source">
              <header className="ft-recorded-source__head">
                <span>{t('recordedLectures.playlistSource')}</span>
                <Button
                  type="button"
                  variant="outline"
                  onClick={async () => {
                    try {
                      setSyncPreview(await previewRecordedLecturePlaylistSync(programId, source.playlistId));
                    } catch (err) {
                      setError(getApiErrorMessage(err));
                    }
                  }}
                >
                  {t('recordedLectures.syncPlaylist')}
                </Button>
              </header>
            </section>
          ))
        : null}

      {syncPreview ? (
        <section className="ft-recorded-sync">
          <p>
            {t('recordedLectures.syncCounts', {
              newCount: syncPreview.counts?.newCount ?? 0,
              existing: syncPreview.counts?.existing ?? 0,
              unavailable: syncPreview.counts?.unavailable ?? 0,
              removed: syncPreview.counts?.removedFromSource ?? 0,
            })}
          </p>
          <Button
            type="button"
            onClick={async () => {
              setBusy(true);
              try {
                await applyRecordedLecturePlaylistSync(programId, {
                  playlist_id: syncPreview.playlist?.playlistId,
                  import_all: true,
                  hide_removed: true,
                });
                setSyncPreview(null);
                await refresh();
              } catch (err) {
                setError(getApiErrorMessage(err));
              } finally {
                setBusy(false);
              }
            }}
          >
            {t('recordedLectures.importAllNew')}
          </Button>
        </section>
      ) : null}

      {items.length ? (
        <>
          <div className="ft-recorded-filters" role="tablist">
            {['all', 'published', 'draft', 'hidden'].map((key) => (
              <button
                key={key}
                type="button"
                className={`ft-recorded-mode${filter === key ? ' is-active' : ''}`}
                onClick={() => setFilter(key)}
              >
                {t(`recordedLectures.filters.${key}`)}
              </button>
            ))}
          </div>
          <ul className="ft-recorded-list">
            {visible.map((lec, index) => {
              const status = lectureStatusKey(lec.status || (lec.isPublished ? 'published' : 'draft'));
              return (
                <li key={lec.id} className="ft-recorded-row">
                  <article className="ft-recorded-card">
                    <span className="ft-recorded-card__handle is-static" aria-hidden>
                      <GripVertical size={18} />
                    </span>
                    {lec.thumbnailUrl ? (
                      <img src={lec.thumbnailUrl} alt="" className="ft-recorded-card__thumb" />
                    ) : (
                      <div className="ft-recorded-card__thumb ft-recorded-card__thumb--empty">
                        <Video size={22} />
                      </div>
                    )}
                    <div className="ft-recorded-card__body">
                      <h3>{lec.title}</h3>
                      <p>
                        {formatDuration(lec.durationSeconds)} ·{' '}
                        {lec.providerVideoId ? t('recordedLectures.providerYoutube') : i18n.language?.startsWith('en') ? 'File / URL' : 'ملف / رابط'}
                        {lec.channelTitle ? ` · ${lec.channelTitle}` : ''}
                        {lec.sessionId && sessionLabel(lec.sessionId) ? ` · ${sessionLabel(lec.sessionId)}` : ''}
                      </p>
                    </div>
                    <StatusBadge variant={lectureStatusVariant(status)}>
                      {t(`recordedLectures.status.${status}`)}
                    </StatusBadge>
                    <div className="ft-recorded-card__actions">
                      {viewBasePath ? (
                        <Link className="btn btn--outline btn--sm" to={`${viewBasePath}/${lec.id}`}>
                          {t('recordedLectures.studentWatch.watch')}
                        </Link>
                      ) : null}
                      <Button type="button" variant="outline" onClick={() => openRoster(lec.id)}>
                        {t('recordedLectures.progressRoster.openAction')}
                      </Button>
                      {canManage ? (
                        <>
                          <Button type="button" variant="outline" disabled={index === 0} onClick={() => move(index, -1)}>
                            {i18n.language?.startsWith('en') ? 'Up' : 'أعلى'}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            disabled={index === visible.length - 1}
                            onClick={() => move(index, 1)}
                          >
                            {i18n.language?.startsWith('en') ? 'Down' : 'أسفل'}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => {
                              setShowAdd(true);
                              setMode('manual');
                              setEditingId(lec.id);
                              setForm({
                                title: lec.title || '',
                                description: lec.description || '',
                                external_url: lec.url || '',
                                session_id: lec.sessionId || '',
                                sort_order: String(lec.sortOrder ?? 0),
                                is_published: Boolean(lec.isPublished),
                                duration_seconds: lec.durationSeconds != null ? String(lec.durationSeconds) : '',
                              });
                            }}
                          >
                            {t('edit')}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            disabled={busy}
                            onClick={async () => {
                              setBusy(true);
                              try {
                                if (lec.isPublished) await hideRecordedLecture(lec.id);
                                else await publishRecordedLecture(lec.id, { publish: true });
                                await refresh();
                              } catch (err) {
                                setError(getApiErrorMessage(err));
                              } finally {
                                setBusy(false);
                              }
                            }}
                          >
                            {lec.isPublished ? t('recordedLectures.hide') : t('recordedLectures.publish')}
                          </Button>
                          {status === 'hidden' ? (
                            <Button
                              type="button"
                              variant="outline"
                              onClick={async () => {
                                await changeRecordedLectureStatus(lec.id, 'draft');
                                await refresh();
                              }}
                            >
                              {t('recordedLectures.restoreDraft')}
                            </Button>
                          ) : null}
                          <Button
                            type="button"
                            variant="outline"
                            disabled={busy}
                            onClick={async () => {
                              if (!window.confirm(i18n.language?.startsWith('en')
                                ? 'Hide or archive this lecture? Existing watch progress will be preserved.'
                                : 'إخفاء أو حذف هذه المحاضرة؟ لن يُحذف سجل المشاهدة إن وُجد.')) return;
                              setBusy(true);
                              try {
                                await deleteRecordedLecture(lec.id);
                                await refresh();
                              } catch (err) {
                                setError(getApiErrorMessage(err, 'تعذر الحذف.'));
                              } finally {
                                setBusy(false);
                              }
                            }}
                          >
                            {i18n.language?.startsWith('en') ? 'Delete' : 'حذف'}
                          </Button>
                        </>
                      ) : null}
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <EmptyState title={t('recordedLectures.emptyTitle')} description={t('recordedLectures.emptyDesc')} />
      )}

      {progressLectureId ? (
        <InstitutionManageRecordedLectureProgressPanel
          lecture={items.find((lec) => lec.id === progressLectureId) || { id: progressLectureId }}
          onClose={() => setProgressLectureId(null)}
        />
      ) : null}
    </div>
  );
}

export { formatDuration };
