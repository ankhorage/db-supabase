import type {
  AuthorizationDecision,
  AuthorizationDecisionRequest,
} from '@ankhorage/contracts/authorization';
import type {
  DbAdapter,
  DbAdminAdapter,
  DbAdminResult,
  DbRealtimeAdapter,
  DbResult,
} from '@ankhorage/contracts/db';

interface SupabaseRealtimePostgresChangesFilter {
  readonly event: '*' | 'DELETE' | 'INSERT' | 'UPDATE';
  readonly schema: string;
  readonly table: string;
  readonly filter?: string;
}

export interface SupabaseRealtimeChannel {
  on(
    type: 'postgres_changes',
    filter: SupabaseRealtimePostgresChangesFilter,
    callback: (payload: SupabaseRealtimePayload) => void,
  ): SupabaseRealtimeChannel;
  subscribe(callback?: (status: string) => void): SupabaseRealtimeChannel;
  unsubscribe(): Promise<'error' | 'ok' | 'timed out'>;
}

export interface SupabaseRealtimeClient {
  channel(topic: string): SupabaseRealtimeChannel;
  removeChannel(channel: SupabaseRealtimeChannel): Promise<'error' | 'ok' | 'timed out'>;
}

export interface SupabaseRealtimePayload {
  commit_timestamp?: string;
  errors?: null | string[];
  eventType?: string;
  new?: unknown;
  old?: unknown;
  schema?: string;
  table?: string;
}

/***
 * Options for the Supabase database adapter.
 *
 * `accessToken` is the caller-scoped access token, already verified by the host. When present it is
 * sent as the bearer token so Postgres row level security evaluates the caller's identity instead
 * of the anonymous role. The anon key remains the `apikey`.
 */
export interface SupabaseDbAdapterOptions {
  readonly anonKey: string;
  readonly url: string;
  readonly accessToken?: string;
  readonly fetch?: typeof fetch;
  readonly realtime?: boolean;
  readonly realtimeClient?: SupabaseRealtimeClient;
  readonly schema?: string;
}

export interface SupabaseDbAdminAdapterOptions {
  readonly url: string;
  readonly execute?: boolean;
  readonly schema?: string;
  readonly serviceRoleKey?: string;
  readonly executeSql?: (sql: string) => Promise<DbAdminSqlExecutionResult>;
  readonly querySql?: (sql: string) => Promise<DbAdminSqlQueryResult>;
}

export type DbAdminSqlExecutionResult =
  | {
      readonly error: DbAdminResult extends { readonly error: infer TError; readonly ok: false }
        ? TError
        : never;
      readonly ok: false;
    }
  | {
      readonly ok: true;
    };

/***
 * Outcome of a read-only schema introspection query run by the host.
 *
 * The host executes the statement with privileges that can read the Postgres catalogs and returns
 * each row as an object keyed by column name.
 */
export type DbAdminSqlQueryResult =
  | {
      readonly error: DbAdminSqlExecutionResultError;
      readonly ok: false;
    }
  | {
      readonly ok: true;
      readonly rows: readonly Readonly<Record<string, unknown>>[];
    };

type DbAdminSqlExecutionResultError = Extract<DbAdminSqlExecutionResult, { ok: false }>['error'];

export type SupabaseDbAdapter = DbAdapter & Partial<DbRealtimeAdapter>;
export type SupabaseDbAdminAdapter = DbAdminAdapter;

/***
 * Claims the issuer asks a host-owned signer to sign for one allowed operation.
 *
 * `role` is the dedicated technical enforcement role configured at composition time. It is a
 * database identity for PostgREST role switching, not an application or business role. The
 * `ankh_authz` claim carries the exact authorized action and resource.
 */
export interface SupabaseOperationTokenClaims {
  readonly ankh_authz: {
    readonly action: string;
    readonly effect: 'allow';
    readonly resource: { readonly id: string; readonly kind: string };
  };
  readonly exp: number;
  readonly iat: number;
  readonly jti: string;
  readonly role: string;
  readonly sub: string;
}

/***
 * Host-owned signer that turns issuer-built claims into a compact signed JWT.
 *
 * The signer lives at the trusted credential-issuance boundary and holds the signing authority,
 * for example a Supabase signing key or a KMS-backed asymmetric key. It receives only the claims
 * built by the issuer and must sign them unchanged; the issuer rejects a token whose payload
 * differs from the requested claims.
 */
export type SupabaseOperationTokenSigner = (
  claims: SupabaseOperationTokenClaims,
) => Promise<string>;

/***
 * Composition-time options for the operation access token issuer.
 *
 * `enforcementRole` names the dedicated least-privilege database role that the provider policy
 * grants to operation-scoped credentials. `signer` is the host-owned signer. Neither can be chosen
 * per call.
 */
export interface SupabaseOperationAccessTokenIssuerOptions {
  readonly enforcementRole: string;
  readonly signer: SupabaseOperationTokenSigner;
  readonly ttlSeconds?: number;
  readonly now?: () => number;
}

/***
 * Per-call input: the trusted host's authorization request and explicit decision.
 *
 * The resource must be complete and tenant-qualified: its `kind` and `id` are bound verbatim into
 * the token, so an id that is only unique within one tenant is not sufficient.
 */
export interface SupabaseOperationAccessTokenInput {
  readonly decision: AuthorizationDecision;
  readonly request: AuthorizationDecisionRequest;
}

/** A short-lived access token and its expiry in seconds since the Unix epoch. */
export interface SupabaseOperationAccessToken {
  readonly accessToken: string;
  readonly expiresAt: number;
}

/** Issues one operation-scoped access token for an explicit allow decision. */
export type SupabaseOperationAccessTokenIssuer = (
  input: SupabaseOperationAccessTokenInput,
) => Promise<DbResult<SupabaseOperationAccessToken>>;
