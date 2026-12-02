# 08 — Unused and duplicate CSS

## Removals this phase

No selector-level deletions. Improvement comes from **not emitting** FT/analytics/builder CSS into the global chunk.

## Duplication note

`assessment-builder` is `@use`'d inside FT feature entry **and** has a standalone ensure for course editors. Vite may emit overlapping rules in separate chunks when both load; course-only routes get the smaller builder chunk only.

## Unused CSS

Browser coverage matrix not fully collected (PARTIAL). No selectors removed based on homepage-only coverage.
