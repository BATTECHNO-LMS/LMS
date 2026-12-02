# 03 — SCSS import graph

```mermaid
flowchart TD
  main["main.jsx"] --> app["app.scss"]
  app --> foundations["reset / typography / globals / tokens"]
  app --> shared["buttons forms cards tables modals design-system"]
  app --> layouts["dashboard sidebar header footer"]
  app --> portals["auth student admin-pages crud instructor reviewer notifications"]
  home["Home.jsx"] --> tw["landing-tailwind + backgrounds + phone"]
  journey["InternshipJourneyPage"] --> ij["internship-journey.css"]
  ftEnsure["ensureFieldTrainingStyles.js"] --> ftScss["field-training.scss"]
  ftScss --> ftPage["_field-training.scss"]
  ftScss --> ftEval["_training-evaluation.scss"]
  ftScss --> ftRep["_training-reports.scss"]
  ftScss --> ab["_assessment-builder.scss"]
  anEnsure["ensureAnalyticsStyles.js"] --> anScss["analytics.scss"]
  abEnsure["ensureAssessmentBuilderStyles.js"] --> abOnly["_assessment-builder.scss"]
```

## Why large CSS was global before

`app.scss` `@use`'d `_field-training.scss` (~195 KB source) and analytics/assessment modules unconditionally from `main.jsx`, so every route including Home paid for FT admin CSS.
