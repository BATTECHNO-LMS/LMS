# EPROJECTO MASS 502 + FIELD TRAINING 403 — ROOT CAUSE REPORT

Date: 2026-11-17  
Environment: production (`eprojecto.com` → host Nginx → `battechno-lms-frontend:8080` → `backend:4000`)  
Scope: diagnose first, then stabilize; two failure classes treated separately until proven otherwise.

---

## 1. Exact Nginx 502 error

From `battechno-lms-frontend` (container Nginx), failure window `2026-11-17 14:00:16–14:00:59 UTC`:

```text
upstream prematurely closed connection while reading response header from upstream
  upstream: "http://172.19.0.3:4000/api/v1/public/landing-stats"
  (also dashboard-summary, notifications, announcements, onboarding, popups)

connect() failed (111: Connection refused) while connecting to upstream
  upstream: "http://172.19.0.3:4000/..."
```

Host Nginx (`/var/log/nginx/error.log`) was empty for these events; it only proxies to `127.0.0.1:8080`.

---

## 2. Backend container state (at diagnosis)

| Field | Value |
|---|---|
| Status | running / healthy (between crashes) |
| RestartCount | **58** (then climbed to 61 during reproduction) |
| OOMKilled | **false** |
| ExitCode (die events) | **1** |
| Memory limit | 1.5 GiB |
| Host RAM/CPU/disk | healthy (load ~0.1, 11Gi free, disk 6%) |

Docker events showed rapid `die` → `start` (e.g. execDuration 38s then crash again).

---

## 3. Restart / OOM findings

- **Not OOM.**
- Process exit accompanied by npm:

```text
npm error signal SIGSEGV
npm error command sh -c node scripts/start-production.js
```

Historical log contains **167** `SIGSEGV` markers.

---

## 4. Node exception findings

- No useful `uncaughtException` / `unhandledRejection` before death (native segfault).
- **Reproducible trigger:** `GET /api/v1/public/landing-stats` against the long-lived API process returned empty reply (~0.35s) and incremented `RestartCount`.
- Sequential Prisma metric queries in a fresh Node process succeeded; the long-lived HTTP process crashed on the landing-stats cold path (homepage stampede + concurrent metric fan-out / raw JSONB upsert correlated).

---

## 5. DB / pool findings

| Check | Result |
|---|---|
| `SELECT 1` (n=15) | min **489ms**, median **492ms**, p95 **1352ms** |
| Host | Neon pooler `*-pooler.*.neon.tech` (us-east-2) |
| Raw `DATABASE_URL` query params | `connection_limit` / `pool_timeout` unset in env string |
| Runtime pool helper | `applyPrismaPoolParams` still injects defaults (`connection_limit=25`, `pool_timeout=20`, `pgbouncer=true` on pooler) |
| `new PrismaClient()` | single factory in `src/config/db.js` (no per-request explosion) |
| Pool exhaustion messages | not observed as primary crash signal |

Latency is a **performance concern**, not the direct 502 mechanism. 502 was process death.

---

## 6. Frontend duplicate-request findings

On student dashboard load, concurrent widgets fire:

- `announcements/active`
- `popups/active`
- `notifications/unread-count` (also `refetchInterval: 60_000`)
- `onboarding/active` (+ `guide_key=field_training_student`)
- `student/onboarding/field-training`
- `dashboard-summary`
- `field-training/attendance-window/active`

Plus public homepage `landing-stats`.

During backend death, React Query retries on 5xx amplified 502s (default allowed up to 2 retries).

---

## 7. Retry / polling findings

**Before**

- Query default: retry 5xx up to **2**; no exponential delay configured.
- Student progress poll: every **30s** while each call often took **10–13s** (overlap risk).
- Attendance windows: `retry: false` (good).

**After**

- Query default: max **1** retry on 5xx/network; **no retry on 4xx including 403**; `retryDelay` exponential.
- Progress poll: **120s**, staleTime **60s**.

---

## 8. Exact Field Training 403 response

```text
HTTP 403
code: PORTAL_MISMATCH
message: لا تملك صلاحية تنفيذ هذه العملية.
reason (security log): PORTAL_MISMATCH
routes:
  /api/v1/student/field-training
  /api/v1/student/field-training/my-applications
  /api/v1/student/field-training/attendance-window/active
```

Middleware: `requireOrganizationType('UNIVERSITY')` on student FT router.

---

## 9. First failing authorization gate

| Gate | Result |
|---|---|
| Request reaches auth | YES |
| JWT/session valid | YES (login 200; other student APIs 200) |
| Student role | PASS |
| Portal type (token) | PASS (`UNIVERSITY`) |
| Account active | PASS |
| Email verified | PASS (test account verified; OTP not the gate for this failure) |
| University mapping / org bridge | **FAIL** → `organizationType = null` |
| Field Training eligibility/service | not reached while portal gate failed |

**First failing gate: Portal / `organizationType` (`PORTAL_MISMATCH`).**

---

## 10. Aqaba account profile (test student)

| Field | Value |
|---|---|
| Email | `999900001@aut.edu.jo` |
| Status | active |
| Email verified | yes |
| Role | student |
| `primary_university_id` | Aqaba internal UUID |
| Org assignments | none (same as working Zarqa student) |
| Pre-fix `organizationType` | **null** |
| Post-fix `organizationType` | **UNIVERSITY** |

---

## 11. University mapping

| Side | Pre-fix | Post-fix |
|---|---|---|
| Directory / domain | `aut.edu.jo` | unchanged |
| Internal university | exists, active | exists; `code=AUT` |
| `universities.organization_id` | **NULL** (only active uni missing org) | set → org `9444bca2-…` type `UNIVERSITY` |
| Isra / Ahliyya | already had org | unchanged |
| Baseline catalog | **Aqaba missing** | Aqaba added so seed keeps org bridge |

Working Zarqa student had `organization_id` set → portal gate PASS without org assignment rows.

---

## 12. Role / portal mapping

- Role code `student` correct.
- Login `portalType=UNIVERSITY` correct.
- `isGlobal=false` correct.
- Failure was org-type resolution from missing university↔organization bridge, not wrong role.

---

## 13. Email verification gate

- Not the cause for the observed Aqaba test account (verified + active).
- OTP delivery remains a separate risk for *newly registered* unverified students, but it does **not** explain these 403s or the mass 502s.

---

## 14. Opportunity eligibility

After portal fix, Aqaba student sees:

```text
التدريب الميداني الفصل الاول لطلبة جامعة العقبة للتكنولوجيا 2026/2027
```

`my-applications`: empty list (200).  
`attendance-window/active`: `{ windows: [] }` (200) — empty, not forbidden.

---

## 15. Fixes applied

### P0 — Mass 502

1. Confirmed SIGSEGV + landing-stats as crash trigger.
2. Reworked `landingStats.service.js`: sequential metrics, single-flight, stale/empty fallback.
3. Reworked `landingStats.repository.js`: Prisma upsert instead of raw JSONB upsert.
4. Rebuilt/redeployed production backend (`RestartCount` reset to 0).

### P1 — Request amplification

1. Frontend `queryClient`: no 403 retry; max 1 retry on 5xx with backoff.
2. Slowed student progress polling (30s → 120s).
3. Rebuilt/redeployed production frontend.

### P2 — Field Training 403

1. Created Aqaba `UNIVERSITY` organization and linked `universities.organization_id`.
2. Auth context defense: university portal + primary university ⇒ treat as `UNIVERSITY` if org row missing (never as global).
3. Added Aqaba to `baselineCatalog.js` for durable seed/org bridge.

---

## 16. Before / after request counts (dashboard)

| Signal | Before | After |
|---|---|---|
| Widget fan-out on dashboard | ~6–8 parallel GETs | same set (bounded) |
| 5xx retries | up to 2 | max 1 |
| Progress polling | 30s | 120s |
| 403 retries | possible via default if misclassified | explicitly never |

Exact browser HAR “first 30s” count was not captured in-lab; production access logs during failure showed repeated identical GETs under retry while upstream was dead.

---

## 17. Before / after error rates

| Metric | Before | After |
|---|---|---|
| `landing-stats` curl | empty reply / process death | **30/30 HTTP 200**, RestartCount unchanged |
| `health` | OK when up | **50/50 HTTP 200** |
| Via frontend Nginx `landing-stats` | 502 during crash window | **20/20 HTTP 200** post-fix |
| Backend RestartCount | 58–61 | **0** after recreate |
| Aqaba FT list / apps / attendance | 403 `PORTAL_MISMATCH` | **200** |

---

## 18. Regression tests

| Check | Result |
|---|---|
| Aqaba login | PASS |
| Aqaba `/student/field-training` | PASS (1 opportunity) |
| Aqaba `/my-applications` | PASS (empty) |
| Aqaba `/attendance-window/active` | PASS (empty windows) |
| Dashboard widgets (announcements/popups/notifications/summary) | PASS 200 |
| Landing-stats stability | PASS |
| `landingStatsCache.unit.test.js` (local) | PASS |
| Cross-university isolation | not re-fuzzed end-to-end; Aqaba only sees Aqaba opportunity |
| Isra / Ahliyya / MEU live browser | not re-run in this window; org bridges already present for Isra/Ahliyya |

Suggested commit message (not committed):

```text
fix: stabilize api upstream and student field training access
```

---

## Residual risks

1. Neon US-east latency (~0.5s+ per query) still makes heavy FT progress endpoints slow.
2. Puppeteer/Chromium remains in the image; PDF paths should stay isolated from request storms.
3. Frontend UX differentiation (empty vs 403 vs 502 toasts) is only partially improved via retry policy; dedicated dashboard error banner not added in this pass.
4. Full multi-university browser matrix should be re-checked after traffic settles.
