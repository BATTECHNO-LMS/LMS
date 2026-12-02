# Query keys and deduplication

- Added `lib/queryKeys.js` for cms, onboarding, notifications, student, analytics, public.
- Existing `fieldTrainingKeys` retained.
- UserId appended to private CMS/notification/onboarding/dashboard keys.
- Landing stats already single-flight per page load.
- In-flight TanStack dedupe relies on shared keys + QueryClient defaults.
