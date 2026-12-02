# 04 — CSS ownership manifest

See also `manifests/css-ownership.json`.

| Module | Classification | Load path |
|--------|----------------|-----------|
| abstracts/variables, mixins | DESIGN_TOKENS / MIXINS_AND_FUNCTIONS | global |
| base/* | GLOBAL_FOUNDATION | global |
| buttons, forms, cards, tables, modals, design-system | SHARED_UI | global |
| layouts/* | SHARED_LAYOUT | global |
| portal-selection, brand-logo, motifs | PUBLIC_HOME / AUTH | global |
| mfa-security, activity-audit | SHARED (auth/security chrome) | global |
| pages/auth, student, admin-pages, … | LEGACY_ACTIVE portal | global |
| pages/field-training | FIELD_TRAINING_SHARED | feature entry |
| training-evaluation / training-reports | FIELD_TRAINING_ADMIN / REPORTING | feature entry |
| assessment-builder | ASSESSMENTS | FT entry + course entry |
| analytics* | ANALYTICS | analytics entry |
| landing-tailwind | PUBLIC_HOME | Home.jsx |
| internship-journey.css | ROUTE_SPECIFIC | journey page |
