# 03 — Evaluation Worker Optimization

## Before

The worker polled `field_training_evaluation_jobs` every four seconds regardless of whether evaluation was configured. A measured sample showed 3 queries in 12.5 seconds, about 900 queries per hour while idle.

## After

| Aspect | Behavior |
|---|---|
| Disabled evaluation | The worker does not start and issues no queries. |
| Missing table or column | The worker stops on `P2021` or `P2022`. |
| Idle polling | Starts at 30 seconds and doubles to a 15-minute maximum. |
| Active polling | 1 second after processing work. |
| Notification | Enqueuing a job wakes the in-process worker immediately. |
| Poll cost | One query finds pending and expired jobs. |
| Claiming | Conditional update from `pending` to `processing`. |
| Concurrency | Two jobs at a time. |
| Leases | Five-minute lease. Expired jobs return to the queue or fail at the retry limit. Only the lease holder can finalize. |
| Retries | Exponential backoff from 30 seconds to 10 minutes. |
| Idempotency | Unique job key and upserted proposals. |
| Shutdown | Scheduling stops and in-flight work gets up to 10 seconds. |

`FT_AI_EVAL_DISABLE_WORKER=true` disables the worker. LIVE evaluations run inline when the worker is off.

## Measurement

| State | Idle queries |
|---|---|
| Previous worker | 900 per hour |
| New worker, first idle hour | 8 |
| New worker, steady idle | 4 per hour |
| Evaluation disabled | 0 |

The new figures were measured by simulating the backoff schedule. No additional infrastructure was introduced.

## Tests

`backend/tests/fieldTraining.evaluationWorker.integration.test.js` passed 8 of 8, covering disabled operation, idle backoff and wake-up, concurrent workers, interrupted jobs, retry backoff, server-side evidence extraction, rejected provider overrides, and explicit maximum scores.
