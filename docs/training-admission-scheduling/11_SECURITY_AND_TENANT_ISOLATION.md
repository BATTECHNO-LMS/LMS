# 11 — Security and Tenant Isolation

## API surface

Mounted in `backend/src/routes/index.js`:

| Prefix | Router | Auth |
|--------|--------|------|
| `/public/training-admission` | `publicAdmissionRouter` | None |
| `/admin/training-admission` | `adminAdmissionRouter` | JWT + `super_admin` \| `admin` |

## Public endpoints

### Config (`GET /config`)

Read-only aggregate of campaigns, pathways, schools. No PII. Degrades safely if tables missing (empty campaigns, fallback pathways).

### Submit (`POST /applications`)

**Controls:**

- Campaign gate (`assertCampaignOpen`) prevents closed/hidden intakes
- Input validation on required identity fields and availability object
- Email normalized to lowercase
- Consent gate when required
- Rate limit: **20 requests / 15 minutes / IP**
- Idempotency key against duplicate network retries
- Unique constraint per campaign + email + category

**Secrets handling:**

- Tracking token returned once in cleartext; DB stores **SHA-256** hash only (`tracking_token_hash`)
- Expiry `tracking_token_expires` (30 days)

**PII stored:** names, phones, academic labels, availability JSON, optional guardian — standard data-protection policies apply; `admin_notes_private` for staff only (not exposed in `publicApplicationView`).

### Track (`POST /applications/track`)

**Dual verification** (either suffices):

1. Valid `token` matching hash and not expired
2. `email` matching application email (case-insensitive)

Otherwise **403** `ADMISSION_TRACK_FORBIDDEN` — mitigates enumeration of reference codes alone.

Rate limit: **60 / 15 min / IP**.

Returns limited view; includes `availability` for authenticated track session (not on initial submit response).

## Admin endpoints

All routes use `authenticate` middleware and `authorizeRoles('super_admin', 'admin')`.

Capabilities:

- Full application PII and history
- Arbitrary status transitions subject to state machine
- Campaign/group/room mutation
- Scheduling preview/commit (capacity side effects)

**No per-university or per-school RBAC** in this module — centralized EP operators only.

## Tenant isolation assessment

| Entity | Tenant key | Notes |
|--------|------------|-------|
| `admission_schools.organization_id` | Optional institution UUID | Not enforced on reads/writes yet |
| `admission_applications` | No `organization_id` | Single-platform admission pool |
| Universities on application | Label text / optional `university_id` | Form does not set `university_id` today |
| Campaigns | Global | No tenant scoping |

**Conclusion:** Admission data is **platform-scoped** for EPROJECTO operators. School and university tenants **do not** have isolated admin APIs in this slice. Future hardening should add:

- Row-level filters by `organization_id` for institution portal roles
- Separate public campaigns per tenant if white-label schools apply

## Status machine integrity

`assertTransition` prevents arbitrary status jumps (400 `ADMISSION_INVALID_TRANSITION`). Events table provides audit trail with `actor_user_id`.

## Scheduling integrity

Commit requires valid transitions and live capacity check. See doc 07 for concurrency caveats.

## Dependencies

- Shared `ApiError` / `success` response envelope
- Prisma client — SQL injection mitigated via parameterized queries
- No file upload on admission form (reduced attack surface)

## Compliance notes

- BTEC consent fields support guardian coordination; legal copy on review step (AR/EN via i18n)
- Disclaimer in public config: submission does not guarantee acceptance
- Migration is **additive** — no alteration of existing FT or auth tables (doc 08)

## Security testing

Dedicated penetration or OWASP review **not run** for this module (doc 13).