# Public API

## AUTHORIZATION_CLAIM

Kind: `value`
Module: `src/access-token.ts`
Source: `src/access-token.ts:15:14`

## createSupabaseDbAdapter

Kind: `function`
Module: `src/adapter.ts`
Source: `src/adapter.ts:56:1`

Creates the Supabase-backed `DbAdapter` that executes canonical database operations over the
Supabase REST API.

The adapter implements the provider-neutral `DbAdapter` contract from `@ankhorage/contracts/db`:
`select`, `findById`, `insert`, `update` and `delete`. It receives only canonical inputs such as
`DbSelectInput`, `DbInsertInput`, `DbUpdateInput` and `DbDeleteInput`, and returns a `DbResult`
whose failures are mapped into the shared database error codes instead of raw provider errors.

Component events, form DTOs and Studio action mappings are not handled here. Runtime resolves
them into canonical `DbAdapter` calls before this adapter is reached, so `form.submit` becomes a
runtime command and then `DbAdapter.insert()`. The adapter exports no form or action handlers.

Configure it with the project `url` and `anonKey`. An optional `accessToken` carries the
caller's verified identity so row level security applies, `schema` selects a non-default
Postgres schema, and `fetch` replaces the global implementation. Update and delete require at
least one valid filter and fail with a validation error otherwise. Realtime is optional and
capability-based: pass `realtime: true` together with a `realtimeClient` to expose the
`realtime` API, otherwise `capabilities.realtime` is `false` and no subscriptions exist.

### Signatures

- `(options: SupabaseDbAdapterOptions) => SupabaseDbAdapter`
  - options: `SupabaseDbAdapterOptions`
  - returns: `SupabaseDbAdapter`

## createSupabaseDbAdminAdapter

Kind: `function`
Module: `src/admin.ts`
Source: `src/admin.ts:47:1`

Creates the Supabase-backed `DbAdminAdapter` that generates, and optionally executes, SQL for
collection administration.

The admin adapter implements the portable `DbAdminAdapter` contract: `createCollection`,
`deleteCollection` and the SQL generators `generateCreateCollectionSql` and
`generateDeleteCollectionSql`. Identifiers are validated and quoted before SQL is produced, and
invalid input returns a failed `DbAdminResult` instead of SQL.

By default the adapter only generates SQL, so `capabilities.directExecution` is `false` and the
result carries the statement for the schema owner to review and apply. Direct execution is
explicit: set `execute: true` and supply an `executeSql` function owned by the host, which reports
the outcome as a `DbAdminSqlExecutionResult`, and a `serviceRoleKey`. Without them the failed
result reports `execution_not_configured` or `missing_service_role_key`.

When the host also supplies a read-only `querySql` function that returns catalog rows as a
`DbAdminSqlQueryResult`, `createCollection` introspects the live schema and reports a verified
`provisioning` status: `created` after the new collection was re-read and matches, `compatible`
for an existing collection that satisfies the definition, `incompatible` with its conflicts when
it does not, and `failed` for any other problem, including a rejected host callback. Without
`querySql` the statement is executed unverified and the result carries no `provisioning`.
Existing collections are never altered or dropped. The adapter does not provision projects,
credentials or migrations. Keep the `serviceRoleKey` on trusted server-side composition only.

### Signatures

- `(options: SupabaseDbAdminAdapterOptions) => DbAdminAdapter`
  - options: `SupabaseDbAdminAdapterOptions`
  - returns: `DbAdminAdapter`

## createSupabaseOperationAccessTokenIssuer

Kind: `function`
Module: `src/access-token.ts`
Source: `src/access-token.ts:75:1`

Creates an issuer that turns an explicit allow decision into a short-lived Supabase access token
bound to one action and one resource.

Composition supplies a dedicated, least-privilege technical `enforcementRole` and a host-owned
`signer`; neither the role, the algorithm nor extra claims can be chosen per call, and this
package never holds a signing secret. The enforcement role is a database identity used by
PostgREST role switching, not an application role. It must be provisioned by the schema owner
with no inherited application-user, admin or service-role privileges and without `BYPASSRLS`.

Emitting the claim does not enforce anything by itself. The provider policy must fail closed:
grant the enforcement role nothing except what policies allow, and have those policies require
the `ankh_authz` claim to match the exact action and the complete resource of the row. The
trusted host must supply a complete, tenant-qualified resource, or the tenant resource for list
and create operations; an id that is unique only within one tenant is not sufficient.

Principal, action and resource identities are bound verbatim. Values that are empty or carry
surrounding whitespace or control characters are rejected rather than normalized.

Anything other than an explicit `allow` issues no credential. The signer is the only holder of
signing authority, and its output is rejected unless it signs exactly the requested claims with
a real signature algorithm.

Use the issuer at the trusted host boundary to give one operation a short-lived credential. It
issues a token only for an explicit `allow` authorization decision and binds the exact action and
resource into the `ankh_authz` claim, which row level security policies must require. The
technical `enforcementRole` and the `signer` are fixed at composition time, the token lifetime
is short by default, and this package never holds a signing secret. Pass the returned
`accessToken` to `createSupabaseDbAdapter` to execute the operation under that credential.

Security tests: `access-token.test.ts#issues no credential and never calls the signer for a deny decision`

### Signatures

- `(options: SupabaseOperationAccessTokenIssuerOptions) => SupabaseOperationAccessTokenIssuer`
  - options: `SupabaseOperationAccessTokenIssuerOptions`
  - returns: `SupabaseOperationAccessTokenIssuer`

## DbAdminAdapter

Kind: `type`
Module: `node_modules/@ankhorage/contracts/dist/db.d.ts`
Source: `node_modules/@ankhorage/contracts/dist/db.d.ts:176:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| capabilities | property | `DbAdminAdapterCapabilities` | yes |  |
| createCollection | method | `(input: DbCollectionDefinition) => Promise<DbAdminResult>` | yes |  |
| deleteCollection | method | `(input: DbCollectionReference) => Promise<DbAdminResult>` | yes |  |
| generateCreateCollectionSql | method | `(input: DbCollectionDefinition) => DbAdminResult` | yes |  |
| generateDeleteCollectionSql | method | `(input: DbCollectionReference) => DbAdminResult` | yes |  |

## DbAdminResult

Kind: `unknown`
Module: `node_modules/@ankhorage/contracts/dist/db.d.ts`
Source: `node_modules/@ankhorage/contracts/dist/db.d.ts:158:1`

## DbAdminSqlExecutionResult

Kind: `unknown`
Module: `src/types.ts`
Source: `src/types.ts:71:1`

## DbAdminSqlQueryResult

Kind: `unknown`
Module: `src/types.ts`
Source: `src/types.ts:88:1`

Outcome of a read-only schema introspection query run by the host.

The host executes the statement with privileges that can read the Postgres catalogs and returns
each row as an object keyed by column name.

## DbChangeEvent

Kind: `type`
Module: `node_modules/@ankhorage/contracts/dist/db.d.ts`
Source: `node_modules/@ankhorage/contracts/dist/db.d.ts:74:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| committedAt | property | `string \| undefined` | no |  |
| kind | property | `DbChangeKind` | yes |  |
| previousRecord | property | `TRecord \| undefined` | no |  |
| record | property | `TRecord \| null` | yes |  |
| schema | property | `string \| undefined` | no |  |
| table | property | `string` | yes |  |

## DbChangeKind

Kind: `unknown`
Module: `node_modules/@ankhorage/contracts/dist/db.d.ts`
Source: `node_modules/@ankhorage/contracts/dist/db.d.ts:73:1`

## DbChangeListener

Kind: `unknown`
Module: `node_modules/@ankhorage/contracts/dist/db.d.ts`
Source: `node_modules/@ankhorage/contracts/dist/db.d.ts:82:1`

## DbCollectionConflict

Kind: `type`
Module: `node_modules/@ankhorage/contracts/dist/db.d.ts`
Source: `node_modules/@ankhorage/contracts/dist/db.d.ts:125:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| field | property | `string \| undefined` | no |  |
| message | property | `string` | yes |  |

## DbCollectionDefinition

Kind: `type`
Module: `node_modules/@ankhorage/contracts/dist/db.d.ts`
Source: `node_modules/@ankhorage/contracts/dist/db.d.ts:114:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| fields | property | `readonly DbFieldDefinition[]` | yes |  |
| name | property | `string` | yes |  |
| primaryKey | property | `string \| undefined` | no |  |
| schema | property | `string \| undefined` | no |  |

## DbCollectionProvisioning

Kind: `unknown`
Module: `node_modules/@ankhorage/contracts/dist/db.d.ts`
Source: `node_modules/@ankhorage/contracts/dist/db.d.ts:142:1`

## DbCollectionReference

Kind: `type`
Module: `node_modules/@ankhorage/contracts/dist/db.d.ts`
Source: `node_modules/@ankhorage/contracts/dist/db.d.ts:120:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| name | property | `string` | yes |  |
| schema | property | `string \| undefined` | no |  |

## DbCollectionSubscriptionInput

Kind: `unknown`
Module: `node_modules/@ankhorage/contracts/dist/db.d.ts`
Source: `node_modules/@ankhorage/contracts/dist/db.d.ts:86:1`

## DbFieldDefinition

Kind: `type`
Module: `node_modules/@ankhorage/contracts/dist/db.d.ts`
Source: `node_modules/@ankhorage/contracts/dist/db.d.ts:106:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| defaultValue | property | `string \| number \| boolean \| null \| undefined` | no |  |
| generatedOnInsert | property | `DbFieldGeneration \| undefined` | no |  |
| name | property | `string` | yes |  |
| required | property | `boolean \| undefined` | no |  |
| type | property | `DbFieldType` | yes |  |
| unique | property | `boolean \| undefined` | no |  |

## DbFieldType

Kind: `unknown`
Module: `node_modules/@ankhorage/contracts/dist/db.d.ts`
Source: `node_modules/@ankhorage/contracts/dist/db.d.ts:97:1`

## DbRealtimeAdapter

Kind: `type`
Module: `node_modules/@ankhorage/contracts/dist/db.d.ts`
Source: `node_modules/@ankhorage/contracts/dist/db.d.ts:91:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| realtime | property | `{ subscribeToCollection<TRecord extends object = DbRecord>(input: DbCollectionSubscriptionInput, listener: DbChangeListener<TRecord>): DbSubscription; subscribeToRecord<TRecord extends object = DbRecord>(input: DbRecordSubscriptionInput, listener: DbChangeListener<TRecord>): DbSubscription; }` | yes |  |

## DbRecordSubscriptionInput

Kind: `type`
Module: `node_modules/@ankhorage/contracts/dist/db.d.ts`
Source: `node_modules/@ankhorage/contracts/dist/db.d.ts:87:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| id | property | `string \| number` | yes |  |
| idField | property | `string \| undefined` | no |  |
| schema | property | `string \| undefined` | no |  |
| table | property | `string` | yes |  |

## DbSubscription

Kind: `type`
Module: `node_modules/@ankhorage/contracts/dist/db.d.ts`
Source: `node_modules/@ankhorage/contracts/dist/db.d.ts:83:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| unsubscribe | method | `() => Promise<void> \| void` | yes |  |

## normalizeRealtimeEvent

Kind: `function`
Module: `src/realtime.ts`
Source: `src/realtime.ts:51:1`

Converts a Supabase `postgres_changes` payload into a canonical `DbChangeEvent`.

Realtime subscriptions are optional and exposed only when the adapter is created with
`realtime: true` and a `realtimeClient`. Listeners registered through
`subscribeToCollection` and `subscribeToRecord` receive provider-neutral `DbChangeEvent` values
produced by this function: `kind` is `insert`, `update` or `delete`, deletes carry a `null`
record, and `previousRecord` is present only when the provider sent the old row.

`normalizeRealtimeEvent` is also exported for hosts that own their Supabase channel. It returns
`null` for event types other than insert, update and delete, and falls back to the supplied
table and schema when the payload omits them.

### Signatures

- `(payload: SupabaseRealtimePayload, fallbackTable: string, fallbackSchema: string) => DbChangeEvent<TRecord> | null`
  - fallbackSchema: `string`
  - fallbackTable: `string`
  - payload: `SupabaseRealtimePayload`
  - returns: `DbChangeEvent<TRecord> | null`

## SupabaseDbAdapter

Kind: `unknown`
Module: `src/types.ts`
Source: `src/types.ts:100:1`

## SupabaseDbAdapterOptions

Kind: `type`
Module: `src/types.ts`
Source: `src/types.ts:52:1`

Options for the Supabase database adapter.

`accessToken` is the caller-scoped access token, already verified by the host. When present it is
sent as the bearer token so Postgres row level security evaluates the caller's identity instead
of the anonymous role. The anon key remains the `apikey`.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| accessToken | property | `string \| undefined` | no |  |
| anonKey | property | `string` | yes |  |
| fetch | property | `typeof fetch \| undefined` | no |  |
| realtime | property | `boolean \| undefined` | no |  |
| realtimeClient | property | `SupabaseRealtimeClient \| undefined` | no |  |
| schema | property | `string \| undefined` | no |  |
| url | property | `string` | yes |  |

## SupabaseDbAdminAdapter

Kind: `unknown`
Module: `src/types.ts`
Source: `src/types.ts:101:1`

## SupabaseDbAdminAdapterOptions

Kind: `type`
Module: `src/types.ts`
Source: `src/types.ts:62:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| execute | property | `boolean \| undefined` | no |  |
| executeSql | property | `((sql: string) => Promise<DbAdminSqlExecutionResult>) \| undefined` | no |  |
| querySql | property | `((sql: string) => Promise<DbAdminSqlQueryResult>) \| undefined` | no |  |
| schema | property | `string \| undefined` | no |  |
| serviceRoleKey | property | `string \| undefined` | no |  |
| url | property | `string` | yes |  |

## SupabaseOperationAccessToken

Kind: `type`
Module: `src/types.ts`
Source: `src/types.ts:161:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| accessToken | property | `string` | yes |  |
| expiresAt | property | `number` | yes |  |

## SupabaseOperationAccessTokenInput

Kind: `type`
Module: `src/types.ts`
Source: `src/types.ts:155:1`

Per-call input: the trusted host's authorization request and explicit decision.

The resource must be complete and tenant-qualified: its `kind` and `id` are bound verbatim into
the token, so an id that is only unique within one tenant is not sufficient.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| decision | property | `AuthorizationDecision` | yes |  |
| request | property | `AuthorizationDecisionRequest` | yes |  |

## SupabaseOperationAccessTokenIssuer

Kind: `unknown`
Module: `src/types.ts`
Source: `src/types.ts:167:1`

## SupabaseOperationAccessTokenIssuerOptions

Kind: `type`
Module: `src/types.ts`
Source: `src/types.ts:142:1`

Composition-time options for the operation access token issuer.

`enforcementRole` names the dedicated least-privilege database role that the provider policy
grants to operation-scoped credentials. `signer` is the host-owned signer. Neither can be chosen
per call.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| enforcementRole | property | `string` | yes |  |
| now | property | `(() => number) \| undefined` | no |  |
| signer | property | `SupabaseOperationTokenSigner` | yes |  |
| ttlSeconds | property | `number \| undefined` | no |  |

## SupabaseOperationTokenClaims

Kind: `type`
Module: `src/types.ts`
Source: `src/types.ts:110:1`

Claims the issuer asks a host-owned signer to sign for one allowed operation.

`role` is the dedicated technical enforcement role configured at composition time. It is a
database identity for PostgREST role switching, not an application or business role. The
`ankh_authz` claim carries the exact authorized action and resource.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| ankh_authz | property | `{ readonly action: string; readonly effect: "allow"; readonly resource: { readonly id: string; readonly kind: string; }; }` | yes |  |
| exp | property | `number` | yes |  |
| iat | property | `number` | yes |  |
| jti | property | `string` | yes |  |
| role | property | `string` | yes |  |
| sub | property | `string` | yes |  |

## SupabaseOperationTokenSigner

Kind: `unknown`
Module: `src/types.ts`
Source: `src/types.ts:131:1`

Host-owned signer that turns issuer-built claims into a compact signed JWT.

The signer lives at the trusted credential-issuance boundary and holds the signing authority,
for example a Supabase signing key or a KMS-backed asymmetric key. It receives only the claims
built by the issuer and must sign them unchanged; the issuer rejects a token whose payload
differs from the requested claims.

## SupabaseRealtimeClient

Kind: `type`
Module: `src/types.ts`
Source: `src/types.ts:30:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| channel | method | `(topic: string) => SupabaseRealtimeChannel` | yes |  |
| removeChannel | method | `(channel: SupabaseRealtimeChannel) => Promise<"error" \| "ok" \| "timed out">` | yes |  |

## SupabaseRealtimePayload

Kind: `type`
Module: `src/types.ts`
Source: `src/types.ts:35:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| commit_timestamp | property | `string \| undefined` | no |  |
| errors | property | `string[] \| null \| undefined` | no |  |
| eventType | property | `string \| undefined` | no |  |
| new | property | `unknown` | no |  |
| old | property | `unknown` | no |  |
| schema | property | `string \| undefined` | no |  |
| table | property | `string \| undefined` | no |  |
