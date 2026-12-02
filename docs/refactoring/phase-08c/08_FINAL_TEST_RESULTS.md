# 08 — Final test results (Gate I)

| Suite | Pass | Fail | Skip | Notes |
|-------|------|------|------|-------|
| Frontend unit | 252 | 0 | 0 | `npm run test:unit` |
| Backend isolated unit | 1400 | 0 | 3 | `npm run test:unit` |
| PG integration-core | 11 | 0 | 0 | phase-08b harness |
| Negative controls | 9 | 0 | 0 | |
| FT terminal lifecycle | 31 | 0 | 0 | Gate A |
| Browser UI E2E | 9 | 0 | 0 | Gate B |
| Network dashboard measure | 1 | 0 | 0 | 11/11 requests window |
| CLS remasure | 1 | 0 | 0 | median 0.00495 |
| Flutter unit | 179 | 0 | 0 | |
| Flutter analyze | — | — | — | 174 info only |
| Flutter APK build | 0 | 1 | 0 | Gradle/AGP mismatch |
| Android emulator runtime | 0 | 0 | 1 | BLOCKED — no device online |
| fieldTraining.integration.test (raw) | partial | fail | — | Dirty DB assertions; core harness used instead |

No double-counting across mock-only skips vs real integration evidence.
