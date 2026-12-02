# 07 — Previously skipped test resolution

Phase 8A skips (mock isolation suite still skips — by design):

| Skip | Isolation suite | Phase 8B coverage |
|------|-----------------|-------------------|
| `completed_training_hours` DB probe | Still skipped under synthetic never-connect URL | **PASS** via integration-core |
| Help categories DB fixtures | Still skipped in mock suite | **PASS** help_categories create |
| `/health/ready` when DATABASE_URL set | Environment skip remains | **PASS** HTTP `/health/ready` → 200 on disposable DB |

Isolation-specific skips were **not** removed from the mock-only suite.
