# 13 — Homepage CMS Schema Proposal (NOT APPLIED)

**Status:** Proposal only. Do **not** run against production without separate owner approval.

**Current interim storage:** `system_settings.setting_key = 'homepage_cms_v1'` (JSON draft + published). Verified content remains in frontend registers under `frontend/src/features/homepage/`.

## Proposed tables (minimal)

```prisma
model homepage_sections {
  id           String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  section_key  String   @unique @db.VarChar(80)
  visible      Boolean  @default(true)
  display_order Int     @default(0)
  updated_at   DateTime @updatedAt @db.Timestamptz(6)
}

model homepage_agreements {
  id              String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  slug            String   @unique @db.VarChar(120)
  title_ar        String
  title_en        String
  institution_ar  String
  institution_en  String
  category        String   @db.VarChar(40)
  summary_ar      String?
  summary_en      String?
  agreement_date  DateTime? @db.Date
  logo_asset_id   String?  @db.Uuid
  cover_asset_id  String?  @db.Uuid
  cooperation_areas Json?
  featured        Boolean  @default(false)
  publication_status String @default("draft") @db.VarChar(20) // draft|published|archived
  display_order   Int      @default(0)
  created_at      DateTime @default(now()) @db.Timestamptz(6)
  updated_at      DateTime @updatedAt @db.Timestamptz(6)
}

model homepage_events { /* parallel fields + event_date, location, status upcoming|completed */ }
model homepage_news { /* bilingual body, category, seo_json, featured, publication_status */ }
model homepage_gallery_items { /* asset ref, category, alt bilingual, publication_status */ }
```

## Authorization

- Write/publish: `super_admin` only (global).
- Public read: `publication_status = published` only.
- Never store confidential contract PDFs in these tables.

## Migration plan

1. Validate on isolated local DB.
2. Backfill from current registers.
3. Flip public readers to DB.
4. Keep registers as seed/fixtures for a transition window.
