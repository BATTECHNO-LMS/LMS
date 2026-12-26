'use strict';

const { prisma } = require('../../config/db');
const { ApiError } = require('../../utils/apiError');
const { env } = require('../../config/env');
const { recordAudit: defaultRecordAudit } = require('../../shared/services/audit.service');
const { log } = require('../../utils/logger');
const { assertOrganizationAccess } = require('../../utils/organizationScope');
const { isTrainerOnly, assertTrainerProgramAccess } = require('./trainerGuards');
const { isSystemWideAdmin } = require('../../utils/universityScope');
const {
  parseYoutubeVideoInput,
  parseYoutubePlaylistInput,
  normalizedPlaylistUrl,
} = require('../fieldTraining/fieldTraining.recordedLectures.youtubeUrls');
const {
  createYoutubeClient,
  normalizeVideoMetadata,
} = require('../fieldTraining/fieldTraining.recordedLectures.youtubeClient');
const {
  RECORDED_LECTURE_TYPE,
  PROVIDERS,
  SOURCE_TYPES,
  STATUSES,
  MSG,
} = require('./trainingRecordedLectures.constants');

const TITLE_MAX = 255;
const DESCRIPTION_MAX = 8000;
const AVAILABILITY = Object.freeze({ AVAILABLE: 'AVAILABLE', UNAVAILABLE: 'UNAVAILABLE' });
const DUPLICATE = Object.freeze({
  NEW: 'NEW',
  ALREADY_IMPORTED: 'ALREADY_IMPORTED',
  UNAVAILABLE: 'UNAVAILABLE',
});
const SYNC = Object.freeze({
  EXISTING: 'EXISTING',
  NEW: 'NEW',
  UNAVAILABLE: 'UNAVAILABLE',
  REMOVED_FROM_SOURCE: 'REMOVED_FROM_SOURCE',
});

function clip(value, max) {
  if (value == null) return null;
  const text = String(value).trim();
  if (!text) return null;
  return text.length > max ? text.slice(0, max) : text;
}

function requireOrgWrite(requester) {
  if (isSystemWideAdmin(requester)) return;
  if (requester.roles?.includes('reviewer')) {
    throw new ApiError(403, 'Forbidden: reviewer is read-only');
  }
  if (
    !requester.roles?.includes('admin') &&
    !requester.roles?.includes('instructor') &&
    !requester.roles?.includes('trainer')
  ) {
    throw new ApiError(403, 'Forbidden');
  }
}

async function loadProgramOrThrow(programId, db = prisma) {
  const program = await db.training_programs.findUnique({ where: { id: programId } });
  if (!program || program.type !== 'TRAINING_COURSE') {
    throw new ApiError(404, 'الدورة غير موجودة', null, 'TRAINING_PROGRAM_NOT_FOUND');
  }
  return program;
}

async function assertManage(requester, programId, db = prisma) {
  const program = await loadProgramOrThrow(programId, db);
  assertOrganizationAccess(requester, program.organization_id);
  requireOrgWrite(requester);
  if (!requester?.__testSkipTrainerGuard) {
    await assertTrainerProgramAccess(requester, programId, 'can_manage_materials');
  }
  return program;
}

function classifyVideo(meta, existingIds, seenInPreview) {
  if (!meta?.available) {
    return { availability: AVAILABILITY.UNAVAILABLE, duplicateStatus: DUPLICATE.UNAVAILABLE };
  }
  if (existingIds.has(meta.providerVideoId) || seenInPreview.has(meta.providerVideoId)) {
    return { availability: AVAILABILITY.AVAILABLE, duplicateStatus: DUPLICATE.ALREADY_IMPORTED };
  }
  seenInPreview.add(meta.providerVideoId);
  return { availability: AVAILABILITY.AVAILABLE, duplicateStatus: DUPLICATE.NEW };
}

function toPreviewItem(meta, classification, playlistPosition) {
  return {
    provider: 'YOUTUBE',
    providerVideoId: meta?.providerVideoId || null,
    title: meta?.available ? meta.title : 'فيديو غير متاح',
    thumbnailUrl: meta?.thumbnailUrl || null,
    durationSeconds: meta?.durationSeconds ?? null,
    playlistPosition: playlistPosition ?? meta?.playlistPosition ?? null,
    availability: classification.availability,
    duplicateStatus: classification.duplicateStatus,
    privacyStatus: meta?.privacyStatus || null,
    description: meta?.available ? clip(meta.description, DESCRIPTION_MAX) : null,
    channelTitle: meta?.channelTitle || null,
    embeddable: meta?.embeddable ?? null,
  };
}

function mapLecture(row) {
  const status = String(row.lecture_status || (row.is_published ? 'published' : 'draft')).toLowerCase();
  return {
    id: row.id,
    programId: row.program_id,
    organizationId: row.organization_id,
    title: row.title,
    description: row.description,
    materialType: row.material_type,
    url: row.url,
    hasFile: Boolean(row.storage_key || row.file_id),
    fileId: row.file_id || null,
    mimeType: row.mime_type,
    durationSeconds: row.duration_seconds,
    availableFrom: row.available_from,
    isPublished: Boolean(row.is_published),
    visibility: row.visibility,
    sortOrder: row.sort_order,
    cohortId: row.cohort_id,
    sessionId: row.session_id,
    provider: row.provider ? String(row.provider).toUpperCase() : null,
    providerVideoId: row.provider_video_id || null,
    sourceType: row.source_type ? String(row.source_type).toUpperCase() : row.provider_video_id ? 'SINGLE' : 'MANUAL',
    sourcePlaylistId: row.source_playlist_id || null,
    sourcePlaylistUrl: row.source_playlist_url || null,
    thumbnailUrl: row.thumbnail_url || row.meta_json?.thumbnailUrl || null,
    status,
    lectureStatus: status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function createYoutubeImportService(deps = {}) {
  const youtube = deps.youtubeClient || createYoutubeClient(deps.youtube || {});
  const maxPlaylistItems = deps.maxPlaylistItems || env.YOUTUBE_PLAYLIST_MAX_ITEMS || 400;
  const db = deps.prisma || prisma;
  const recordAudit = deps.recordAudit || defaultRecordAudit;

  async function listYoutubeVideoIds(programId) {
    const rows = await db.training_materials.findMany({
      where: {
        program_id: programId,
        material_type: RECORDED_LECTURE_TYPE,
        provider: PROVIDERS.YOUTUBE,
        provider_video_id: { not: null },
      },
      select: { provider_video_id: true },
    });
    return new Set(rows.map((row) => row.provider_video_id).filter(Boolean));
  }

  async function findMaxSortOrder(programId) {
    const agg = await db.training_materials.aggregate({
      where: { program_id: programId, material_type: RECORDED_LECTURE_TYPE },
      _max: { sort_order: true },
    });
    return agg._max.sort_order;
  }

  function nextImportSortStart(maxSort) {
    if (maxSort == null) return 1;
    return maxSort + 1;
  }

  async function previewSingle(requester, programId, body = {}) {
    await assertManage(requester, programId, db);
    const parsed = parseYoutubeVideoInput(body.url);
    const item = await youtube.getVideo(parsed.videoId);
    const meta = normalizeVideoMetadata(item);
    if (!meta?.available) {
      throw new ApiError(404, MSG.youtubeVideoUnavailable, null, 'YOUTUBE_VIDEO_UNAVAILABLE');
    }
    const existing = await listYoutubeVideoIds(programId);
    return { preview: toPreviewItem(meta, classifyVideo(meta, existing, new Set()), null) };
  }

  async function importSingle(requester, programId, body = {}) {
    const program = await assertManage(requester, programId, db);
    const parsed = parseYoutubeVideoInput(body.url);
    const item = await youtube.getVideo(parsed.videoId);
    const meta = normalizeVideoMetadata(item);
    if (!meta?.available) {
      throw new ApiError(404, MSG.youtubeVideoUnavailable, null, 'YOUTUBE_VIDEO_UNAVAILABLE');
    }
    const existing = await listYoutubeVideoIds(programId);
    if (existing.has(meta.providerVideoId)) {
      throw new ApiError(409, MSG.duplicate, null, 'RECORDED_LECTURE_DUPLICATE');
    }
    const sortOrder = nextImportSortStart(await findMaxSortOrder(programId));
    let row;
    try {
      row = await db.training_materials.create({
        data: {
          program_id: programId,
          organization_id: program.organization_id,
          title: clip(meta.title, TITLE_MAX) || meta.providerVideoId,
          description: clip(meta.description, DESCRIPTION_MAX),
          material_type: RECORDED_LECTURE_TYPE,
          url: `https://www.youtube.com/watch?v=${meta.providerVideoId}`,
          duration_seconds: meta.durationSeconds,
          thumbnail_url: meta.thumbnailUrl,
          provider: PROVIDERS.YOUTUBE,
          provider_video_id: meta.providerVideoId,
          source_type: SOURCE_TYPES.SINGLE,
          lecture_status: STATUSES.DRAFT,
          is_published: false,
          sort_order: sortOrder,
          visibility: 'ENROLLED',
          meta_json: {
            thumbnailUrl: meta.thumbnailUrl,
            channelTitle: meta.channelTitle || null,
            embeddable: meta.embeddable ?? null,
          },
          created_by: requester.userId,
        },
      });
    } catch (err) {
      if (err?.code === 'P2002') {
        throw new ApiError(409, MSG.duplicate, null, 'RECORDED_LECTURE_DUPLICATE');
      }
      throw err;
    }
    await recordAudit({
      userId: requester.userId,
      organizationId: program.organization_id,
      actionType: 'RECORDED_LECTURE_IMPORTED_SINGLE',
      entityType: 'training_recorded_lecture',
      entityId: row.id,
      newValues: { programId, provider: 'youtube', count: 1 },
    });
    return { lecture: mapLecture(row), summary: { imported: 1, alreadyExisting: 0, unavailable: 0 } };
  }

  async function loadPlaylistCatalog(playlistId) {
    const playlist = await youtube.getPlaylist(playlistId);
    if (!playlist) {
      throw new ApiError(404, MSG.youtubePlaylistUnavailable, null, 'YOUTUBE_PLAYLIST_UNAVAILABLE');
    }
    const { items, totalResults } = await youtube.listPlaylistItems(playlistId, {
      maxItems: maxPlaylistItems,
    });
    const playlistTitle = String(playlist.snippet?.title || '').trim() || null;
    const ordered = [];
    const ids = [];
    items.forEach((entry, index) => {
      const videoId = entry.contentDetails?.videoId || entry.snippet?.resourceId?.videoId || null;
      const position = Number.isFinite(Number(entry.snippet?.position))
        ? Number(entry.snippet.position)
        : index;
      ordered.push({
        videoId,
        playlistPosition: position,
        snippetTitle: String(entry.snippet?.title || '').trim(),
      });
      if (videoId) ids.push(videoId);
    });
    const metadataById = await youtube.getVideos(ids);
    return { playlistTitle, totalResults, ordered, metadataById };
  }

  function buildPlaylistPreviewItems(catalog, existingIds) {
    const seen = new Set();
    const videos = catalog.ordered.map((entry) => {
      if (!entry.videoId) {
        return toPreviewItem(
          { providerVideoId: null, title: 'فيديو غير متاح', available: false },
          { availability: AVAILABILITY.UNAVAILABLE, duplicateStatus: DUPLICATE.UNAVAILABLE },
          entry.playlistPosition
        );
      }
      const raw = catalog.metadataById.get(entry.videoId);
      const meta = normalizeVideoMetadata(raw, { playlistPosition: entry.playlistPosition });
      if (!meta) {
        return toPreviewItem(
          {
            providerVideoId: entry.videoId,
            title: entry.snippetTitle || 'فيديو غير متاح',
            available: false,
          },
          { availability: AVAILABILITY.UNAVAILABLE, duplicateStatus: DUPLICATE.UNAVAILABLE },
          entry.playlistPosition
        );
      }
      return toPreviewItem(meta, classifyVideo(meta, existingIds, seen), entry.playlistPosition);
    });
    videos.sort((a, b) => (a.playlistPosition ?? 0) - (b.playlistPosition ?? 0));
    return videos;
  }

  function summarizePreview(videos) {
    return {
      found: videos.length,
      valid: videos.filter((v) => v.availability === AVAILABILITY.AVAILABLE).length,
      duplicate: videos.filter((v) => v.duplicateStatus === DUPLICATE.ALREADY_IMPORTED).length,
      unavailable: videos.filter((v) => v.availability === AVAILABILITY.UNAVAILABLE).length,
      newCount: videos.filter((v) => v.duplicateStatus === DUPLICATE.NEW).length,
    };
  }

  async function previewPlaylist(requester, programId, body = {}) {
    await assertManage(requester, programId, db);
    const parsed = parseYoutubePlaylistInput(body.url);
    const catalog = await loadPlaylistCatalog(parsed.playlistId);
    const existing = await listYoutubeVideoIds(programId);
    const videos = buildPlaylistPreviewItems(catalog, existing);
    const counts = summarizePreview(videos);
    if (!videos.length || counts.valid === 0) {
      throw new ApiError(400, MSG.youtubePlaylistEmpty, null, 'YOUTUBE_PLAYLIST_EMPTY');
    }
    return {
      playlist: {
        provider: 'YOUTUBE',
        playlistId: parsed.playlistId,
        playlistUrl: normalizedPlaylistUrl(parsed.playlistId),
        title: catalog.playlistTitle,
      },
      counts,
      videos,
    };
  }

  async function importPlaylist(requester, programId, body = {}) {
    const program = await assertManage(requester, programId, db);
    const parsed = parseYoutubePlaylistInput(body.url);
    const catalog = await loadPlaylistCatalog(parsed.playlistId);
    const existing = await listYoutubeVideoIds(programId);
    const videos = buildPlaylistPreviewItems(catalog, existing);
    const counts = summarizePreview(videos);
    if (!videos.length) {
      throw new ApiError(400, MSG.youtubePlaylistEmpty, null, 'YOUTUBE_PLAYLIST_EMPTY');
    }
    const importAll = body.import_all === true || body.importAll === true;
    const requested = Array.isArray(body.video_ids)
      ? body.video_ids
      : Array.isArray(body.videoIds)
        ? body.videoIds
        : [];
    const requestedSet = new Set(requested.map((id) => String(id || '').trim()).filter(Boolean));
    if (!importAll && requestedSet.size === 0) {
      throw new ApiError(400, MSG.youtubeSelectionRequired, null, 'YOUTUBE_IMPORT_SELECTION_REQUIRED');
    }
    const chosen = videos
      .filter((video) => {
        if (video.duplicateStatus !== DUPLICATE.NEW) return false;
        return importAll || requestedSet.has(video.providerVideoId);
      })
      .sort((a, b) => (a.playlistPosition ?? 0) - (b.playlistPosition ?? 0));

    let sortOrder = nextImportSortStart(await findMaxSortOrder(programId));
    const rows = chosen.map((video) => {
      const raw = catalog.metadataById.get(video.providerVideoId);
      const meta = normalizeVideoMetadata(raw, { playlistPosition: video.playlistPosition });
      const row = {
        program_id: programId,
        organization_id: program.organization_id,
        title: clip(meta?.title || video.title, TITLE_MAX) || video.providerVideoId,
        description: clip(meta?.description, DESCRIPTION_MAX),
        material_type: RECORDED_LECTURE_TYPE,
        url: `https://www.youtube.com/watch?v=${video.providerVideoId}`,
        duration_seconds: meta?.durationSeconds ?? video.durationSeconds,
        thumbnail_url: meta?.thumbnailUrl || video.thumbnailUrl,
        provider: PROVIDERS.YOUTUBE,
        provider_video_id: video.providerVideoId,
        source_type: SOURCE_TYPES.PLAYLIST,
        source_playlist_id: parsed.playlistId,
        source_playlist_url: normalizedPlaylistUrl(parsed.playlistId),
        lecture_status: STATUSES.DRAFT,
        is_published: false,
        sort_order: sortOrder,
        visibility: 'ENROLLED',
        meta_json: {
          thumbnailUrl: meta?.thumbnailUrl || video.thumbnailUrl,
          channelTitle: meta?.channelTitle || null,
        },
        created_by: requester.userId,
      };
      sortOrder += 1;
      return row;
    });

    let imported = 0;
    if (rows.length) {
      try {
        const result = await db.training_materials.createMany({ data: rows, skipDuplicates: true });
        imported = result.count || 0;
      } catch (err) {
        if (err?.code !== 'P2002') throw err;
        imported = 0;
        for (const row of rows) {
          try {
            await db.training_materials.create({ data: row });
            imported += 1;
          } catch (inner) {
            if (inner?.code !== 'P2002') throw inner;
          }
        }
      }
    }

    const alreadyExisting = counts.duplicate + Math.max(0, rows.length - imported);
    await recordAudit({
      userId: requester.userId,
      organizationId: program.organization_id,
      actionType: 'RECORDED_LECTURES_IMPORTED_PLAYLIST',
      entityType: 'training_recorded_lecture',
      entityId: programId,
      newValues: { programId, provider: 'youtube', count: imported, playlistId: parsed.playlistId },
    });
    log('info', 'training.recorded_lectures.youtube.import_playlist', {
      provider: 'youtube',
      operation: 'import_playlist',
      videoCount: imported,
      success: true,
    });
    return {
      playlist: {
        provider: 'YOUTUBE',
        playlistId: parsed.playlistId,
        playlistUrl: normalizedPlaylistUrl(parsed.playlistId),
        title: catalog.playlistTitle,
      },
      summary: {
        found: counts.found,
        valid: counts.valid,
        duplicate: counts.duplicate,
        unavailable: counts.unavailable,
        selected: chosen.length,
        imported,
        alreadyExisting,
        skippedUnavailable: counts.unavailable,
      },
    };
  }

  async function listProgramLectures(programId) {
    return db.training_materials.findMany({
      where: { program_id: programId, material_type: RECORDED_LECTURE_TYPE },
      orderBy: [{ sort_order: 'asc' }, { created_at: 'asc' }],
    });
  }

  function resolveSourcePlaylistId(body, lectures) {
    const requested = String(body?.playlist_id || body?.playlistId || '').trim();
    const sources = [
      ...new Set(
        lectures
          .filter((row) => row.source_type === SOURCE_TYPES.PLAYLIST && row.source_playlist_id)
          .map((row) => row.source_playlist_id)
      ),
    ];
    if (requested) {
      if (!sources.includes(requested)) {
        throw new ApiError(404, MSG.youtubePlaylistSourceMissing, null, 'YOUTUBE_PLAYLIST_SOURCE_MISSING');
      }
      return requested;
    }
    if (sources.length === 1) return sources[0];
    if (!sources.length) {
      throw new ApiError(400, MSG.youtubePlaylistSourceMissing, null, 'YOUTUBE_PLAYLIST_SOURCE_MISSING');
    }
    throw new ApiError(400, MSG.youtubePlaylistSourceRequired, null, 'YOUTUBE_PLAYLIST_SOURCE_REQUIRED');
  }

  async function previewPlaylistSync(requester, programId, body = {}) {
    await assertManage(requester, programId, db);
    const lectures = await listProgramLectures(programId);
    const playlistId = resolveSourcePlaylistId(body, lectures);
    const catalog = await loadPlaylistCatalog(playlistId);
    const byVideoId = new Map(
      lectures
        .filter((row) => row.provider === PROVIDERS.YOUTUBE && row.provider_video_id)
        .map((row) => [row.provider_video_id, row])
    );
    const seen = new Set();
    const playlistVideoIds = new Set();
    const videos = catalog.ordered.map((entry) => {
      if (!entry.videoId) {
        return {
          provider: 'YOUTUBE',
          providerVideoId: null,
          title: 'فيديو غير متاح',
          thumbnailUrl: null,
          durationSeconds: null,
          playlistPosition: entry.playlistPosition,
          syncStatus: SYNC.UNAVAILABLE,
          availability: AVAILABILITY.UNAVAILABLE,
          lectureId: null,
        };
      }
      playlistVideoIds.add(entry.videoId);
      const raw = catalog.metadataById.get(entry.videoId);
      const meta = normalizeVideoMetadata(raw, { playlistPosition: entry.playlistPosition });
      const lms = byVideoId.get(entry.videoId) || null;
      if (!meta?.available) {
        return {
          provider: 'YOUTUBE',
          providerVideoId: entry.videoId,
          title: meta?.title || entry.snippetTitle || 'فيديو غير متاح',
          thumbnailUrl: meta?.thumbnailUrl || null,
          durationSeconds: meta?.durationSeconds ?? null,
          playlistPosition: entry.playlistPosition,
          syncStatus: SYNC.UNAVAILABLE,
          availability: AVAILABILITY.UNAVAILABLE,
          lectureId: lms?.id || null,
        };
      }
      const already = Boolean(lms) || seen.has(entry.videoId);
      seen.add(entry.videoId);
      return {
        provider: 'YOUTUBE',
        providerVideoId: entry.videoId,
        title: meta.title,
        thumbnailUrl: meta.thumbnailUrl,
        durationSeconds: meta.durationSeconds,
        playlistPosition: entry.playlistPosition,
        syncStatus: already ? SYNC.EXISTING : SYNC.NEW,
        availability: AVAILABILITY.AVAILABLE,
        lectureId: lms?.id || null,
      };
    });
    const removed = lectures
      .filter(
        (row) =>
          row.source_playlist_id === playlistId &&
          row.provider_video_id &&
          !playlistVideoIds.has(row.provider_video_id)
      )
      .map((row) => ({
        lectureId: row.id,
        providerVideoId: row.provider_video_id,
        title: row.title,
        syncStatus: SYNC.REMOVED_FROM_SOURCE,
      }));
    return {
      playlist: {
        provider: 'YOUTUBE',
        playlistId,
        playlistUrl: normalizedPlaylistUrl(playlistId),
        title: catalog.playlistTitle,
      },
      counts: {
        found: videos.length,
        existing: videos.filter((v) => v.syncStatus === SYNC.EXISTING).length,
        newCount: videos.filter((v) => v.syncStatus === SYNC.NEW).length,
        unavailable: videos.filter((v) => v.syncStatus === SYNC.UNAVAILABLE).length,
        removedFromSource: removed.length,
      },
      videos,
      removed,
    };
  }

  async function applyPlaylistSync(requester, programId, body = {}) {
    const preview = await previewPlaylistSync(requester, programId, body);
    const program = await loadProgramOrThrow(programId, db);
    const importAll = body.import_all === true || body.importAll === true || body.import_new === true;
    const requested = new Set(
      (Array.isArray(body.video_ids) ? body.video_ids : Array.isArray(body.videoIds) ? body.videoIds : [])
        .map((id) => String(id || '').trim())
        .filter(Boolean)
    );
    const chosen = preview.videos.filter((video) => {
      if (video.syncStatus !== SYNC.NEW) return false;
      return importAll || requested.has(video.providerVideoId);
    });
    let imported = 0;
    if (chosen.length) {
      const result = await importPlaylist(requester, programId, {
        url: preview.playlist.playlistUrl,
        video_ids: chosen.map((v) => v.providerVideoId),
      });
      imported = result.summary.imported;
    }
    if (body.hide_removed === true || body.hideRemoved === true) {
      for (const item of preview.removed) {
        await db.training_materials.update({
          where: { id: item.lectureId },
          data: { lecture_status: STATUSES.HIDDEN, is_published: false, updated_at: new Date() },
        });
      }
    }
    await recordAudit({
      userId: requester.userId,
      organizationId: program.organization_id,
      actionType: 'RECORDED_LECTURE_PLAYLIST_SYNCED',
      entityType: 'training_recorded_lecture',
      entityId: programId,
      newValues: { programId, imported, playlistId: preview.playlist.playlistId },
    });
    return { ...preview, summary: { ...preview.counts, imported } };
  }

  return {
    previewSingle,
    importSingle,
    previewPlaylist,
    importPlaylist,
    previewPlaylistSync,
    applyPlaylistSync,
    mapLecture,
    listYoutubeVideoIds,
  };
}

const youtubeImportService = createYoutubeImportService();

module.exports = {
  ...youtubeImportService,
  createYoutubeImportService,
  clip,
  AVAILABILITY,
  DUPLICATE,
  SYNC,
};
