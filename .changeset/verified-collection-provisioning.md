---
'@ankhorage/db-supabase': minor
---

`createCollection` reports a verified `DbAdminResult.provisioning` outcome (`created`, `compatible`, `incompatible`, `failed`) from Contracts 29.9.0 when the host supplies a read-only `querySql` introspection callback. Without `querySql`, `executeSql` keeps executing the generated SQL as an unverified path without `provisioning`, and `capabilities.directExecution` and `deleteCollection` are unchanged. Existing collections are compared and never altered.
