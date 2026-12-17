---
'@ankhorage/db-supabase': major
---

`createCollection` now reports a verified `DbAdminResult.provisioning` outcome (`created`, `compatible`, `incompatible`, `failed`) from Contracts 29.9.0. Direct execution requires a new host-owned `querySql` callback for read-only schema introspection; without it `createCollection` fails with `introspection_not_configured` and `capabilities.directExecution` is `false`. Existing collections are compared and never altered.
