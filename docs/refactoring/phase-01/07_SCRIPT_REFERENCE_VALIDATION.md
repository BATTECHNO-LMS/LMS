# 07 — Script reference validation

| Script | Status | Notes |
|--------|--------|-------|
| `frontend/scripts/prepare-landing-illustrations.js` | **PASS** | All listed source SVGs exist; not in package.json scripts (manual utility) |
| `backend/scripts/probe-email-delivery.js` | **PASS** | Uses `probeEmailDelivery` + string `delivered@resend.dev`; does not import npm `resend` |
| Backend email send path | **PASS** | `email.service.js` fetch to Resend API |

No broken regeneration scripts found that required repair in Phase 1.
