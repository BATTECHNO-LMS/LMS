# 01 — Production infrastructure preflight (read-only)

Evidence: `evidence/ssh-preflight.log`, `evidence/ssh-preflight2.log`

| Check | Result |
|---|---|
| Server | `srv1829646` / `187.55.228.232` |
| Active directory | `/root/eprojecto` |
| Git HEAD | `30e78ee99ed37fb4f02e074da44d20e99be0ba53` (`main`) |
| Docker | `battechno-lms-backend` healthy (`127.0.0.1:4400→4000`); `battechno-lms-frontend` healthy (`127.0.0.1:8080→8080`) |
| Unrelated apps | gigzhouse / mazare3 present — not modified |
| Nginx | `eprojecto.com` TLS enabled; www → `https://eprojecto.com/` 301 |
| Health | `/health` → 200 on backend; `/` → 200 on frontend |
| Public site | `https://eprojecto.com/` → 200 (~0.32s) |
| Uploads mount | `/root/eprojecto/storage/uploads` → `/app/uploads` |
| Disk / RAM | 10% disk used; ~13.9 GiB mem available |
| Backups present | `/root/deployment-backups/eprojecto-*` including `eprojecto-migration-20261129-142129` |

**Production modifications during preflight:** none.
