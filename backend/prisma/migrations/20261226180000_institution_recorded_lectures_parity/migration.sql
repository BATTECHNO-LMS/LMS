-- Additive Institution Training Course recorded-lecture parity.
-- Extends training_materials (existing lecture catalog) and adds watch progress.
-- Does not alter Field Training recorded-lecture tables, scoring, or historical results.

ALTER TABLE "training_materials"
  ADD COLUMN IF NOT EXISTS "provider" VARCHAR(20),
  ADD COLUMN IF NOT EXISTS "provider_video_id" VARCHAR(128),
  ADD COLUMN IF NOT EXISTS "source_type" VARCHAR(20),
  ADD COLUMN IF NOT EXISTS "source_playlist_id" VARCHAR(128),
  ADD COLUMN IF NOT EXISTS "source_playlist_url" VARCHAR(2000),
  ADD COLUMN IF NOT EXISTS "thumbnail_url" VARCHAR(1000),
  ADD COLUMN IF NOT EXISTS "lecture_status" VARCHAR(20) NOT NULL DEFAULT 'published';

UPDATE "training_materials"
SET "lecture_status" = CASE
  WHEN "is_published" = TRUE THEN 'published'
  ELSE 'draft'
END
WHERE "material_type" = 'RECORDED_LECTURE';

CREATE UNIQUE INDEX IF NOT EXISTS "uq_training_recorded_lectures_program_provider_video"
  ON "training_materials" ("program_id", "provider", "provider_video_id")
  WHERE "material_type" = 'RECORDED_LECTURE'
    AND "provider_video_id" IS NOT NULL
    AND "provider" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "idx_training_recorded_lectures_program_status_sort"
  ON "training_materials" ("program_id", "lecture_status", "sort_order")
  WHERE "material_type" = 'RECORDED_LECTURE';

CREATE INDEX IF NOT EXISTS "idx_training_recorded_lectures_playlist"
  ON "training_materials" ("program_id", "source_playlist_id")
  WHERE "source_playlist_id" IS NOT NULL;

CREATE TABLE IF NOT EXISTS "training_recorded_lecture_progress" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "lecture_id" UUID NOT NULL,
  "enrollment_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "video_duration_seconds" INTEGER,
  "unique_watched_seconds" INTEGER NOT NULL DEFAULT 0,
  "total_playback_seconds" INTEGER NOT NULL DEFAULT 0,
  "last_position_seconds" INTEGER NOT NULL DEFAULT 0,
  "progress_percentage" DECIMAL(5, 2),
  "started_at" TIMESTAMPTZ(6),
  "last_watched_at" TIMESTAMPTZ(6),
  "completed_at" TIMESTAMPTZ(6),
  "heartbeat_cursors" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "training_recorded_lecture_progress_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "training_recorded_lecture_watch_segments" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "progress_id" UUID NOT NULL,
  "start_second" INTEGER NOT NULL,
  "end_second" INTEGER NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "training_recorded_lecture_watch_segments_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "training_recorded_lecture_progress"
  ADD CONSTRAINT "training_recorded_lecture_progress_lecture_id_fkey"
  FOREIGN KEY ("lecture_id") REFERENCES "training_materials"("id")
  ON DELETE RESTRICT ON UPDATE NO ACTION;

ALTER TABLE "training_recorded_lecture_progress"
  ADD CONSTRAINT "training_recorded_lecture_progress_enrollment_id_fkey"
  FOREIGN KEY ("enrollment_id") REFERENCES "training_enrollments"("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "training_recorded_lecture_watch_segments"
  ADD CONSTRAINT "training_recorded_lecture_watch_segments_progress_id_fkey"
  FOREIGN KEY ("progress_id") REFERENCES "training_recorded_lecture_progress"("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE UNIQUE INDEX IF NOT EXISTS "uq_trl_progress_lecture_enrollment"
  ON "training_recorded_lecture_progress" ("lecture_id", "enrollment_id");

CREATE INDEX IF NOT EXISTS "idx_trl_progress_lecture"
  ON "training_recorded_lecture_progress" ("lecture_id");

CREATE INDEX IF NOT EXISTS "idx_trl_progress_enrollment"
  ON "training_recorded_lecture_progress" ("enrollment_id");

CREATE INDEX IF NOT EXISTS "idx_trl_progress_user"
  ON "training_recorded_lecture_progress" ("user_id");

CREATE INDEX IF NOT EXISTS "idx_trl_progress_last_watched"
  ON "training_recorded_lecture_progress" ("last_watched_at");

CREATE INDEX IF NOT EXISTS "idx_trl_watch_segments_progress"
  ON "training_recorded_lecture_watch_segments" ("progress_id");
