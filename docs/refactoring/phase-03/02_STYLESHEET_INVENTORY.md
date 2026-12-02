# 02 — Stylesheet inventory (summary)

Largest active sources under `frontend/src`:

| Path | ~KB | Ownership | Phase 3 action |
|------|-----|-----------|----------------|
| `pages/_field-training.scss` | 194.5 | FIELD_TRAINING_* | Route/feature entry |
| `pages/_student.scss` | 53.3 | STUDENT_PORTAL | Remains global (dashboard cards) |
| `pages/_admin-pages.scss` | 42.9 | ADMIN_PORTAL | Remains global |
| `landing-tailwind.css` | 40.4 | PUBLIC_HOME | Already Home-only |
| `internship-journey.css` | 34.6 | ROUTE_SPECIFIC | Already page import |
| `components/_task-submission.scss` | 24.4 | SHARED / training | Remains global |
| `pages/_auth.scss` | 22.5 | AUTHENTICATION | Remains global (login shells) |
| `pages/_assessment-builder.scss` | 20.6 | ASSESSMENTS | Feature entry |
| `components/_training-evaluation.scss` | 16.2 | FIELD_TRAINING | With FT entry |
| `components/_design-system.scss` | 15.3 | SHARED_UI | Global foundation |
| `pages/_analytics.scss` + analytics-* | ~20 | ANALYTICS | Feature entry |
| `app.scss` | 1.5 | GLOBAL | Slimmed |

Entry: `main.jsx` → `app.scss`. Home adds Tailwind/backgrounds/phone CSS. No CSS Modules in tree. No CSS-in-JS framework.
