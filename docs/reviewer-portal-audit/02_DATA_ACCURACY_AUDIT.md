# 02 — Data Accuracy Audit

Evidence: `qa/reviewer-audit/state/probe-before.json` (before) and `probe-after3.json` (after), produced by `qa/reviewer-audit/probe-reviewer-api.cjs` against the isolated API. Values are counts and names of synthetic records only.

## Expected vs observed (seed ground truth)

| Metric | Reviewer A1 expected | A1 before | A1 after | A2 expected | A2 before | A2 after | B expected | B before | B after |
|---|---|---|---|---|---|---|---|---|---|
| Dashboard total applicants | 3 | **7** | 3 | 2 | **7** | 2 | 2 | 2 | 2 |
| Students list rows | 3 | **0** | 3 | 2 | **0** | 2 | 2 | **0** | 2 |
| University report applicants | 3 | **7** | 3 | 2 | **7** | 2 | 2 | 2 | 2 |
| Opportunity O1 students | 2 | **6** | 2 | 2 | **6** | 2 | 0 | 0 | 0 |
| Opportunity O2 students | 1 | 1 | 1 | 0 | **1** | 0 | 2 | 2 | 2 |
| Task submission rate | 75% (3 of 4 expected) | **40%** | 75% | 25% | **40%** | 25% | unknown (no tasks) | null | null |
| Evaluation list rows (incl. not generated) | 3 | — | 3 | 2 | — | 2 | 2 | **0** | 2 |

Bold = incorrect.

## Root causes and fixes

1. **Reviewer dashboards and reports ignored supervisor assignment** (D-01). `fieldTrainingReport.service.js` scoped only by university. Added `withSupervisorScope()` and passed `application_ids` through `buildApplicationWhere`, `listUniversityEligibleOpportunities` and `getUniversityOpportunityDetail`. The old post-filter in `listUniversityApplications` that emptied the students list (0 rows) was removed.
2. **Task submission rate denominator** (D-05). `analyzeTasks` used `all tasks × all approved students`, so students were "expected" to submit tasks of opportunities they are not in, and the dashboard counted submissions from non-approved applications. Now: expected = Σ over approved students of the task count of *their own* opportunity; numerator capped at expected so the rate never exceeds 100%; `null` (not 0) when nothing is expected.
3. **Evaluation "not generated" rows scoped by opportunity owner** (D-04). Multi-university opportunities (`university_id` null) were excluded (Reviewer B saw 0 rows) and a university-owned opportunity could list other universities' students. Now scoped by the student's `primary_university_id`, matching the report repository.

No database records were modified to compensate for any of these defects; all fixes are in application logic.
