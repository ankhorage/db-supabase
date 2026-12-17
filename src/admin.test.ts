import { expect, test } from 'bun:test';

import { createSupabaseDbAdminAdapter } from './admin.js';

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

test('generates a primary key constraint for a declared key field', () => {
  const adapter = createSupabaseDbAdminAdapter({
    url: 'https://example.supabase.co',
    serviceRoleKey: 'service-role',
  });

  const result = adapter.generateCreateCollectionSql({
    name: 'posts',
    primaryKey: 'slug',
    fields: [
      { name: 'slug', type: 'text', unique: true },
      { name: 'title', type: 'text' },
    ],
  });
  const sql = result.ok ? result.sql : '';

  expect(sql).toContain('"slug" text primary key');
  expect(sql).not.toContain('uuid primary key');
  expect(sql).not.toContain('"slug" text unique');
});
