---
'@ankhorage/db-supabase': minor
---

Add `createSupabaseOperationAccessTokenIssuer`, which turns a trusted host's authorization request and explicit allow decision into a short-lived Supabase access token bound to one exact action and tenant-qualified resource. The token carries a dedicated, composition-configured technical enforcement role and is signed by a host-owned signer, so this package never holds a signing secret and row level security stays the enforcement point.
