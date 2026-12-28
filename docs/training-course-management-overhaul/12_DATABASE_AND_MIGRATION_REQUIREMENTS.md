# 12 — Database and Migration Requirements

This candidate is schema-neutral. No Prisma migration was added. Existing `training_*` models and `audit_logs` are reused.

Local verification used disposable PostgreSQL `eprojecto_irl_local` on loopback. Production Neon was not used as a development or test database.

Production start still runs `prisma migrate deploy`. Because this feature adds no migration, a production deploy of this revision would not introduce new DDL. Historical Neon drift and failed migration records remain separately gated and were not repaired here.
