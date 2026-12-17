---
'@ankhorage/db-supabase': minor
---

Add `issueSupabaseOperationAccessToken`, which turns a trusted host's authorization request and explicit allow decision into a short-lived Supabase access token scoped to one action and resource, so row level security stays the enforcement point.
