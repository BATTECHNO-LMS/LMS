# Scoring and completion integration

Official Field Training scoring remains the existing policy engine.

- Newly created opportunities stamp `FIXED_COMPONENTS_V1` (20 / 20 / 40 / 20).
- The local synthetic opportunity `fb3849d0-69a8-4d27-9cf6-739552ffec7b` was stamped locally with the same family and the existing local passing threshold of 60. Production Neon was not touched.
- Task points use only the student's applicable mandatory tasks.
- Optional submissions do not enter the official task denominator.
- Accepted grades without a stored max score continue to use the existing approved-without-numeric-grade rule.

## Local E2E official results

After grading, university and reviewer academic reports returned:

| Student | Mandatory progress | Official task points | Policy |
|---|---|---|---|
| Cybersecurity | 2 of 2 | 40 | FIXED_COMPONENTS_V1 |
| AI | 2 of 2 | 40 | FIXED_COMPONENTS_V1 |
| Computer Science | 1 of 1 | 40 | FIXED_COMPONENTS_V1 |

Different mandatory sets therefore receive the same official task maximum.

## Completion

Mandatory personalized tasks must satisfy existing submission/evaluation rules. Optional tasks do not block completion. A final task blocks a student only when it is mandatory for that student.

Local official eligibility remained `NOT_ELIGIBLE` because attendance and POST assessment were not completed. That is the existing attendance/POST gate, not a specialization-task defect.

`application.completion_eligibility_status` can still show the older stored `eligible` value on some surfaces. Official result remains the canonical qualification source.
