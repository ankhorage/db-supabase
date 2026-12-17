import { expect, test } from 'bun:test';

import { createSupabaseDbAdminAdapter } from './admin.js';
import type { DbAdminSqlQueryResult } from './types.js';

test('generates create collection SQL without executing by default', async () => {
  const adapter = createSupabaseDbAdminAdapter({
    url: 'https://example.supabase.co',
    serviceRoleKey: 'service-role',
  });

  const result = await adapter.createCollection({
    name: 'posts',
    fields: [
      { name: 'title', required: true, type: 'text' },
      { defaultValue: 0, name: 'like_count', type: 'number' },
      { defaultValue: false, name: 'published', type: 'boolean' },
    ],
  });

  expect(adapter.capabilities).toEqual({
    schemaGeneration: true,
    directExecution: false,
  });
  expect(result.ok).toBe(true);
  expect(result.ok ? result.executed : true).toBe(false);
  expect(result.ok ? result.sql : '').toContain('create table if not exists "public"."posts"');
  expect(result.ok ? result.sql : '').toContain('"id" uuid primary key default gen_random_uuid()');
  expect(result.ok ? result.sql : '').toContain('"title" text not null');
  expect(result.ok ? result.sql : '').toContain('"like_count" double precision default 0');
  expect(result.ok ? result.sql : '').toContain('"published" boolean default false');
});

test('refuses execution without a service role key', async () => {
  const adapter = createSupabaseDbAdminAdapter({
    url: 'https://example.supabase.co',
    execute: true,
    executeSql: () => Promise.resolve({ ok: true }),
    querySql: () => Promise.resolve({ ok: true, rows: [] }),
  });

  const result = await adapter.createCollection({
    name: 'posts',
    fields: [{ name: 'title', type: 'text' }],
  });

  expect(result.ok).toBe(false);
  expect(result.ok === false ? result.error.code : '').toBe('missing_service_role_key');
});

test('generates delete collection SQL', () => {
  const adapter = createSupabaseDbAdminAdapter({
    url: 'https://example.supabase.co',
    serviceRoleKey: 'service-role',
  });

  const result = adapter.generateDeleteCollectionSql({ name: 'posts' });

  expect(result).toEqual({
    ok: true,
    sql: 'drop table if exists "public"."posts";',
    executed: false,
  });
});

test('rejects invalid collection names', () => {
  const adapter = createSupabaseDbAdminAdapter({
    url: 'https://example.supabase.co',
    serviceRoleKey: 'service-role',
  });

  const result = adapter.generateCreateCollectionSql({
    name: 'invalid-name',
    fields: [{ name: 'title', type: 'text' }],
  });

  expect(result.ok).toBe(false);
  expect(result.ok === false ? result.error.code : '').toBe('validation_error');
});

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
  expect(result.ok ? result.executed : true).toBe(false);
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

test('refuses direct execution without an introspection callback', async () => {
  const adapter = createSupabaseDbAdminAdapter({
    url: 'https://example.supabase.co',
    serviceRoleKey: 'service-role',
    execute: true,
    executeSql: () => Promise.resolve({ ok: true }),
  });

  const result = await adapter.createCollection(postsDefinition);

  expect(adapter.capabilities.directExecution).toBe(false);
  expect(result.ok).toBe(false);
  expect(result.ok === false ? result.error.code : '').toBe('introspection_not_configured');
});
