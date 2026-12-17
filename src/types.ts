import type {
  AuthorizationDecision,
  AuthorizationDecisionRequest,
} from '@ankhorage/contracts/authorization';
import type {
  DbAdapter,
  DbAdminAdapter,
  DbAdminResult,
  DbRealtimeAdapter,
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

export type SupabaseDbAdapter = DbAdapter & Partial<DbRealtimeAdapter>;
export type SupabaseDbAdminAdapter = DbAdminAdapter;

/***
 * Input for issuing an operation-scoped access token at a trusted execution boundary.
 *
 * `request` and `decision` are the published authorization request and explicit decision, resolved
 * by the trusted host. `jwtSecret` is the Supabase project JWT secret and must stay server-side.
 */
export interface SupabaseOperationAccessTokenOptions {
  readonly decision: AuthorizationDecision;
  readonly jwtSecret: string;
  readonly request: AuthorizationDecisionRequest;
  readonly now?: () => number;
  readonly ttlSeconds?: number;
}

/** A short-lived access token and its expiry in seconds since the Unix epoch. */
export interface SupabaseOperationAccessToken {
  readonly accessToken: string;
  readonly expiresAt: number;
}
