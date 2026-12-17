import { expect, test } from 'bun:test';

import type { AuthorizationDecisionRequest } from '@ankhorage/contracts/authorization';

import { AUTHORIZATION_CLAIM, createSupabaseOperationAccessTokenIssuer } from './access-token.js';
import type { SupabaseOperationTokenClaims, SupabaseOperationTokenSigner } from './types.js';

const request: AuthorizationDecisionRequest = {
  action: 'project:update',
  principal: { id: 'user-1', roles: ['admin'] },
  resource: { id: 'tenant-1/project-1', kind: 'project' },
};
const allow = { effect: 'allow' } as const;
const now = (): number => 1_700_000_000_000;

function encode(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function decode(segment: string): unknown {
  const parsed: unknown = JSON.parse(Buffer.from(segment, 'base64url').toString('utf8'));
  return parsed;
}

/** Host-owned test signer: records its input and returns a structurally valid token. */
function createSigner(
  seen: SupabaseOperationTokenClaims[] = [],
  tamper: (claims: SupabaseOperationTokenClaims) => unknown = (claims) => claims,
  alg = 'ES256',
): SupabaseOperationTokenSigner {
  return (claims) => {
    seen.push(claims);
    return Promise.resolve(
      `${encode({ alg, kid: 'k1', typ: 'JWT' })}.${encode(tamper(claims))}.c2ln`,
    );
  };
}

function issuer(
  overrides: Partial<Parameters<typeof createSupabaseOperationAccessTokenIssuer>[0]> = {},
) {
  return createSupabaseOperationAccessTokenIssuer({
    enforcementRole: 'ankh_operation_enforcer',
    signer: createSigner(),
    now,
    ...overrides,
  });
}

test('issues a token with the dedicated enforcement role and exact identities', async () => {
  const seen: SupabaseOperationTokenClaims[] = [];
  const result = await issuer({ signer: createSigner(seen), ttlSeconds: 30 })({
    request,
    decision: allow,
  });
  if (!result.ok) throw new Error('expected token');
  const claims = decode(result.data.accessToken.split('.')[1] ?? '');
  expect(claims).toMatchObject({
    role: 'ankh_operation_enforcer',
    sub: 'user-1',
    iat: 1_700_000_000,
    exp: 1_700_000_030,
    [AUTHORIZATION_CLAIM]: {
      effect: 'allow',
      action: 'project:update',
      resource: { id: 'tenant-1/project-1', kind: 'project' },
    },
  });
  expect(result.data.expiresAt).toBe(1_700_000_030);
  expect(seen).toHaveLength(1);
  // No ordinary user, admin or service identity and no principal roles reach the credential.
  const serialized = JSON.stringify(claims);
  for (const forbidden of ['authenticated', 'service_role', 'admin']) {
    expect(serialized).not.toContain(forbidden);
  }
});

test('issues no credential and never calls the signer for a deny decision', async () => {
  const seen: SupabaseOperationTokenClaims[] = [];
  const result = await issuer({ signer: createSigner(seen) })({
    request,
    decision: { effect: 'deny' },
  });
  expect(result).toMatchObject({ ok: false, error: { code: 'permission_denied' } });
  expect(seen).toHaveLength(0);
});

test('rejects non-allow effects outside the closed contract', async () => {
  const result = await issuer()({
    request,
    decision: { effect: 'permit' } as never,
  });
  expect(result).toMatchObject({ ok: false, error: { code: 'permission_denied' } });
});

test('rejects privileged, provider and malformed enforcement roles at composition', () => {
  for (const enforcementRole of [
    '',
    ' ankh_enforcer',
    'Ankh',
    'authenticated',
    'anon',
    'service_role',
    'postgres',
    'authenticator',
    'supabase_admin',
    'pg_read_all_data',
    'role;drop',
  ]) {
    expect(() => issuer({ enforcementRole })).toThrow(TypeError);
  }
});

test('rejects unbounded lifetimes at composition', () => {
  for (const ttlSeconds of [0, -1, 1.5, 901, Number.NaN]) {
    expect(() => issuer({ ttlSeconds })).toThrow(TypeError);
  }
});

test('rejects non-canonical identities instead of trimming them', async () => {
  const cases: AuthorizationDecisionRequest[] = [
    { ...request, principal: { id: ' user-1' } },
    { ...request, principal: { id: '' } },
    { ...request, action: 'project:update ' },
    { ...request, resource: { id: 'tenant-1/project-1\n', kind: 'project' } },
    { ...request, resource: { id: '', kind: 'project' } },
    { ...request, resource: { id: 'tenant-1/project-1', kind: ' project' } },
  ];
  for (const candidate of cases) {
    const seen: SupabaseOperationTokenClaims[] = [];
    const result = await issuer({ signer: createSigner(seen) })({
      request: candidate,
      decision: allow,
    });
    expect(result).toMatchObject({ ok: false, error: { code: 'validation_error' } });
    expect(seen).toHaveLength(0);
  }
});

test('rejects invalid clock values before signing', async () => {
  for (const value of [Number.NaN, Infinity, -Infinity, -1000, 1e300]) {
    const seen: SupabaseOperationTokenClaims[] = [];
    const result = await issuer({ signer: createSigner(seen), now: () => value })({
      request,
      decision: allow,
    });
    expect(result).toMatchObject({ ok: false, error: { code: 'validation_error' } });
    expect(seen).toHaveLength(0);
  }
});

test('rejects signer output that does not match the requested claims', async () => {
  const broadened = await issuer({
    signer: createSigner([], (claims) => ({ ...claims, role: 'service_role' })),
  })({ request, decision: allow });
  expect(broadened).toMatchObject({ ok: false, error: { code: 'provider_error' } });
  const rescoped = await issuer({
    signer: createSigner([], (claims) => ({
      ...claims,
      [AUTHORIZATION_CLAIM]: {
        ...claims.ankh_authz,
        resource: { id: 'x', kind: 'project' },
      },
    })),
  })({ request, decision: allow });
  expect(rescoped).toMatchObject({ ok: false, error: { code: 'provider_error' } });
  const extra = await issuer({
    signer: createSigner([], (claims) => ({ ...claims, admin: true })),
  })({ request, decision: allow });
  expect(extra).toMatchObject({ ok: false, error: { code: 'provider_error' } });
});

test('rejects a signer that mutates the authorized claims in place', async () => {
  const result = await issuer({
    signer: (claims) => {
      claims.role = 'service_role';
      claims.exp = 1_700_003_600;
      claims.ankh_authz.resource.id = 'tenant-2/project-2';
      return Promise.resolve(
        `${encode({ alg: 'ES256', kid: 'k1', typ: 'JWT' })}.${encode(claims)}.c2ln`,
      );
    },
  })({ request, decision: allow });
  expect(result).toMatchObject({ ok: false, error: { code: 'provider_error' } });
});

test('rejects unsigned, malformed and failing signer output without leaking details', async () => {
  const unsigned = await issuer({ signer: createSigner([], (claims) => claims, 'none') })({
    request,
    decision: allow,
  });
  expect(unsigned).toMatchObject({ ok: false, error: { code: 'provider_error' } });
  const malformed = await issuer({ signer: () => Promise.resolve('not-a-jwt') })({
    request,
    decision: allow,
  });
  expect(malformed).toMatchObject({ ok: false, error: { code: 'provider_error' } });
  const failing = await issuer({
    signer: () => Promise.reject(new Error('kms secret-material')),
  })({ request, decision: allow });
  expect(failing).toMatchObject({ ok: false, error: { code: 'provider_error' } });
  expect(JSON.stringify(failing)).not.toContain('secret-material');
  const typeError = await issuer({
    signer: () => Promise.reject(new TypeError('kms credential secret-material')),
  })({ request, decision: allow });
  expect(typeError).toMatchObject({ ok: false, error: { code: 'provider_error' } });
  expect(JSON.stringify(typeError)).not.toContain('secret-material');
});
