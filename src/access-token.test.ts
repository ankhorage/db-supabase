import { createHmac } from 'node:crypto';

import { expect, test } from 'bun:test';

import type { AuthorizationDecisionRequest } from '@ankhorage/contracts/authorization';

import { AUTHORIZATION_CLAIM, issueSupabaseOperationAccessToken } from './access-token.js';

const request: AuthorizationDecisionRequest = {
  action: 'project:update',
  principal: { id: 'user-1', roles: ['admin'] },
  resource: { kind: 'project', id: 'project-1' },
};
const secret = 'test-jwt-secret';
const now = (): number => 1_700_000_000_000;

function decode(segment: string): Record<string, unknown> {
  return JSON.parse(Buffer.from(segment, 'base64url').toString('utf8'));
}

test('issues a signed, operation-scoped, short-lived token for an explicit allow', async () => {
  const result = await issueSupabaseOperationAccessToken({
    request,
    decision: { effect: 'allow' },
    jwtSecret: secret,
    now,
    ttlSeconds: 30,
  });
  if (!result.ok) throw new Error('expected token');
  const [header = '', payload = '', signature = ''] = result.data.accessToken.split('.');
  expect(decode(header)).toEqual({ alg: 'HS256', typ: 'JWT' });
  expect(createHmac('sha256', secret).update(`${header}.${payload}`).digest('base64url')).toBe(
    signature,
  );
  const claims = decode(payload);
  expect(claims).toMatchObject({
    aud: 'authenticated',
    role: 'authenticated',
    sub: 'user-1',
    iat: 1_700_000_000,
    exp: 1_700_000_030,
    [AUTHORIZATION_CLAIM]: {
      effect: 'allow',
      action: 'project:update',
      resource: { kind: 'project', id: 'project-1' },
    },
  });
  expect(result.data.expiresAt).toBe(1_700_000_030);
  // Principal roles are host policy input and are not copied into the credential.
  expect(JSON.stringify(claims)).not.toContain('admin');
  expect(result.data.accessToken).not.toContain(secret);
});

test('issues no credential for a deny decision', async () => {
  const result = await issueSupabaseOperationAccessToken({
    request,
    decision: { effect: 'deny' },
    jwtSecret: secret,
  });
  expect(result).toMatchObject({ ok: false, error: { code: 'permission_denied' } });
});

test('issues no credential for a decision that is not an explicit allow', async () => {
  const result = await issueSupabaseOperationAccessToken({
    request,
    decision: JSON.parse('{}'),
    jwtSecret: secret,
  });
  expect(result).toMatchObject({ ok: false, error: { code: 'permission_denied' } });
});

test('rejects unbounded lifetimes, empty secrets and empty resources', async () => {
  const allow = { effect: 'allow' } as const;
  for (const ttlSeconds of [0, -1, 1.5, 901]) {
    const result = await issueSupabaseOperationAccessToken({
      request,
      decision: allow,
      jwtSecret: secret,
      ttlSeconds,
    });
    expect(result).toMatchObject({ ok: false, error: { code: 'validation_error' } });
  }
  const noSecret = await issueSupabaseOperationAccessToken({
    request,
    decision: allow,
    jwtSecret: ' ',
  });
  expect(noSecret).toMatchObject({ ok: false, error: { code: 'validation_error' } });
  const noResource = await issueSupabaseOperationAccessToken({
    request: { ...request, resource: { kind: 'project', id: '' } },
    decision: allow,
    jwtSecret: secret,
  });
  expect(noResource).toMatchObject({ ok: false, error: { code: 'validation_error' } });
});
