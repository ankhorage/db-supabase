import { expect, test } from 'bun:test';

import { createSupabaseDbAdminAdapter } from './admin.js';
import type { DbAdminSqlQueryResult } from './types.js';

const postsDefinition = {
  name: 'posts',
  fields: [
    { name: 'title', required: true, type: 'text' },
    { defaultValue: 0, name: 'likes', type: 'number' },
  ],
} as const;

const column = (name: string, dataType: string, extra: Record<string, unknown> = {}) => ({
  column_name: name,
  data_type: dataType,
  not_null: false,
  column_default: null,
  is_primary: false,
  is_unique: false,
  ...extra,
});

const matchingRows = [
  column('id', 'uuid', { not_null: true, is_primary: true }),
  column('title', 'text', { not_null: true }),
  column('likes', 'double precision', { column_default: '0' }),
];

function createHarness(queries: readonly DbAdminSqlQueryResult[]) {
  const executed: string[] = [];
  const queried: string[] = [];
  const remaining = [...queries];
  const adapter = createSupabaseDbAdminAdapter({
    url: 'https://example.supabase.co',
    serviceRoleKey: 'service-role',
    execute: true,
    executeSql: (sql) => {
      executed.push(sql);
      return Promise.resolve({ ok: true });
    },
    querySql: (sql) => {
      queried.push(sql);
      return Promise.resolve(remaining.shift() ?? { ok: true, rows: [] });
    },
  });

  return { adapter, executed, queried };
}

test('reports created only after the new collection was introspected', async () => {
  const { adapter, executed, queried } = createHarness([
    { ok: true, rows: [] },
    { ok: true, rows: matchingRows },
  ]);

  const result = await adapter.createCollection(postsDefinition);

  expect(adapter.capabilities.directExecution).toBe(true);
  expect(result).toEqual({
    ok: true,
    sql: executed[0],
    executed: true,
    provisioning: { status: 'created' },
  });
  expect(executed).toHaveLength(1);
  expect(queried).toHaveLength(2);
  expect(queried[0]).toContain("n.nspname = 'public' and c.relname = 'posts'");
});

test('reports compatible without executing when the collection already satisfies the definition', async () => {
  const { adapter, executed } = createHarness([{ ok: true, rows: matchingRows }]);

  const result = await adapter.createCollection(postsDefinition);

  expect(result.ok).toBe(true);
  expect(result.provisioning).toEqual({ status: 'compatible' });
  expect(result.ok ? result.executed : false).toBe(true);
  expect(executed).toHaveLength(0);
});

test('reports incompatible with conflicts and never alters the collection', async () => {
  const { adapter, executed } = createHarness([
    {
      ok: true,
      rows: [
        column('id', 'uuid', { not_null: true, is_primary: true }),
        column('title', 'integer'),
      ],
    },
  ]);

  const result = await adapter.createCollection(postsDefinition);

  expect(result.ok).toBe(false);
  expect(result.ok === false ? result.error.code : '').toBe('incompatible_collection');
  expect(result.provisioning).toEqual({
    status: 'incompatible',
    conflicts: [
      { field: 'title', message: 'Column "title" has type "integer", expected "text".' },
      { field: 'title', message: 'Column "title" must be not null.' },
      { field: 'likes', message: 'Column "likes" is missing.' },
    ],
  });
  expect(executed).toHaveLength(0);
});

test('reports failed when introspection fails and does not execute', async () => {
  const { adapter, executed } = createHarness([
    { ok: false, error: { code: 'permission_denied', message: 'denied' } },
  ]);

  const result = await adapter.createCollection(postsDefinition);

  expect(result.ok).toBe(false);
  expect(result.ok === false ? result.error.code : '').toBe('permission_denied');
  expect(result.provisioning).toEqual({ status: 'failed' });
  expect(executed).toHaveLength(0);
});

test('reports failed when execution fails', async () => {
  const adapter = createSupabaseDbAdminAdapter({
    url: 'https://example.supabase.co',
    serviceRoleKey: 'service-role',
    execute: true,
    executeSql: () => Promise.resolve({ ok: false, error: { code: 'boom', message: 'boom' } }),
    querySql: () => Promise.resolve({ ok: true, rows: [] }),
  });

  const result = await adapter.createCollection(postsDefinition);

  expect(result.ok).toBe(false);
  expect(result.ok === false ? result.error.code : '').toBe('boom');
  expect(result.provisioning).toEqual({ status: 'failed' });
});

test('reports failed instead of created when the new collection cannot be verified', async () => {
  const { adapter } = createHarness([
    { ok: true, rows: [] },
    { ok: true, rows: [] },
  ]);

  const result = await adapter.createCollection(postsDefinition);

  expect(result.ok).toBe(false);
  expect(result.ok === false ? result.error.code : '').toBe('verification_failed');
  expect(result.provisioning).toEqual({ status: 'failed' });
});

test('reports failed on an unexpected introspection row shape', async () => {
  const { adapter } = createHarness([{ ok: true, rows: [{ column_name: 1 }] }]);

  const result = await adapter.createCollection(postsDefinition);

  expect(result.ok).toBe(false);
  expect(result.ok === false ? result.error.code : '').toBe('introspection_failed');
  expect(result.provisioning).toEqual({ status: 'failed' });
});

test('executes unverified without provisioning when querySql is absent', async () => {
  const executed: string[] = [];
  const adapter = createSupabaseDbAdminAdapter({
    url: 'https://example.supabase.co',
    serviceRoleKey: 'service-role',
    execute: true,
    executeSql: (sql) => {
      executed.push(sql);
      return Promise.resolve({ ok: true });
    },
  });

  const result = await adapter.createCollection(postsDefinition);

  expect(adapter.capabilities.directExecution).toBe(true);
  expect(result).toEqual({ ok: true, sql: executed[0], executed: true });
  expect(result.provisioning).toBeUndefined();
});

test('reports a rejected executeSql without querySql as an error result', async () => {
  const adapter = createSupabaseDbAdminAdapter({
    url: 'https://example.supabase.co',
    serviceRoleKey: 'service-role',
    execute: true,
    executeSql: () => Promise.reject(new Error('down')),
  });

  const result = await adapter.createCollection(postsDefinition);

  expect(result.ok).toBe(false);
  expect(result.ok === false ? result.error.code : '').toBe('execution_failed');
  expect(result.provisioning).toBeUndefined();
});

test('keeps deleteCollection executing through executeSql only', async () => {
  const executed: string[] = [];
  const adapter = createSupabaseDbAdminAdapter({
    url: 'https://example.supabase.co',
    serviceRoleKey: 'service-role',
    execute: true,
    executeSql: (sql) => {
      executed.push(sql);
      return Promise.resolve({ ok: true });
    },
  });

  const result = await adapter.deleteCollection({ name: 'posts' });

  expect(result).toEqual({
    ok: true,
    sql: 'drop table if exists "public"."posts";',
    executed: true,
  });
  expect(executed).toHaveLength(1);
});

test('reports failed when querySql or executeSql reject', async () => {
  const rejectingQuery = createSupabaseDbAdminAdapter({
    url: 'https://example.supabase.co',
    serviceRoleKey: 'service-role',
    execute: true,
    executeSql: () => Promise.resolve({ ok: true }),
    querySql: () => Promise.reject(new Error('down')),
  });
  const rejectingExecute = createSupabaseDbAdminAdapter({
    url: 'https://example.supabase.co',
    serviceRoleKey: 'service-role',
    execute: true,
    executeSql: () => Promise.reject(new Error('down')),
    querySql: () => Promise.resolve({ ok: true, rows: [] }),
  });

  const queryResult = await rejectingQuery.createCollection(postsDefinition);
  const executeResult = await rejectingExecute.createCollection(postsDefinition);

  expect(queryResult.provisioning).toEqual({ status: 'failed' });
  expect(queryResult.ok === false ? queryResult.error.code : '').toBe('introspection_failed');
  expect(executeResult.provisioning).toEqual({ status: 'failed' });
  expect(executeResult.ok === false ? executeResult.error.code : '').toBe('execution_failed');
});

test('does not confirm an implicit primary key that is missing or not primary', async () => {
  const { adapter, executed } = createHarness([
    {
      ok: true,
      rows: [
        column('id', 'uuid', { not_null: true }),
        column('title', 'text', { not_null: true }),
        column('likes', 'double precision', { column_default: '0' }),
      ],
    },
  ]);

  const result = await adapter.createCollection(postsDefinition);

  expect(result.provisioning?.status).toBe('incompatible');
  expect(executed).toHaveLength(0);
});

test('does not confirm a declared primary key field that is not the primary key', async () => {
  const { adapter } = createHarness([
    { ok: true, rows: [column('id', 'uuid', { not_null: true })] },
  ]);

  const result = await adapter.createCollection({
    name: 'posts',
    fields: [{ name: 'id', type: 'uuid' }],
  });

  expect(result.provisioning).toEqual({
    status: 'incompatible',
    conflicts: [{ field: 'id', message: 'Column "id" must be the primary key.' }],
  });
});

test('restricts unique detection to valid, full, single-column indexes', async () => {
  const { adapter, queried } = createHarness([{ ok: true, rows: matchingRows }]);

  await adapter.createCollection(postsDefinition);

  expect(queried[0]).toContain('i.indisvalid and i.indpred is null and i.indexprs is null');
});

test('requires unique fields to be backed by a unique index', async () => {
  const { adapter } = createHarness([
    {
      ok: true,
      rows: [column('id', 'uuid', { not_null: true, is_primary: true }), column('slug', 'text')],
    },
  ]);

  const result = await adapter.createCollection({
    name: 'posts',
    fields: [{ name: 'slug', type: 'text', unique: true }],
  });

  expect(result.provisioning).toEqual({
    status: 'incompatible',
    conflicts: [{ field: 'slug', message: 'Column "slug" must be unique.' }],
  });
});

test.each([
  ['text', "'draft'::text", 'draft'],
  ['text', "'it''s'::character varying", "it's"],
  ['text', "E'a\\\\b'::text", 'a\\b'],
  ['double precision', "'-1'::double precision", -1],
  ['double precision', '(0)::double precision', 0],
  ['boolean', 'false', false],
  ['text', 'NULL::text', null],
] as const)('normalizes the %s default %s', async (type, expression, defaultValue) => {
  const { adapter } = createHarness([
    {
      ok: true,
      rows: [
        column('id', 'uuid', { not_null: true, is_primary: true }),
        column('field', type, { column_default: expression }),
      ],
    },
  ]);

  const result = await adapter.createCollection({
    name: 'posts',
    fields: [
      {
        defaultValue,
        name: 'field',
        type: type === 'text' ? 'text' : type === 'boolean' ? 'boolean' : 'number',
      },
    ],
  });

  expect(result.provisioning).toEqual({ status: 'compatible' });
});

test('rejects a mismatching normalized default', async () => {
  const { adapter } = createHarness([
    {
      ok: true,
      rows: [
        column('id', 'uuid', { not_null: true, is_primary: true }),
        column('field', 'text', { column_default: "'other'::text" }),
      ],
    },
  ]);

  const result = await adapter.createCollection({
    name: 'posts',
    fields: [{ defaultValue: 'draft', name: 'field', type: 'text' }],
  });

  expect(result.provisioning?.status).toBe('incompatible');
});
