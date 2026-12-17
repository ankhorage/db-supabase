import type {
  DbAdapterError,
  DbAdminResult,
  DbCollectionConflict,
  DbCollectionDefinition,
  DbFieldDefinition,
} from '@ankhorage/contracts/db';

import type { DbAdminSqlExecutionResult, DbAdminSqlQueryResult } from './types.js';
import { quoteIdentifier } from './validation.js';

interface ProvisioningHost {
  readonly executeSql: (sql: string) => Promise<DbAdminSqlExecutionResult>;
  readonly querySql: (sql: string) => Promise<DbAdminSqlQueryResult>;
}

interface ExistingColumn {
  readonly dataType: string;
  readonly defaultExpression: null | string;
  readonly isPrimary: boolean;
  readonly isUnique: boolean;
  readonly name: string;
  readonly notNull: boolean;
}

type QueryRows = Pick<Extract<DbAdminSqlQueryResult, { ok: true }>, 'rows'>;

type HostOutcome<TSuccess extends object = object> =
  { readonly error: DbAdapterError; readonly ok: false } | ({ readonly ok: true } & TSuccess);

type Introspection =
  | { readonly columns: readonly ExistingColumn[]; readonly ok: true }
  | { readonly error: DbAdapterError; readonly ok: false };

const POSTGRES_TYPES: Readonly<Record<DbFieldDefinition['type'], string>> = {
  boolean: 'boolean',
  datetime: 'timestamp with time zone',
  json: 'jsonb',
  number: 'double precision',
  text: 'text',
  uuid: 'uuid',
};

/***
 * Provisions a collection against the live database and reports a verified outcome.
 *
 * The existing schema is introspected first. A missing collection is created with the generated SQL
 * and introspected again before `created` is reported; an existing collection is compared with the
 * definition and left untouched, yielding `compatible` or `incompatible`. Every other problem,
 * including failed introspection or a collection that cannot be verified after creation, yields
 * `failed`. The generated SQL is never destructive.
 */
export async function provisionCollection(
  host: ProvisioningHost,
  input: DbCollectionDefinition,
  defaultSchema: string,
  sql: string,
): Promise<DbAdminResult> {
  const schema = input.schema ?? defaultSchema;
  const before = await introspect(host, schema, input.name);

  if (!before.ok) {
    return failed(before.error);
  }

  if (before.columns.length > 0) {
    return classifyExisting(sql, before.columns, input);
  }

  const execution = await runExecution(host, sql);

  if (!execution.ok) {
    return failed(execution.error);
  }

  const after = await introspect(host, schema, input.name);

  if (!after.ok) {
    return failed(after.error);
  }

  const conflicts = findConflicts(after.columns, input);

  if (after.columns.length === 0 || conflicts.length > 0) {
    return failed({
      code: 'verification_failed',
      message: 'The collection could not be verified after creation.',
      cause: conflicts,
    });
  }

  return { ok: true, sql, executed: true, provisioning: { status: 'created' } };
}

/***
 * Classifies an existing collection as compatible or incompatible without changing it.
 */
function classifyExisting(
  sql: string,
  columns: readonly ExistingColumn[],
  input: DbCollectionDefinition,
): DbAdminResult {
  const conflicts = findConflicts(columns, input);

  if (conflicts.length === 0) {
    return { ok: true, sql, executed: true, provisioning: { status: 'compatible' } };
  }

  return {
    ok: false,
    error: {
      code: 'incompatible_collection',
      message: `Existing collection "${input.name}" does not satisfy the definition.`,
    },
    provisioning: { status: 'incompatible', conflicts },
  };
}

/***
 * Builds the failed result that carries the verified `failed` provisioning status.
 */
function failed(error: DbAdapterError): DbAdminResult {
  return { ok: false, error, provisioning: { status: 'failed' } };
}

/***
 * Runs the host execution callback, mapping a rejection to a failed outcome.
 */
async function runExecution(host: ProvisioningHost, sql: string): Promise<HostOutcome> {
  try {
    return await host.executeSql(sql);
  } catch (cause) {
    return {
      ok: false,
      error: { code: 'execution_failed', message: 'The executeSql callback was rejected.', cause },
    };
  }
}

/***
 * Runs the host query callback, mapping a rejection to a failed outcome.
 */
async function runQuery(host: ProvisioningHost, sql: string): Promise<HostOutcome<QueryRows>> {
  try {
    return await host.querySql(sql);
  } catch (cause) {
    return {
      ok: false,
      error: {
        code: 'introspection_failed',
        message: 'The querySql callback was rejected.',
        cause,
      },
    };
  }
}

/***
 * Reads the live columns of a collection through the host query callback.
 */
async function introspect(
  host: ProvisioningHost,
  schema: string,
  table: string,
): Promise<Introspection> {
  const result = await runQuery(host, buildIntrospectionSql(schema, table));

  if (!result.ok) {
    return { ok: false, error: result.error };
  }

  const columns = result.rows.map(parseColumn);

  if (columns.some((column) => column === undefined)) {
    return {
      ok: false,
      error: {
        code: 'introspection_failed',
        message: 'The schema introspection query returned an unexpected row shape.',
      },
    };
  }

  return { ok: true, columns: columns.filter((column) => column !== undefined) };
}

/***
 * Builds the read-only catalog query for one collection from validated identifiers.
 */
function buildIntrospectionSql(schema: string, table: string): string {
  // Identifiers pass the same validation as generated DDL before being embedded as literals.
  const schemaLiteral = quoteLiteral(unquote(quoteIdentifier(schema)));
  const tableLiteral = quoteLiteral(unquote(quoteIdentifier(table)));
  const indexed = (kind: string): string =>
    `exists (select 1 from pg_index i where i.indrelid = c.oid and i.indnatts = 1 and i.indisvalid and i.indpred is null and i.indexprs is null and ${kind} and a.attnum = any (i.indkey))`;

  return [
    'select a.attname as column_name,',
    'format_type(a.atttypid, a.atttypmod) as data_type,',
    'a.attnotnull as not_null,',
    'pg_get_expr(d.adbin, d.adrelid) as column_default,',
    `${indexed('i.indisprimary')} as is_primary,`,
    `${indexed('i.indisunique')} as is_unique`,
    'from pg_class c',
    'join pg_namespace n on n.oid = c.relnamespace',
    'join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped',
    'left join pg_attrdef d on d.adrelid = c.oid and d.adnum = a.attnum',
    `where n.nspname = ${schemaLiteral} and c.relname = ${tableLiteral} and c.relkind in ('r', 'p')`,
    'order by a.attnum;',
  ].join('\n');
}

/***
 * Removes the surrounding double quotes from an already validated quoted identifier.
 */
function unquote(identifier: string): string {
  return identifier.slice(1, -1);
}

/***
 * Quotes a string as a SQL literal.
 */
function quoteLiteral(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

/***
 * Parses one introspection row, or returns `undefined` for an unexpected row shape.
 */
function parseColumn(row: Readonly<Record<string, unknown>>): ExistingColumn | undefined {
  const { column_default, column_name, data_type, is_primary, is_unique, not_null } = row;

  if (
    typeof column_name !== 'string' ||
    typeof data_type !== 'string' ||
    typeof not_null !== 'boolean' ||
    typeof is_primary !== 'boolean' ||
    typeof is_unique !== 'boolean' ||
    (column_default !== null && typeof column_default !== 'string')
  ) {
    return undefined;
  }

  return {
    name: column_name,
    dataType: data_type,
    notNull: not_null,
    defaultExpression: column_default,
    isPrimary: is_primary,
    isUnique: is_unique,
  };
}

/***
 * Lists every reason the live columns cannot satisfy the definition.
 */
function findConflicts(
  columns: readonly ExistingColumn[],
  input: DbCollectionDefinition,
): readonly DbCollectionConflict[] {
  const byName = new Map(columns.map((column) => [column.name, column]));
  const primaryKey = input.primaryKey ?? 'id';
  const primaryKeyDeclared = input.fields.some((field) => field.name === primaryKey);
  const implicitKey = primaryKeyDeclared ? [] : [implicitPrimaryKeyConflict(byName, primaryKey)];
  const declaredKey = primaryKeyDeclared ? [declaredPrimaryKeyConflict(byName, primaryKey)] : [];

  return [
    ...implicitKey,
    ...declaredKey,
    ...input.fields.flatMap((field) => fieldConflicts(byName.get(field.name), field)),
  ].filter((conflict) => conflict !== undefined);
}

/***
 * Checks the generated uuid primary key column of a definition without a declared key field.
 */
function implicitPrimaryKeyConflict(
  byName: ReadonlyMap<string, ExistingColumn>,
  primaryKey: string,
): DbCollectionConflict | undefined {
  const column = byName.get(primaryKey);

  if (column === undefined) {
    return { field: primaryKey, message: `Primary key column "${primaryKey}" is missing.` };
  }

  if (column.dataType !== 'uuid' || !column.isPrimary) {
    return {
      field: primaryKey,
      message: `Column "${primaryKey}" must be a uuid primary key.`,
    };
  }

  return undefined;
}

/***
 * Checks that the declared primary key field is the live primary key column.
 */
function declaredPrimaryKeyConflict(
  byName: ReadonlyMap<string, ExistingColumn>,
  primaryKey: string,
): DbCollectionConflict | undefined {
  const column = byName.get(primaryKey);

  return column === undefined || column.isPrimary
    ? undefined
    : { field: primaryKey, message: `Column "${primaryKey}" must be the primary key.` };
}

/***
 * Compares one declared field with its live column.
 */
function fieldConflicts(
  column: ExistingColumn | undefined,
  field: DbFieldDefinition,
): readonly DbCollectionConflict[] {
  if (column === undefined) {
    return [{ field: field.name, message: `Column "${field.name}" is missing.` }];
  }

  const expectedType = POSTGRES_TYPES[field.type];
  const conflicts: (DbCollectionConflict | undefined)[] = [
    column.dataType === expectedType
      ? undefined
      : {
          field: field.name,
          message: `Column "${field.name}" has type "${column.dataType}", expected "${expectedType}".`,
        },
    field.required === true && !column.notNull
      ? { field: field.name, message: `Column "${field.name}" must be not null.` }
      : undefined,
    field.unique === true && !column.isUnique && !column.isPrimary
      ? { field: field.name, message: `Column "${field.name}" must be unique.` }
      : undefined,
    defaultMatches(column.defaultExpression, field.defaultValue)
      ? undefined
      : { field: field.name, message: `Column "${field.name}" has a different default value.` },
  ];

  return conflicts.filter((conflict) => conflict !== undefined);
}

/***
 * Compares a live default expression with the declared default value.
 */
function defaultMatches(
  existing: null | string,
  expected: DbFieldDefinition['defaultValue'],
): boolean {
  if (expected === undefined) {
    return true;
  }

  const normalized = existing === null ? null : normalizeDefault(existing);

  if (expected === null) {
    return normalized === null || normalized.toUpperCase() === 'NULL';
  }

  if (typeof expected === 'string') {
    return normalized === quoteLiteral(expected);
  }

  // Postgres renders some numeric literals quoted, for example negative numbers.
  return normalized?.replace(/^'(.*)'$/, '$1') === String(expected);
}

/***
 * Normalizes a Postgres default expression: removes redundant parentheses and trailing casts, and
 * rewrites an escape string literal (`E'...'`) to a plain quoted literal.
 */
function normalizeDefault(expression: string): string {
  const trimmed = expression.trim();
  const uncast = trimmed.replace(/(?:::[a-z0-9_ ]+(?:\[\])?)+$/i, '').trim();
  const unwrapped = /^\((.*)\)$/s.test(uncast) ? uncast.slice(1, -1).trim() : uncast;
  const escaped = /^E'(.*)'$/s.exec(unwrapped);

  return escaped === null ? unwrapped : quoteLiteral(unescapeBackslashes(escaped[1] ?? ''));
}

/***
 * Decodes the body of an escape string literal and re-quotes it as a plain SQL literal.
 *
 * Handles the Postgres escapes `\b \f \n \r \t`, octal `\ooo`, `\xhh`, `\uXXXX`, `\UXXXXXXXX`,
 * doubled quotes, and any other escaped character, which stands for itself.
 */
function unescapeBackslashes(body: string): string {
  const escapes: Readonly<Record<string, string>> = {
    b: '\b',
    f: '\f',
    n: '\n',
    r: '\r',
    t: '\t',
  };
  return body.replace(
    /''|\\(?:([0-7]{1,3})|x([0-9a-fA-F]{1,2})|u([0-9a-fA-F]{4})|U([0-9a-fA-F]{8})|(.))/gs,
    (match, octal?: string, hex?: string, unicode?: string, wide?: string, other?: string) => {
      if (match === "''") {
        return "'";
      }

      const code = octal ?? hex ?? unicode ?? wide;

      if (code !== undefined) {
        const radix = octal === undefined ? 16 : 8;

        return String.fromCodePoint(Number.parseInt(code, radix));
      }

      return escapes[other ?? ''] ?? other ?? '';
    },
  );
}
