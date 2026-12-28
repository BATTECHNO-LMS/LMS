# Browser E2E results

Environment: Vite `http://localhost:5173`, API `http://localhost:4000`, local DB `lms_v1_spec_tasks`.

Synthetic password is the local fixture password. Accounts used: `spec.admin`, `spec.cyber`, `spec.ai`, `spec.cs`, `spec.it`, `spec.reviewer` at `@local.test`.

## Journey

1. Admin logged in through `/universities/login` because `/login/admin` still omits `portalType`.
2. Existing enrolled opportunity `Integrated Full-Stack Specialized Training` received:
   - Common CV Task — all specializations, mandatory
   - Cybersecurity Lab Task — cyber mandatory, AI optional
   - AI Model Task — AI mandatory
   - Optional Workshop — all specializations, optional
3. Server preview returned enrolled/mandatory/optional/unmapped counts.
4. Students logged in on `/login/student` and opened `?tab=tasks`.
5. Submissions were graded by admin.
6. Admin and reviewer reports were opened.

A separate draft opportunity `E2E Spec Assignment Journey` was created, but publish failed because the application deadline was after the start date. The enrolled opportunity carried the task journey.

## Personalized lists

| Student | Visible tasks | Progress |
|---|---|---|
| Cybersecurity | CV mandatory, cyber mandatory, optional workshop | 2 of 2 after grading |
| AI | CV mandatory, cyber optional, AI mandatory, optional workshop | 2 of 2 |
| Computer Science | CV mandatory, optional workshop | 1 of 1 |
| IT | CV mandatory, optional workshop | CV submitted |

CS browser submit of the AI task was denied by API.

## Portals

- Admin CS report progress: `1 من 1`. Tasks tab showed Common CV and Optional Workshop only.
- Reviewer CS report progress: `1 من 1`. Tasks tab showed the same two titles.
- Official task score on academic APIs: 40 for cyber, AI, and CS.

## Language and mobile

- Arabic student tasks rendered RTL with mandatory/optional/completed sections.
- English student tasks rendered LTR: Optional Tasks / Completed Tasks, Submitted / Evaluated / On time, and `2 of 2` progress after the progress-badge localization.
- Mobile viewport 390×844 kept the English task workflow usable, including submit controls.

## Capture limitation

The in-IDE screenshot tool cropped the browser panel. Functional verification used accessibility snapshots, page text evaluation, APIs, and persisted SQL. Copied screenshots are in `screenshots/` and show the cropped capture, not the full visual layout.
