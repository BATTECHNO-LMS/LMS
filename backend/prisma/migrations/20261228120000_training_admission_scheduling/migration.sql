-- Training admission and scheduling (reviewed canonical migration).
-- Additive only: creates new admission_* objects and does not alter existing tables.
-- No campaign is created, so public intake stays closed until an administrator publishes one.

-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "admission_campaign_status" AS ENUM ('draft', 'published', 'closed', 'archived');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "admission_edu_category" AS ENUM ('UNIVERSITY_FT', 'BTEC_IT', 'BTEC_BUSINESS', 'OTHER');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "admission_application_status" AS ENUM ('SUBMITTED', 'UNDER_REVIEW', 'INFORMATION_REQUIRED', 'PRE_ACCEPTED', 'WAITING_FOR_SCHEDULE', 'WAITLISTED', 'SCHEDULE_PROPOSED', 'AWAITING_CONFIRMATION', 'CONFIRMED', 'ENROLLED', 'IN_TRAINING', 'COMPLETED', 'REJECTED', 'WITHDRAWN', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "admission_delivery_mode" AS ENUM ('FACE_TO_FACE', 'ONLINE', 'HYBRID');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "admission_group_status" AS ENUM ('draft', 'open', 'full', 'in_progress', 'completed', 'cancelled');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "admission_reservation_status" AS ENUM ('held', 'confirmed', 'expired', 'released', 'cancelled');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "admission_waitlist_status" AS ENUM ('waiting', 'offered', 'accepted', 'declined', 'cancelled');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- CreateTable
CREATE TABLE IF NOT EXISTS "admission_campaigns" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" VARCHAR(80) NOT NULL,
    "name_ar" VARCHAR(255) NOT NULL,
    "name_en" VARCHAR(255) NOT NULL,
    "description_ar" TEXT,
    "description_en" TEXT,
    "status" "admission_campaign_status" NOT NULL DEFAULT 'draft',
    "opens_at" TIMESTAMPTZ(6),
    "closes_at" TIMESTAMPTZ(6),
    "training_starts_on" DATE,
    "training_ends_on" DATE,
    "categories" "admission_edu_category"[],
    "delivery_modes" "admission_delivery_mode"[],
    "capacity_limit" INTEGER,
    "public_visible" BOOLEAN NOT NULL DEFAULT false,
    "settings_json" JSONB,
    "created_by_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admission_campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "admission_pathways" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "campaign_id" UUID,
    "code" VARCHAR(80) NOT NULL,
    "name_ar" VARCHAR(255) NOT NULL,
    "name_en" VARCHAR(255) NOT NULL,
    "description_ar" TEXT,
    "description_en" TEXT,
    "objectives_json" JSONB,
    "prerequisites_json" JSONB,
    "categories" "admission_edu_category"[],
    "delivery_modes" "admission_delivery_mode"[],
    "min_capacity" INTEGER NOT NULL DEFAULT 5,
    "max_capacity" INTEGER NOT NULL DEFAULT 20,
    "required_trainer_tags" TEXT[],
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admission_pathways_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "admission_schools" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name_ar" VARCHAR(255) NOT NULL,
    "name_en" VARCHAR(255),
    "directorate_ar" VARCHAR(255),
    "directorate_en" VARCHAR(255),
    "governorate" VARCHAR(120),
    "organization_id" UUID,
    "supports_btec_it" BOOLEAN NOT NULL DEFAULT true,
    "supports_btec_biz" BOOLEAN NOT NULL DEFAULT true,
    "is_verified" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admission_schools_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "admission_rooms" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name_ar" VARCHAR(255) NOT NULL,
    "name_en" VARCHAR(255),
    "location_ar" VARCHAR(255),
    "location_en" VARCHAR(255),
    "seat_capacity" INTEGER NOT NULL,
    "computer_count" INTEGER,
    "equipment_json" JSONB,
    "pathway_tags" TEXT[],
    "operating_hours" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admission_rooms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "admission_trainer_profiles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "specializations" TEXT[],
    "pathway_codes" TEXT[],
    "max_daily_hours" INTEGER NOT NULL DEFAULT 6,
    "max_weekly_hours" INTEGER NOT NULL DEFAULT 30,
    "availability_json" JSONB,
    "unavailable_dates" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admission_trainer_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "admission_training_groups" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "campaign_id" UUID NOT NULL,
    "pathway_id" UUID NOT NULL,
    "code" VARCHAR(80) NOT NULL,
    "name_ar" VARCHAR(255) NOT NULL,
    "name_en" VARCHAR(255) NOT NULL,
    "category" "admission_edu_category" NOT NULL,
    "delivery_mode" "admission_delivery_mode" NOT NULL DEFAULT 'FACE_TO_FACE',
    "trainer_profile_id" UUID,
    "room_id" UUID,
    "starts_on" DATE,
    "ends_on" DATE,
    "weekly_schedule" JSONB,
    "required_hours" INTEGER NOT NULL,
    "min_capacity" INTEGER NOT NULL DEFAULT 5,
    "max_capacity" INTEGER NOT NULL DEFAULT 20,
    "reserved_seats" INTEGER NOT NULL DEFAULT 0,
    "confirmed_seats" INTEGER NOT NULL DEFAULT 0,
    "status" "admission_group_status" NOT NULL DEFAULT 'draft',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admission_training_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "admission_applications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "reference_code" VARCHAR(40) NOT NULL,
    "campaign_id" UUID NOT NULL,
    "pathway_id" UUID,
    "category" "admission_edu_category" NOT NULL,
    "status" "admission_application_status" NOT NULL DEFAULT 'SUBMITTED',
    "full_name_ar" VARCHAR(255) NOT NULL,
    "full_name_en" VARCHAR(255),
    "email" VARCHAR(255) NOT NULL,
    "phone" VARCHAR(40) NOT NULL,
    "alt_phone" VARCHAR(40),
    "governorate" VARCHAR(120),
    "city" VARCHAR(120),
    "university_label" VARCHAR(255),
    "university_id" UUID,
    "faculty_label" VARCHAR(255),
    "major_label" VARCHAR(255),
    "academic_year" VARCHAR(40),
    "university_student_no" VARCHAR(80),
    "school_id" UUID,
    "school_label_suggested" VARCHAR(255),
    "btec_grade" VARCHAR(80),
    "required_hours" INTEGER,
    "preferred_start_date" DATE,
    "earliest_start_date" DATE,
    "latest_start_date" DATE,
    "delivery_mode" "admission_delivery_mode" NOT NULL DEFAULT 'FACE_TO_FACE',
    "availability_json" JSONB NOT NULL,
    "hard_constraints_json" JSONB,
    "soft_preferences_json" JSONB,
    "guardian_name" VARCHAR(255),
    "guardian_phone" VARCHAR(40),
    "consent_required" BOOLEAN NOT NULL DEFAULT false,
    "consent_verified" BOOLEAN NOT NULL DEFAULT false,
    "linked_user_id" UUID,
    "tracking_token_hash" VARCHAR(128),
    "tracking_token_expires" TIMESTAMPTZ(6),
    "idempotency_key" VARCHAR(80),
    "admin_notes_private" TEXT,
    "submitted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admission_applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "admission_application_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "application_id" UUID NOT NULL,
    "from_status" "admission_application_status",
    "to_status" "admission_application_status" NOT NULL,
    "actor_user_id" UUID,
    "reason" TEXT,
    "meta_json" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admission_application_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "admission_group_assignments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "group_id" UUID NOT NULL,
    "application_id" UUID NOT NULL,
    "status" VARCHAR(40) NOT NULL DEFAULT 'proposed',
    "score_json" JSONB,
    "explanation_ar" TEXT,
    "explanation_en" TEXT,
    "assigned_by_id" UUID,
    "confirmed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admission_group_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "admission_seat_reservations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "group_id" UUID NOT NULL,
    "application_id" UUID NOT NULL,
    "status" "admission_reservation_status" NOT NULL DEFAULT 'held',
    "holds_until" TIMESTAMPTZ(6) NOT NULL,
    "created_by_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admission_seat_reservations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "admission_waitlist_entries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "application_id" UUID NOT NULL,
    "pathway_id" UUID,
    "status" "admission_waitlist_status" NOT NULL DEFAULT 'waiting',
    "priority" INTEGER NOT NULL DEFAULT 0,
    "reason" TEXT,
    "added_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admission_waitlist_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "admission_sessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "group_id" UUID NOT NULL,
    "trainer_profile_id" UUID,
    "room_id" UUID,
    "starts_at" TIMESTAMPTZ(6) NOT NULL,
    "ends_at" TIMESTAMPTZ(6) NOT NULL,
    "timezone" VARCHAR(64) NOT NULL DEFAULT 'Asia/Amman',
    "status" VARCHAR(40) NOT NULL DEFAULT 'scheduled',
    "title_ar" VARCHAR(255),
    "title_en" VARCHAR(255),
    "recurrence_key" VARCHAR(80),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admission_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "admission_reschedule_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "application_id" UUID NOT NULL,
    "from_group_id" UUID,
    "requested_json" JSONB,
    "reason" TEXT,
    "status" VARCHAR(40) NOT NULL DEFAULT 'pending',
    "decided_by_id" UUID,
    "decision_reason" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admission_reschedule_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "admission_reference_counters" (
    "year" INTEGER NOT NULL,
    "last_value" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admission_reference_counters_pkey" PRIMARY KEY ("year")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "admission_campaigns_code_key" ON "admission_campaigns"("code");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_admission_campaigns_status" ON "admission_campaigns"("status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_admission_campaigns_window" ON "admission_campaigns"("opens_at", "closes_at");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "admission_pathways_code_key" ON "admission_pathways"("code");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_admission_pathways_active" ON "admission_pathways"("is_active");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_admission_pathways_campaign" ON "admission_pathways"("campaign_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_admission_schools_active" ON "admission_schools"("is_active", "is_verified");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_admission_schools_org" ON "admission_schools"("organization_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_admission_rooms_active" ON "admission_rooms"("is_active");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "admission_trainer_profiles_user_id_key" ON "admission_trainer_profiles"("user_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_admission_trainer_profiles_active" ON "admission_trainer_profiles"("is_active");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "admission_training_groups_code_key" ON "admission_training_groups"("code");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_admission_groups_campaign_status" ON "admission_training_groups"("campaign_id", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_admission_groups_pathway" ON "admission_training_groups"("pathway_id");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "admission_applications_reference_code_key" ON "admission_applications"("reference_code");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "admission_applications_idempotency_key_key" ON "admission_applications"("idempotency_key");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_admission_apps_campaign_status" ON "admission_applications"("campaign_id", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_admission_apps_email" ON "admission_applications"("email");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_admission_apps_category_status" ON "admission_applications"("category", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_admission_apps_submitted" ON "admission_applications"("submitted_at");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "uq_admission_apps_campaign_email_category" ON "admission_applications"("campaign_id", "email", "category");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_admission_app_events_app" ON "admission_application_events"("application_id", "created_at");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_admission_group_assignments_app" ON "admission_group_assignments"("application_id");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "uq_admission_group_assignment" ON "admission_group_assignments"("group_id", "application_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_admission_reservations_group" ON "admission_seat_reservations"("group_id", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_admission_reservations_expiry" ON "admission_seat_reservations"("holds_until", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_admission_reservations_app_status" ON "admission_seat_reservations"("application_id", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_admission_waitlist_queue" ON "admission_waitlist_entries"("status", "priority", "added_at");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "uq_admission_waitlist_app" ON "admission_waitlist_entries"("application_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_admission_sessions_group" ON "admission_sessions"("group_id", "starts_at");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_admission_sessions_room" ON "admission_sessions"("room_id", "starts_at", "ends_at");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_admission_sessions_trainer" ON "admission_sessions"("trainer_profile_id", "starts_at", "ends_at");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_admission_reschedule_app" ON "admission_reschedule_requests"("application_id", "status");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "admission_pathways" ADD CONSTRAINT "admission_pathways_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "admission_campaigns"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "admission_training_groups" ADD CONSTRAINT "admission_training_groups_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "admission_campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "admission_training_groups" ADD CONSTRAINT "admission_training_groups_pathway_id_fkey" FOREIGN KEY ("pathway_id") REFERENCES "admission_pathways"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "admission_training_groups" ADD CONSTRAINT "admission_training_groups_trainer_profile_id_fkey" FOREIGN KEY ("trainer_profile_id") REFERENCES "admission_trainer_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "admission_training_groups" ADD CONSTRAINT "admission_training_groups_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "admission_rooms"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "admission_applications" ADD CONSTRAINT "admission_applications_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "admission_campaigns"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "admission_applications" ADD CONSTRAINT "admission_applications_pathway_id_fkey" FOREIGN KEY ("pathway_id") REFERENCES "admission_pathways"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "admission_applications" ADD CONSTRAINT "admission_applications_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "admission_schools"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "admission_application_events" ADD CONSTRAINT "admission_application_events_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "admission_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "admission_group_assignments" ADD CONSTRAINT "admission_group_assignments_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "admission_training_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "admission_group_assignments" ADD CONSTRAINT "admission_group_assignments_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "admission_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "admission_seat_reservations" ADD CONSTRAINT "admission_seat_reservations_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "admission_training_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "admission_seat_reservations" ADD CONSTRAINT "admission_seat_reservations_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "admission_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "admission_waitlist_entries" ADD CONSTRAINT "admission_waitlist_entries_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "admission_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "admission_sessions" ADD CONSTRAINT "admission_sessions_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "admission_training_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "admission_sessions" ADD CONSTRAINT "admission_sessions_trainer_profile_id_fkey" FOREIGN KEY ("trainer_profile_id") REFERENCES "admission_trainer_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "admission_sessions" ADD CONSTRAINT "admission_sessions_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "admission_rooms"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "admission_reschedule_requests" ADD CONSTRAINT "admission_reschedule_requests_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "admission_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Seat accounting can never go negative.
DO $$ BEGIN
  ALTER TABLE "admission_training_groups" ADD CONSTRAINT "chk_admission_groups_seats"
    CHECK ("reserved_seats" >= 0 AND "confirmed_seats" >= 0 AND "max_capacity" > 0);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Default pathway catalogue.
INSERT INTO "admission_pathways" ("code", "name_ar", "name_en", "categories", "delivery_modes", "required_trainer_tags", "display_order")
VALUES
  ('web-dev', 'تطوير الويب', 'Web Development', '{BTEC_IT,UNIVERSITY_FT}', '{FACE_TO_FACE,ONLINE,HYBRID}', '{}', 0),
  ('software-dev', 'تطوير البرمجيات', 'Software Development', '{BTEC_IT,UNIVERSITY_FT}', '{FACE_TO_FACE,ONLINE,HYBRID}', '{}', 1),
  ('cybersecurity', 'الأمن السيبراني', 'Cybersecurity', '{BTEC_IT}', '{FACE_TO_FACE,ONLINE,HYBRID}', '{}', 2),
  ('digital-marketing', 'التسويق الرقمي', 'Digital Marketing', '{BTEC_BUSINESS}', '{FACE_TO_FACE,ONLINE,HYBRID}', '{}', 3),
  ('business-mgmt', 'إدارة الأعمال', 'Business Management', '{BTEC_BUSINESS}', '{FACE_TO_FACE,ONLINE,HYBRID}', '{}', 4),
  ('field-training-general', 'التدريب الميداني الجامعي', 'University Field Training', '{UNIVERSITY_FT}', '{FACE_TO_FACE,ONLINE,HYBRID}', '{}', 5)
ON CONFLICT ("code") DO NOTHING;
