# 05 — Owner approvals required to unblock deploy

Sign each item explicitly. None are pre-claimed.

1. **Enum mapping correction** — approve native `help_content_status` + `user_guide_status` (reject `@@map("content_publish_status")`) per `02_PRISMA_ENUM_PRODUCTION_DECISION.md`.
2. **CMS physical SQL** — approve **skipping** `20261201120000_cms_schema_alignment` on production because columns/enum already match (`03_CMS_PHYSICAL_MIGRATION_GATE.md`).
3. **Production change window** — authorize controlled web/backend cutover on `srv1829646` / `/root/eprojecto` with verified backup first.
4. **Preserve production local edits** — current live tree has uncommitted owner/runtime files; authorize merge strategy (keep server copies vs overwrite from candidate) for:
   - `backend/scripts/lib/baselineCatalog.js`
   - `backend/src/modules/auth/currentAuthContext.js`
   - `backend/src/modules/public/landingStats.*`
   - `frontend/src/features/fieldTraining/hooks/useStudentFieldTraining.js`
   - `frontend/src/lib/queryClient.js`
   - `docker-compose.yml`

After 1–4 are signed, resume Phase 9 controlled deployment and live verification on https://eprojecto.com.
