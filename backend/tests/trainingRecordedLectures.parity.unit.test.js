'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const {
  parseYoutubeVideoInput,
  parseYoutubePlaylistInput,
} = require('../src/modules/fieldTraining/fieldTraining.recordedLectures.youtubeUrls');
const {
  createYoutubeImportService,
} = require('../src/modules/trainingPrograms/trainingRecordedLectures.youtubeImport.service');
const {
  createWatchService,
} = require('../src/modules/trainingPrograms/trainingRecordedLectures.watch.service');
const {
  upsertPresentInTx,
} = require('../src/modules/trainingPrograms/trainingRecordedLectures.attendanceFromCompletion.service');
const { reachedCompletion } = require('../src/modules/fieldTraining/fieldTraining.recordedLectures.intervals');

const ROOT = path.join(__dirname, '..');
const FRONTEND = path.join(ROOT, '..', 'frontend');
const PROGRAM = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const VIDEO = 'dQw4w9WgXcQ';
const VIDEO2 = 'oHg5SJYRHA0';
const PLAYLIST = 'PLtestPlay01';

function admin() {
  return {
    userId: '33333333-3333-4333-8333-333333333333',
    roles: ['admin'],
    organizationId: ORG,
    isGlobal: true,
    __testSkipTrainerGuard: true,
  };
}

function videoItem(id, title, duration = 'PT1M30S') {
  return {
    id,
    snippet: { title, description: `${title} desc`, thumbnails: { high: { url: `https://img.example/${id}.jpg` } } },
    contentDetails: { duration },
    status: { privacyStatus: 'unlisted', uploadStatus: 'processed', embeddable: true },
  };
}

function createMemoryPrisma(seedLectures = []) {
  const lectures = [...seedLectures];
  return {
    training_programs: {
      findUnique: async ({ where }) =>
        where.id === PROGRAM ? { id: PROGRAM, organization_id: ORG, type: 'TRAINING_COURSE' } : null,
    },
    training_materials: {
      findMany: async ({ where }) =>
        lectures.filter((row) => {
          if (where.program_id && row.program_id !== where.program_id) return false;
          if (where.material_type && row.material_type !== where.material_type) return false;
          if (where.provider && row.provider !== where.provider) return false;
          if (where.provider_video_id?.not === null && !row.provider_video_id) return false;
          return true;
        }),
      aggregate: async () => ({
        _max: { sort_order: lectures.reduce((max, row) => Math.max(max, row.sort_order || 0), 0) || null },
      }),
      create: async ({ data }) => {
        if (
          lectures.some(
            (row) =>
              row.program_id === data.program_id &&
              row.provider === data.provider &&
              row.provider_video_id === data.provider_video_id
          )
        ) {
          const err = new Error('dup');
          err.code = 'P2002';
          throw err;
        }
        const row = { id: `lec-${lectures.length + 1}`, ...data };
        lectures.push(row);
        return row;
      },
      createMany: async ({ data }) => {
        let count = 0;
        for (const item of data) {
          if (
            lectures.some(
              (row) =>
                row.program_id === item.program_id &&
                row.provider_video_id === item.provider_video_id
            )
          ) {
            continue;
          }
          lectures.push({ id: `lec-${lectures.length + 1}`, ...item });
          count += 1;
        }
        return { count };
      },
      update: async ({ where, data }) => {
        const row = lectures.find((item) => item.id === where.id);
        Object.assign(row, data);
        return row;
      },
    },
    _lectures: lectures,
  };
}

describe('institution recorded lectures parity', () => {
  it('reuses Field Training YouTube URL parsers', () => {
    assert.equal(parseYoutubeVideoInput('https://youtu.be/dQw4w9WgXcQ').videoId, VIDEO);
    assert.equal(parseYoutubeVideoInput('https://www.youtube.com/embed/dQw4w9WgXcQ').videoId, VIDEO);
    assert.equal(
      parseYoutubePlaylistInput('https://www.youtube.com/playlist?list=PLtestPlay01').playlistId,
      PLAYLIST
    );
  });

  it('previews and imports a single video with real metadata, then rejects duplicates', async () => {
    const prisma = createMemoryPrisma();
    const service = createYoutubeImportService({
      prisma,
      recordAudit: async () => {},
      youtubeClient: {
        getVideo: async () => videoItem(VIDEO, 'Intro'),
        getVideos: async () => new Map(),
        getPlaylist: async () => null,
        listPlaylistItems: async () => ({ items: [], totalResults: 0 }),
      },
    });
    const preview = await service.previewSingle(admin(), PROGRAM, {
      url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    });
    assert.equal(preview.preview.title, 'Intro');
    assert.equal(preview.preview.durationSeconds, 90);
    assert.equal(preview.preview.duplicateStatus, 'NEW');
    const imported = await service.importSingle(admin(), PROGRAM, {
      url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    });
    assert.equal(imported.summary.imported, 1);
    assert.equal(prisma._lectures[0].duration_seconds, 90);
    assert.equal(prisma._lectures[0].lecture_status, 'draft');
    await assert.rejects(
      () => service.importSingle(admin(), PROGRAM, { url: 'https://youtu.be/dQw4w9WgXcQ' }),
      (err) => err.code === 'RECORDED_LECTURE_DUPLICATE'
    );
  });

  it('imports a multi-page playlist in original order and skips unavailable/duplicates', async () => {
    const prisma = createMemoryPrisma([
      {
        id: 'existing',
        program_id: PROGRAM,
        material_type: 'RECORDED_LECTURE',
        provider: 'youtube',
        provider_video_id: VIDEO,
        sort_order: 1,
      },
    ]);
    const service = createYoutubeImportService({
      prisma,
      recordAudit: async () => {},
      youtubeClient: {
        getVideo: async () => null,
        getPlaylist: async () => ({ snippet: { title: 'Course list' } }),
        listPlaylistItems: async () => ({
          totalResults: 3,
          items: [
            { snippet: { position: 0, title: 'A', resourceId: { videoId: VIDEO } }, contentDetails: { videoId: VIDEO } },
            { snippet: { position: 1, title: 'B', resourceId: { videoId: VIDEO2 } }, contentDetails: { videoId: VIDEO2 } },
            { snippet: { position: 2, title: 'Deleted video' }, contentDetails: {} },
          ],
        }),
        getVideos: async (ids) => {
          const map = new Map();
          if (ids.includes(VIDEO)) map.set(VIDEO, videoItem(VIDEO, 'A', 'PT2M'));
          if (ids.includes(VIDEO2)) map.set(VIDEO2, videoItem(VIDEO2, 'B', 'PT3M'));
          return map;
        },
      },
    });
    const preview = await service.previewPlaylist(admin(), PROGRAM, {
      url: `https://www.youtube.com/playlist?list=${PLAYLIST}`,
    });
    assert.equal(preview.playlist.title, 'Course list');
    assert.equal(preview.videos.length, 3);
    assert.equal(preview.videos[0].duplicateStatus, 'ALREADY_IMPORTED');
    assert.equal(preview.videos[1].duplicateStatus, 'NEW');
    assert.equal(preview.videos[2].availability, 'UNAVAILABLE');
    const imported = await service.importPlaylist(admin(), PROGRAM, {
      url: `https://www.youtube.com/playlist?list=${PLAYLIST}`,
      import_all: true,
    });
    assert.equal(imported.summary.imported, 1);
    const created = prisma._lectures.find((row) => row.provider_video_id === VIDEO2);
    assert.equal(created.title, 'B');
    assert.equal(created.duration_seconds, 180);
    assert.equal(created.source_type, 'playlist');
  });

  it('does not complete a lecture by seeking to the end', () => {
    assert.equal(reachedCompletion(5, 100, 90), false);
    assert.equal(reachedCompletion(90, 100, 90), true);
  });

  it('heartbeat seek/pause does not count as watched coverage', async () => {
    const repo = {
      findLecture: async () => ({
        id: 'lec-1',
        program_id: PROGRAM,
        material_type: 'RECORDED_LECTURE',
        is_published: true,
        lecture_status: 'published',
        duration_seconds: 100,
        session_id: null,
      }),
      findEnrollmentForProgram: async () => ({ id: 'enr-1', user_id: 'u1', status: 'ACTIVE' }),
      ensureProgress: async () => ({
        id: 'p1',
        unique_watched_seconds: 0,
        total_playback_seconds: 0,
        last_position_seconds: 0,
        heartbeat_cursors: {},
        segments: [],
      }),
      applyHeartbeatTransaction: async ({ next }) => next,
    };
    const watch = createWatchService({ watchRepo: repo, getCompletionThresholdPercent: () => 90 });
    const seek = await watch.processHeartbeat(PROGRAM, 'lec-1', 'u1', {
      watchSessionId: '44444444-4444-4444-8444-444444444444',
      sequenceNumber: 1,
      fromSecond: 0,
      toSecond: 99,
      currentTime: 99,
      playerState: 'SEEKING',
    });
    assert.equal(seek.progress.uniqueWatchedSeconds, 0);
    assert.equal(seek.progress.completedAt, null);
  });

  it('does not overwrite attended or finalized institution attendance', async () => {
    const txPresent = {
      training_materials: {
        findUnique: async () => ({
          id: 'lec',
          session_id: 'sess',
          program_id: PROGRAM,
          title: 'L',
          material_type: 'RECORDED_LECTURE',
        }),
      },
      training_sessions: { findUnique: async () => ({ id: 'sess', cohort_id: 'coh', title: 'S' }) },
      training_enrollments: {
        findUnique: async () => ({
          id: 'enr',
          user_id: 'u1',
          cohort_id: 'coh',
          status: 'ACTIVE',
          organization_id: ORG,
        }),
      },
      training_attendance_records: {
        findUnique: async () => ({ id: 'att', status: 'present' }),
      },
    };
    const skipped = await upsertPresentInTx(txPresent, {
      lectureId: 'lec',
      enrollmentId: 'enr',
      userId: 'u1',
    });
    assert.equal(skipped.skipped, 'ALREADY_ATTENDED');

    const txDone = {
      ...txPresent,
      training_enrollments: {
        findUnique: async () => ({
          id: 'enr',
          user_id: 'u1',
          cohort_id: 'coh',
          status: 'COMPLETED',
          organization_id: ORG,
        }),
      },
    };
    const finalized = await upsertPresentInTx(txDone, {
      lectureId: 'lec',
      enrollmentId: 'enr',
      userId: 'u1',
    });
    assert.equal(finalized.skipped, 'ENROLLMENT_FINALIZED');
  });

  it('keeps YouTube credentials off the frontend bundle sources', () => {
    const files = [
      'src/features/training/training.service.js',
      'src/features/training/components/RecordedLecturesManager.jsx',
      'src/pages/shared/RecordedLecturePlayerPage.jsx',
    ];
    for (const rel of files) {
      const src = fs.readFileSync(path.join(FRONTEND, rel), 'utf8');
      assert.equal(src.includes('YOUTUBE_API_KEY'), false);
    }
  });

  it('does not modify Field Training recorded lecture routes', () => {
    const ft = fs.readFileSync(
      path.join(ROOT, 'src/modules/fieldTraining/fieldTraining.recordedLectures.routes.js'),
      'utf8'
    );
    assert.match(ft, /youtube\/playlist\/preview/);
    assert.match(ft, /watch-session/);
  });
});
