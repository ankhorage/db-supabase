---
'@ankhorage/db-supabase': minor
---

Add an optional caller-scoped `accessToken` adapter option, sent as the bearer token so row level security evaluates the verified caller, and map duplicate-key failures to a stable `conflict` error code.
