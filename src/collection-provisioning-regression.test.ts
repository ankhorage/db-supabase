import { expect, test } from 'bun:test';

import { createSupabaseDbAdminAdapter } from './admin.js';
import type { DbAdminSqlQueryResult } from './types.js';

const column = (name: string, dataType: string, extra: Record<string, unknown> = {}) => ({
  column_name: name,
  data_type: dataType,
  not_null: false,
  column_default: null,
  is_primary: false,
  is_unique: false,
  ...extra,
});

const idColumn = column('id', 'uuid', { not_null: true, is_primary: true });

function createHarness(queries: readonly DbAdminSqlQueryResult[]) {
  const executed: string[] = [];
  const remaining = [...queries];
  const adapter = createSupabaseDbAdminAdapter({
    url: 'https://example.supabase.co',
    serviceRoleKey: 'service-role',
    execute: true,
    executeSql: (sql) => {
      executed.push(sql);
      return Promise.resolve({ ok: true });
    },
    querySql: () => Promise.resolve(remaining.shift() ?? { ok: true, rows: [] }),
  });

  return { adapter, executed };
}

test('creates a primary key for a declared key field so verification succeeds', async () => {
  const { adapter, executed } = createHarness([
    { ok: true, rows: [] },
    { ok: true, rows: [column('slug', 'text', { not_null: true, is_primary: true })] },
  ]);

  const result = await adapter.createCollection({
    name: 'posts',
    primaryKey: 'slug',
    fields: [{ name: 'slug', required: true, type: 'text' }],
  });

  expect(executed[0]).toContain('"slug" text not null primary key');
  expect(result.provisioning).toEqual({ status: 'created' });
});

test.each([
  ["E'a\\nb'::text", 'a\nb'],
  ["E'it\\'s'::text", "it's"],
  ["E'\\x41\\u00e9\\101'::text", 'A\u00e9A'],
  ["E'a\\\\nb'::text", 'a\\nb'],
])('decodes the escape string default %s', async (expression, defaultValue) => {
  const { adapter } = createHarness([
    {
      ok: true,
      rows: [idColumn, column('field', 'text', { column_default: expression })],
    },
  ]);

  const result = await adapter.createCollection({
    name: 'posts',
    fields: [{ defaultValue, name: 'field', type: 'text' }],
  });

  expect(result.provisioning).toEqual({ status: 'compatible' });
});

test('does not treat an escaped newline default as the letter n', async () => {
  const { adapter } = createHarness([
    {
      ok: true,
      rows: [idColumn, column('field', 'text', { column_default: "E'a\\nb'::text" })],
    },
  ]);

  const result = await adapter.createCollection({
    name: 'posts',
    fields: [{ defaultValue: 'anb', name: 'field', type: 'text' }],
  });

  expect(result.provisioning?.status).toBe('incompatible');
});
