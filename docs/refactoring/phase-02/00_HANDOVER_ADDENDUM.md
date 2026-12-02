# Phase 1 → Phase 2 handover addendum

## 1. `resend` npm package removal — SAFE

| Check | Result |
|-------|--------|
| `require('resend')` / `from 'resend'` / `new Resend` | **None** in repo |
| Email delivery path | `backend/src/shared/services/email.service.js` → `fetch('https://api.resend.com/emails')` |
| Registration OTP | `sendEmailVerificationOtp` → `sendViaResend` (fetch) |
| Password recovery | `sendPasswordResetOtpEmail` → `sendViaResend` (fetch) |
| Probe script | `probe-email-delivery.js` uses `probeEmailDelivery` (fetch) |
| Provider factory / dynamic import of npm `resend` | **None** |
| `backend/package.json` | `resend` absent (Phase 1) |
| Isolated unit | `tests/email.delivery.unit.test.js` **PASS** (classification + timeout; no Neon) |

**Conclusion:** Keep `resend` package removed. Restore not required. “Resend” in code means the HTTP API / OTP resend endpoints, not the npm SDK.

Invitations / notifications that send email go through the same service or are out-of-band; no alternate email SDK found.

## 2. Isolated authenticated browser environment

Established under `frontend/tests/isolated-browser/`:

- Synthetic admin/student users + token (fixtures)
- Fail-closed network: abort `eprojecto.com` / `neon.tech`
- Mock `/api/*` JSON envelopes only
- Runner: `npm run test:isolated-browser` → Puppeteer + system Chrome + Vite preview
- **Result:** PASS admin FT manage, student FT detail, public home (blocked=0)

## 3. Field Training evaluation UI test failure

| Item | Detail |
|------|--------|
| Test | `hides the native file chooser…` in `fieldTrainingEvaluation.ui.test.js` |
| Assertion | `assert.doesNotMatch(tabSource, /<input[^>]*type="file"/)` |
| Root cause | `ManageEvaluationTemplateTab` has a **legitimate hidden Excel (.xlsx) template upload** `<input type="file" accept=".xlsx…">`. DOCX upload correctly uses `DocxTemplateDropzone`. The regex is broader than the DOCX-chooser intent. |
| Classification | **PRE_EXISTING_CONFIRMED** — unrelated to Phase 1 barrels/`resend` and unrelated to Phase 2 lazy-tab splits |
| Action | **DEFER** — do not weaken the test; do not remove Excel upload. Follow-up: narrow assertion to DOCX-only (exclude `accept=".xlsx"`) in a dedicated UI-contract fix |

## 4. Entry chunk vs initial JS graph

| Metric | Definition |
|--------|------------|
| Entry chunk | Single `script[type=module]` in `dist/index.html` |
| Initial JS graph | Entry + all `link[rel=modulepreload]` |

Do **not** treat entry alone as cold-load JS. Script: `frontend/scripts/measure-initial-js-graph.mjs` (`npm run measure:initial-js`).

Comparable Vite reporter numbers (same method as Phase 0 `bundle-baseline.json`):

| | Entry raw/gzip | Full initial JS graph raw/gzip |
|--|----------------|--------------------------------|
| Phase 0/1 baseline | 555.11 / 179.38 | 877.97 / 274.37 |
| After Phase 2 | **543.34 / 174.97** | **~866.08 / ~269.98** |

Filesystem bytes for entry are ~626 KB (Vite under-reports vs disk; historical Phase 0 note already mentioned ~624 KB vs Vite 555). Reports below use Vite reporter for continuity unless labeled FS.
