import type {
  DbAdminAdapter,
  DbAdminResult,
  DbCollectionDefinition,
  DbCollectionReference,
  DbFieldDefinition,
} from '@ankhorage/contracts/db';

import { provisionCollection } from './collection-provisioning.js';
import type { SupabaseDbAdminAdapterOptions } from './types.js';
import { quoteIdentifier, validateKey, validateUrl } from './validation.js';

interface NormalizedAdminConfig {
  readonly execute: boolean;
  readonly schema: string;
  readonly url: string;
  readonly executeSql?: SupabaseDbAdminAdapterOptions['executeSql'];
  readonly querySql?: SupabaseDbAdminAdapterOptions['querySql'];
  readonly serviceRoleKey?: string;
}

/***
 * Creates the Supabase-backed `DbAdminAdapter` that generates, and optionally executes, SQL for
 * collection administration.
 *
 * @readme
 * The admin adapter implements the portable `DbAdminAdapter` contract: `createCollection`,
 * `deleteCollection` and the SQL generators `generateCreateCollectionSql` and
 * `generateDeleteCollectionSql`. Identifiers are validated and quoted before SQL is produced, and
 * invalid input returns a failed `DbAdminResult` instead of SQL.
 *
 * By default the adapter only generates SQL, so `capabilities.directExecution` is `false` and the
 * result carries the statement for the schema owner to review and apply. Direct execution is
 * explicit: set `execute: true` and supply an `executeSql` function owned by the host, which reports
 * the outcome as a `DbAdminSqlExecutionResult`, and a `serviceRoleKey`. Without them the failed
 * result reports `execution_not_configured` or `missing_service_role_key`.
 *
 * When the host also supplies a read-only `querySql` function that returns catalog rows as a
 * `DbAdminSqlQueryResult`, `createCollection` introspects the live schema and reports a verified
 * `provisioning` status: `created` after the new collection was re-read and matches, `compatible`
 * for an existing collection that satisfies the definition, `incompatible` with its conflicts when
 * it does not, and `failed` for any other problem, including a rejected host callback. Without
 * `querySql` the statement is executed unverified and the result carries no `provisioning`.
 * Existing collections are never altered or dropped. The adapter does not provision projects,
 * credentials or migrations. Keep the `serviceRoleKey` on trusted server-side composition only.
 */
export function createSupabaseDbAdminAdapter(
  options: SupabaseDbAdminAdapterOptions,
): DbAdminAdapter {
  const config = normalizeAdminConfig(options);

  return {
    capabilities: {
      schemaGeneration: true,
      directExecution: config.execute && config.executeSql !== undefined,
    },

    async createCollection(input: DbCollectionDefinition): Promise<DbAdminResult> {
      const generated = generateCreateCollectionSql(input, config.schema);

      if (!generated.ok || !config.execute) {
        return generated;
      }

      return provisionWithConfig(config, input, generated.sql ?? '');
    },

    async deleteCollection(input: DbCollectionReference): Promise<DbAdminResult> {
      const generated = generateDeleteCollectionSql(input, config.schema);

      if (!generated.ok || !config.execute) {
        return generated;
      }

      return executeSql(config, generated.sql ?? '');
    },

    generateCreateCollectionSql(input: DbCollectionDefinition): DbAdminResult {
      return generateCreateCollectionSql(input, config.schema);
    },

    generateDeleteCollectionSql(input: DbCollectionReference): DbAdminResult {
      return generateDeleteCollectionSql(input, config.schema);
    },
  };
}

function normalizeAdminConfig(options: SupabaseDbAdminAdapterOptions): NormalizedAdminConfig {
  const normalized: NormalizedAdminConfig = {
    url: validateUrl(options.url),
    schema: options.schema ?? 'public',
    execute: options.execute ?? false,
    executeSql: options.executeSql,
    querySql: options.querySql,
  };

  if (options.serviceRoleKey === undefined) {
    return normalized;
  }

  return {
    ...normalized,
    serviceRoleKey: validateKey(options.serviceRoleKey, 'Supabase service role key'),
  };
}

function generateCreateCollectionSql(
  input: DbCollectionDefinition,
  defaultSchema: string,
): DbAdminResult {
  try {
    const schema = quoteIdentifier(input.schema ?? defaultSchema);
    const table = quoteIdentifier(input.name);
    const primaryKey = input.primaryKey ?? 'id';
    const fields = input.fields.map((field) => formatField(field, field.name === primaryKey));
    const primaryKeyFieldExists = input.fields.some((field) => field.name === primaryKey);
    const columns = primaryKeyFieldExists
      ? fields
      : [`${quoteIdentifier(primaryKey)} uuid primary key default gen_random_uuid()`, ...fields];

    if (columns.length === 0) {
      return createAdminError('validation_error', 'A collection requires at least one field.');
    }

    return {
      ok: true,
      sql: `create schema if not exists ${schema};\ncreate table if not exists ${schema}.${table} (\n  ${columns.join(',\n  ')}\n);`,
      executed: false,
    };
  } catch (error) {
    return createAdminError('validation_error', 'Invalid collection definition.', error);
  }
}

function generateDeleteCollectionSql(
  input: DbCollectionReference,
  defaultSchema: string,
): DbAdminResult {
  try {
    const schema = quoteIdentifier(input.schema ?? defaultSchema);
    const table = quoteIdentifier(input.name);

    return {
      ok: true,
      sql: `drop table if exists ${schema}.${table};`,
      executed: false,
    };
  } catch (error) {
    return createAdminError('validation_error', 'Invalid collection name.', error);
  }
}

/***
 * Verifies and provisions a collection once the host callbacks and credential are present.
 *
 * Without a `querySql` introspection callback the statement is executed unverified and the result
 * carries no `provisioning` status.
 */
async function provisionWithConfig(
  config: NormalizedAdminConfig,
  input: DbCollectionDefinition,
  sql: string,
): Promise<DbAdminResult> {
  if (config.executeSql === undefined) {
    return createAdminError(
      'execution_not_configured',
      'Schema execution requires an executeSql callback.',
    );
  }

  if (config.serviceRoleKey === undefined) {
    return createAdminError(
      'missing_service_role_key',
      'Schema execution requires a service role key in privileged environments only.',
    );
  }

  if (config.querySql === undefined) {
    return executeUnverified(config.executeSql, sql);
  }

  return provisionCollection(
    { executeSql: config.executeSql, querySql: config.querySql },
    input,
    config.schema,
    sql,
  );
}

/***
 * Executes generated SQL without verification, mapping a rejected host callback to a failure.
 */
async function executeUnverified(
  execute: NonNullable<NormalizedAdminConfig['executeSql']>,
  sql: string,
): Promise<DbAdminResult> {
  try {
    const result = await execute(sql);

    return result.ok ? { ok: true, sql, executed: true } : { ok: false, error: result.error };
  } catch (error) {
    return createAdminError('execution_failed', 'The executeSql callback was rejected.', error);
  }
}

async function executeSql(config: NormalizedAdminConfig, sql: string): Promise<DbAdminResult> {
  if (config.executeSql === undefined) {
    return createAdminError(
      'execution_not_configured',
      'Schema execution requires an executeSql callback.',
    );
  }

  if (config.serviceRoleKey === undefined) {
    return createAdminError(
      'missing_service_role_key',
      'Schema execution requires a service role key in privileged environments only.',
    );
  }

  const result = await config.executeSql(sql);

  if (!result.ok) {
    return {
      ok: false,
      error: result.error,
    };
  }

  return {
    ok: true,
    sql,
    executed: true,
  };
}

function formatField(field: DbFieldDefinition, isPrimaryKey: boolean): string {
  const name = quoteIdentifier(field.name);
  const type = mapFieldType(field.type);
  const required = field.required === true ? ' not null' : '';
  // A primary key is already unique, so a declared key field gets `primary key` instead.
  const key = isPrimaryKey ? ' primary key' : field.unique === true ? ' unique' : '';
  const defaultValue = formatDefaultValue(field.defaultValue);

  return `${name} ${type}${required}${key}${defaultValue}`;
}

function mapFieldType(type: DbFieldDefinition['type']): string {
  switch (type) {
    case 'text':
      return 'text';
    case 'number':
      return 'double precision';
    case 'boolean':
      return 'boolean';
    case 'datetime':
      return 'timestamptz';
    case 'json':
      return 'jsonb';
    case 'uuid':
      return 'uuid';
  }
}

function formatDefaultValue(value: DbFieldDefinition['defaultValue']): string {
  if (value === undefined) {
    return '';
  }

  if (value === null) {
    return ' default null';
  }

  if (typeof value === 'string') {
    return ` default '${value.replaceAll("'", "''")}'`;
  }

  return ` default ${String(value)}`;
}

function createAdminError(code: string, message: string, cause?: unknown): DbAdminResult {
  return {
    ok: false,
    error: cause === undefined ? { code, message } : { code, message, cause },
  };
}
