# 07 — Route-specific style loading

| Route family | CSS after Phase 3 |
|--------------|-------------------|
| Home | global index + Home-*.css (tailwind) |
| Login / auth | global index (includes auth.scss) |
| Admin Users / non-FT | global index only (no FT/analytics) |
| Admin Analytics | global + analytics-*.css |
| Admin / Instructor / Reviewer FT | global + field-training-*.css |
| Student portal (any) | global + field-training-*.css (StudentLayout) |
| Training course detail | global + assessment-builder-*.css |
| Internship journey | global + internship-journey.css |

## Unexpected / documented

Student Dashboard loads FT CSS because `StudentAttendanceWindowPopup` uses `.ft-modal*` classes from StudentLayout.
