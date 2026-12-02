# 15 — Historical Achievements Schema Proposal (NOT APPLIED)

**Status:** Proposal only. Current implementation uses `system_settings.homepage_historical_achievements_v1`.

```prisma
model historical_training_achievements {
  id                      String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  institution_name_ar     String
  institution_name_en     String
  institution_type        String   @db.VarChar(32) // university|institution
  university_id           String?  @db.Uuid
  year                    Int
  program_name_ar         String
  program_name_en         String
  specialization_ar       String?
  specialization_en       String?
  category                String   @db.VarChar(40) // field_training|btec_it|btec_business|...
  trainees                Int      @default(0)
  completed_trainees      Int      @default(0)
  letters_issued          Int      @default(0)
  completed_hours         Int      @default(0)
  practical_projects      Int?
  exclude_platform_overlap Boolean @default(false)
  counting_scope          String   @db.VarChar(80)
  source_label_ar         String?
  source_label_en         String?
  evidence_private        String?  // never public
  admin_notes_private     String?  // never public
  verification_status     String   @default("pending") @db.VarChar(20)
  publication_approved    Boolean  @default(false)
  created_by              String?  @db.Uuid
  updated_by              String?  @db.Uuid
  created_at              DateTime @default(now()) @db.Timestamptz(6)
  updated_at              DateTime @updatedAt @db.Timestamptz(6)

  @@index([publication_approved, verification_status])
  @@index([university_id, year])
  @@index([category, year])
}

model historical_training_achievement_audit {
  id          String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  record_id   String   @db.Uuid
  action      String   @db.VarChar(40)
  actor_id    String?  @db.Uuid
  detail      Json?
  created_at  DateTime @default(now()) @db.Timestamptz(6)
}
```

Validate on disposable local PostgreSQL before any production migration.
