import type {
  DbAdapter,
  DbDeleteInput,
  DbFilter,
  DbFindByIdInput,
  DbInsertInput,
  DbRecord,
  DbResult,
  DbSelectInput,
  DbUpdateInput,
} from '@ankhorage/contracts/db';

import { createDbError, mapHttpError, mapNetworkError } from './errors.js';
import { buildMutationUrl, buildSelectUrl } from './query.js';
import { createRealtimeApi } from './realtime.js';
import type { SupabaseDbAdapter, SupabaseDbAdapterOptions } from './types.js';
import { validateFilters, validateKey, validateUrl } from './validation.js';

interface NormalizedConfig {
  readonly accessToken: string;
  readonly anonKey: string;
  readonly fetch: typeof fetch;
  readonly realtime: boolean;
  readonly realtimeClient: SupabaseDbAdapterOptions['realtimeClient'];
  readonly schema: string;
  readonly url: string;
}

type DbFailureResult = Extract<DbResult<unknown>, { readonly ok: false }>;
interface DbFindByIdSuccessResult<TRecord extends object> {
  readonly data: null | TRecord;
  readonly ok: true;
}

/***
 * Creates the Supabase-backed `DbAdapter` that executes canonical database operations over the
 * Supabase REST API.
 *
 * @readme
 * The adapter implements the provider-neutral `DbAdapter` contract from `@ankhorage/contracts/db`:
 * `select`, `findById`, `insert`, `update` and `delete`. It receives only canonical inputs such as
 * `DbSelectInput`, `DbInsertInput`, `DbUpdateInput` and `DbDeleteInput`, and returns a `DbResult`
 * whose failures are mapped into the shared database error codes instead of raw provider errors.
 *
 * Component events, form DTOs and Studio action mappings are not handled here. Runtime resolves
 * them into canonical `DbAdapter` calls before this adapter is reached, so `form.submit` becomes a
 * runtime command and then `DbAdapter.insert()`. The adapter exports no form or action handlers.
 *
 * Configure it with the project `url` and `anonKey`. An optional `accessToken` carries the
 * caller's verified identity so row level security applies, `schema` selects a non-default
 * Postgres schema, and `fetch` replaces the global implementation. Update and delete require at
 * least one valid filter and fail with a validation error otherwise. Realtime is optional and
 * capability-based: pass `realtime: true` together with a `realtimeClient` to expose the
 * `realtime` API, otherwise `capabilities.realtime` is `false` and no subscriptions exist.
 */
export function createSupabaseDbAdapter(options: SupabaseDbAdapterOptions): SupabaseDbAdapter {
  const config = normalizeConfig(options);
  const baseAdapter = createBaseAdapter(config);
  if (!config.realtime || config.realtimeClient === undefined) return baseAdapter;
  return {
    ...baseAdapter,
    realtime: createRealtimeApi({
      client: config.realtimeClient,
      defaultSchema: config.schema,
    }),
  };
}

function createBaseAdapter(config: NormalizedConfig): DbAdapter {
  return {
    capabilities: {
      transactions: false,
      returning: true,
      realtime: config.realtime && config.realtimeClient !== undefined,
    },
    select<TRecord extends object = DbRecord>(input: DbSelectInput) {
      return selectRows<TRecord>(config, input);
    },
    findById<TRecord extends object = DbRecord>(input: DbFindByIdInput) {
      return findRowById<TRecord>(config, input);
    },
    insert<TRecord extends object = DbRecord>(input: DbInsertInput<TRecord>) {
      return insertRows<TRecord>(config, input);
    },
    update<TRecord extends object = DbRecord>(input: DbUpdateInput<TRecord>) {
      return updateRows<TRecord>(config, input);
    },
    delete<TRecord extends object = DbRecord>(input: DbDeleteInput) {
      return deleteRows<TRecord>(config, input);
    },
  };
}

function deleteRows<TRecord extends object>(
  config: NormalizedConfig,
  input: DbDeleteInput,
): Promise<DbResult<TRecord[]>> {
  const validationError = validateRequiredFilters(input.filters, 'Delete');
  if (validationError !== null) return Promise.resolve(validationError);
  const url = buildMutationUrl(config.url, input.table, input.filters);
  return requestRows<TRecord>(config, url, { method: 'DELETE' });
}

async function findRowById<TRecord extends object>(
  config: NormalizedConfig,
  input: DbFindByIdInput,
): Promise<DbResult<null | TRecord>> {
  const result = await requestRows<TRecord>(
    config,
    buildSelectUrl(config.url, {
      table: input.table,
      columns: input.columns,
      filters: [{ field: input.idField ?? 'id', operator: 'eq', value: input.id }],
      page: { limit: 1 },
      schema: input.schema,
    }),
    { method: 'GET' },
  );
  if (!result.ok) return result;
  const success: DbFindByIdSuccessResult<TRecord> = {
    ok: true,
    data: result.data[0] ?? null,
  };
  return success;
}

function insertRows<TRecord extends object>(
  config: NormalizedConfig,
  input: DbInsertInput<TRecord>,
): Promise<DbResult<TRecord[]>> {
  const url = buildMutationUrl(config.url, input.table, []);
  return requestRows<TRecord>(config, url, {
    method: 'POST',
    body: JSON.stringify(input.values),
  });
}

function normalizeConfig(options: SupabaseDbAdapterOptions): NormalizedConfig {
  const fetchImplementation = options.fetch ?? globalThis.fetch;
  if (typeof fetchImplementation !== 'function') {
    throw new TypeError('A fetch implementation is required to use Supabase Database.');
  }
  const anonKey = validateKey(options.anonKey, 'Supabase anon key');
  return {
    url: validateUrl(options.url),
    anonKey,
    // Without a caller token the anon key authorizes the request, as before.
    accessToken:
      options.accessToken === undefined
        ? anonKey
        : validateKey(options.accessToken, 'Supabase access token'),
    schema: options.schema ?? 'public',
    fetch: fetchImplementation,
    realtime: options.realtime ?? false,
    realtimeClient: options.realtimeClient,
  };
}

async function requestRows<TRecord extends object>(
  config: NormalizedConfig,
  url: URL,
  init: RequestInit,
): Promise<DbResult<TRecord[]>> {
  try {
    const response = await config.fetch(url, {
      ...init,
      headers: createHeaders(config, init.headers),
    });
    const body = await readJsonBody(response);
    if (!response.ok) return { ok: false, error: mapHttpError(response.status, body) };
    const records = normalizeRecords<TRecord>(body);
    if (records === null) {
      return {
        ok: false,
        error: createDbError(
          'provider_error',
          'Supabase Database returned an invalid records response.',
          body,
        ),
      };
    }
    return { ok: true, data: records };
  } catch (error) {
    if (error instanceof TypeError) {
      return { ok: false, error: createDbError('validation_error', error.message, error) };
    }
    return { ok: false, error: mapNetworkError(error) };
  }
}

function selectRows<TRecord extends object>(
  config: NormalizedConfig,
  input: DbSelectInput,
): Promise<DbResult<TRecord[]>> {
  return requestRows<TRecord>(config, buildSelectUrl(config.url, input), { method: 'GET' });
}

function updateRows<TRecord extends object>(
  config: NormalizedConfig,
  input: DbUpdateInput<TRecord>,
): Promise<DbResult<TRecord[]>> {
  const validationError = validateRequiredFilters(input.filters, 'Update');
  if (validationError !== null) return Promise.resolve(validationError);
  const url = buildMutationUrl(config.url, input.table, input.filters);
  return requestRows<TRecord>(config, url, {
    method: 'PATCH',
    body: JSON.stringify(input.values),
  });
}

function validateRequiredFilters(
  filters: readonly DbFilter[],
  label: string,
): DbFailureResult | null {
  try {
    validateFilters(filters, label);
    return null;
  } catch (error) {
    return {
      ok: false,
      error: createDbError(
        'validation_error',
        error instanceof Error ? error.message : `${label} filters are invalid.`,
        error,
      ),
    };
  }
}

function createHeaders(
  config: NormalizedConfig,
  existingHeaders: HeadersInit | undefined,
): Headers {
  const headers = new Headers(existingHeaders);
  headers.set('apikey', config.anonKey);
  headers.set('Authorization', `Bearer ${config.accessToken}`);
  headers.set('Accept', 'application/json');
  headers.set('Content-Type', 'application/json');
  headers.set('Prefer', 'return=representation');
  if (config.schema !== 'public') {
    headers.set('Accept-Profile', config.schema);
    headers.set('Content-Profile', config.schema);
  }
  return headers;
}

async function readJsonBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text.trim().length === 0) return [];
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function normalizeRecords<TRecord extends object>(value: unknown): null | TRecord[] {
  if (Array.isArray(value)) return value.filter(isRecord<TRecord>);
  if (isRecord<TRecord>(value)) return [value];
  return null;
}

function isRecord<TRecord extends object>(value: unknown): value is TRecord {
  return typeof value === 'object' && value !== null;
}
