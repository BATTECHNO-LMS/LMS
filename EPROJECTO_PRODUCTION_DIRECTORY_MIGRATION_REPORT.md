# EPROJECTO PRODUCTION DIRECTORY MIGRATION REPORT

**Server:** srv1829646 (`187.55.228.232`)  
**Migration date (UTC):** 2026-11-29 14:21–14:27  
**Canonical app path:** `/root/eprojecto`  
**Canonical domain:** `https://eprojecto.com`  
**Database schema migration:** NONE  
**Git operations:** none (no commit/push)  
**Unrelated applications modified:** NO

---

## 1. Original production directory

**Active runtime:** `/root/BATTECHNO_LMS`  
Compose project: `battechno_lms`  
Config: `/root/BATTECHNO_LMS/docker-compose.yml`

`/root/LMS` was a Git worktree (same HEAD) used historically as pull source. It had **no** production `.env` and was **not** the running Compose project.

## 2. Original HEAD

| Tree | Branch | HEAD |
|------|--------|------|
| `/root/BATTECHNO_LMS` | `main` | `30e78ee99ed37fb4f02e074da44d20e99be0ba53` |
| `/root/LMS` | `main` | `30e78ee99ed37fb4f02e074da44d20e99be0ba53` |

Uncommitted production changes on the live tree (preserved into `/root/eprojecto` and backup patch):

- `backend/scripts/lib/baselineCatalog.js`
- `backend/src/modules/auth/currentAuthContext.js`
- `backend/src/modules/public/landingStats.repository.js`
- `backend/src/modules/public/landingStats.service.js`
- `frontend/src/features/fieldTraining/hooks/useStudentFieldTraining.js`
- `frontend/src/lib/queryClient.js`

## 3. Old containers

- `battechno-lms-backend` (`battechno_lms-backend`) — healthy; RestartCount was 55 (pre-existing); OOM=false; port `127.0.0.1:4400→4000`
- `battechno-lms-frontend` (`battechno_lms-frontend`) — healthy; RestartCount 0; port `127.0.0.1:8080→8080`

Not touched: `gigzhouse-*`, `mazare3-*`, PM2 `jeeran-*`.

## 4. Old mounts

```text
bind  /root/BATTECHNO_LMS/storage/uploads  →  /app/uploads
```

Env source: Compose `env_file: ./backend/.env` → `/root/BATTECHNO_LMS/backend/.env` (mode 600, 59 keys).

## 5. Old Nginx topology

```text
Internet
→ Host Nginx (TLS)
   eprojecto.com → http://127.0.0.1:8080
   www.eprojecto.com → 301 https://eprojecto.com$request_uri
   lms.battechno.com → 301 https://eprojecto.com$request_uri
→ frontend container Nginx :8080
→ backend Express :4000
```

Host Nginx had **no** filesystem roots under `/root/LMS` or `/root/BATTECHNO_LMS`.

---

## 6. Backup location

`/root/deployment-backups/eprojecto-migration-20261129-142129/`

Contains: PRE_DEPLOY.txt, compose, nginx copies, `backend.env` (chmod 600), env key list, docker inspect JSON, image list, uncommitted patch, upload file list + checksum sample, tagged images `battechno_lms-*:pre-migration-20261129-142129`.

## 7. Source selected

**SOURCE_DIRECTORY:** `/root/BATTECHNO_LMS` (running Compose + env + uploads + uncommitted live files)  
**SOURCE_HEAD:** `30e78ee`  
**SOURCE_BRANCH:** `main`

## 8. New `/root/eprojecto` layout

Populated with `rsync` (excluded `node_modules`, `frontend/dist`, `qa-artifacts`, tmp/logs).  
`.git` preserved. Compose `name: eprojecto` added locally (not committed).  
Project: `eprojecto` → `/root/eprojecto/docker-compose.yml`.

---

## 9. Env migration

Copied `/root/BATTECHNO_LMS/backend/.env` → `/root/eprojecto/backend/.env` (chmod 600).  
Runtime: `RESEND_API_KEY` present, `JWT_SECRET` present, `DATABASE_URL` present, `NODE_ENV=production`, `PUBLIC_BASE_URL=https://eprojecto.com`, `RESEND_FROM_EMAIL=no-reply@eprojecto.com`.  
`SKIP_PRISMA_MIGRATE_ON_START` used for first boot only, then removed. **No Prisma migrate.**

## 10. Upload/storage migration

| Metric | Before | After |
|--------|--------|-------|
| Files | 20 | 20 |
| Bytes | 65880126 | 65880126 |
| Sample PDF | present | present |

New mount: `/root/eprojecto/storage/uploads` → `/app/uploads`.  
Primary user files remain on R2 (`STORAGE_BACKEND=r2`); local bind holds completion letters / report exports.

## 11. Path replacements

No Nginx path edits required.  
Compose uses relative `./backend/.env` and `./storage/uploads`.  
Operational Compose project name: `eprojecto`.

## 12. Compose changes

- Local-only `name: eprojecto` in `/root/eprojecto/docker-compose.yml`
- `docker compose -p eprojecto config` **PASS**
- Images: `eprojecto-backend`, `eprojecto-frontend`
- Container names kept (`battechno-lms-*`) to avoid port/name cutover risk

## 13. Nginx changes

Config unchanged (already canonical).  
`nginx -t` PASS. Reloaded after cutover.

---

## 14. Build result

Frontend and backend images built **PASS** while the old stack was still serving.

## 15. Container health

After cutover: both healthy, RestartCount=0, OOM=false, ProjectDir=`/root/eprojecto`.  
Backend `/health` ok; `/health/ready` `database: connected`.

## 16. Live smoke results

| Check | Result |
|-------|--------|
| https://eprojecto.com/ | 200 |
| /login /register /forgot-password | 200 |
| /student/dashboard /admin /student/field-training | 200 (SPA) |
| landing-stats | 200 |
| JS/CSS/logo/favicon | 200 correct MIME |
| Login API (invalid body) | 400 VALIDATION_ERROR (alive, not 502) |
| Cutover window | brief host Nginx `connect() failed (111)` at 14:26:45 during stop/start only |

No authenticated session cookies were used (no production credential exercise). Routing/health/assets verified.

## 17. Legacy domain redirect

`lms.battechno.com` → **301** `https://eprojecto.com$request_uri` (verified via `--resolve` / Host header; public DNS from this host did not resolve the name).

www → 301 apex. HTTP → HTTPS 301.

## 18. Old path dependency search

Active Nginx / compose / container mounts / cron / systemd: **no** `/root/LMS` or `/root/BATTECHNO_LMS`.  
Backend mount source: `/root/eprojecto/storage/uploads`.

## 19. Old directory retirement

Renamed:

- `/root/LMS` → `/root/LMS.RETIRED.20261129-142720`
- `/root/BATTECHNO_LMS` → `/root/BATTECHNO_LMS.RETIRED.20261129-142720`

Second smoke after rename: health + homepage + login + dashboards + landing **PASS**.

## 20. Final cleanup result

Retired trees **deleted** after second smoke. Third smoke **PASS**.  
Left in place: `/root/eprojecto`, `/root/deployment-backups`, `/root/backups`, `/root/BATTECHNO_LMS_DEPLOY_BACKUPS`, Gigs_House, Jeeran, Shark-jo.

## 21. Rollback procedure

1. Restore env/compose from `/root/deployment-backups/eprojecto-migration-20261129-142129/` if needed.  
2. `docker compose -p eprojecto down`  
3. Recreate tree or retag images `battechno_lms-backend:pre-migration-20261129-142129` / frontend equivalent.  
4. If a full tree restore is required, recover from backup env + Git HEAD `30e78ee` + uncommitted patch `SOURCE_UNCOMMITTED.patch`.  
5. `nginx -t` then reload if Nginx files were changed (they were not).

---

**LIVE_VERIFICATION_PASS:** YES (directory/runtime migration)  
**Notes:** Uncommitted live files rebuilt into new images. `qa-artifacts` excluded from rsync (not runtime). Brief expected 502s only during the seconds-long cutover.
