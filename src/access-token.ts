import type {
  AuthorizationDecision,
  AuthorizationDecisionRequest,
} from '@ankhorage/contracts/authorization';

import { createDbError } from './errors.js';
import type {
  SupabaseOperationAccessTokenInput,
  SupabaseOperationAccessTokenIssuer,
  SupabaseOperationAccessTokenIssuerOptions,
  SupabaseOperationTokenClaims,
} from './types.js';

/** Name of the JWT claim that row level security policies read with `auth.jwt() -> 'ankh_authz'`. */
export const AUTHORIZATION_CLAIM = 'ankh_authz';

const DEFAULT_TTL_SECONDS = 60;
const MAX_TTL_SECONDS = 900;
const MAX_ROLE_LENGTH = 63;

/** Provider and application roles that must never be used as the technical enforcement role. */
const FORBIDDEN_ROLES: ReadonlySet<string> = new Set([
  'anon',
  'authenticated',
  'authenticator',
  'dashboard_user',
  'pgbouncer',
  'postgres',
  'public',
  'service_role',
  'supabase_admin',
  'supabase_auth_admin',
  'supabase_etl_admin',
  'supabase_functions_admin',
  'supabase_read_only_user',
  'supabase_realtime_admin',
  'supabase_replication_admin',
  'supabase_storage_admin',
]);

type IssuerResult = Awaited<ReturnType<SupabaseOperationAccessTokenIssuer>>;

/***
 * Creates an issuer that turns an explicit allow decision into a short-lived Supabase access token
 * bound to one action and one resource.
 *
 * Composition supplies a dedicated, least-privilege technical `enforcementRole` and a host-owned
 * `signer`; neither the role, the algorithm nor extra claims can be chosen per call, and this
 * package never holds a signing secret. The enforcement role is a database identity used by
 * PostgREST role switching, not an application role. It must be provisioned by the schema owner
 * with no inherited application-user, admin or service-role privileges and without `BYPASSRLS`.
 *
 * Emitting the claim does not enforce anything by itself. The provider policy must fail closed:
 * grant the enforcement role nothing except what policies allow, and have those policies require
 * the `ankh_authz` claim to match the exact action and the complete resource of the row. The
 * trusted host must supply a complete, tenant-qualified resource, or the tenant resource for list
 * and create operations; an id that is unique only within one tenant is not sufficient.
 *
 * Principal, action and resource identities are bound verbatim. Values that are empty or carry
 * surrounding whitespace or control characters are rejected rather than normalized.
 *
 * Anything other than an explicit `allow` issues no credential. The signer is the only holder of
 * signing authority, and its output is rejected unless it signs exactly the requested claims with
 * a real signature algorithm.
 *
 * @readme
 * Use the issuer at the trusted host boundary to give one operation a short-lived credential. It
 * issues a token only for an explicit `allow` authorization decision and binds the exact action and
 * resource into the `ankh_authz` claim, which row level security policies must require. The
 * technical `enforcementRole` and the `signer` are fixed at composition time, the token lifetime
 * is short by default, and this package never holds a signing secret. Pass the returned
 * `accessToken` to `createSupabaseDbAdapter` to execute the operation under that credential.
 * @security access-token.test.ts#issues no credential and never calls the signer for a deny decision
 */
export function createSupabaseOperationAccessTokenIssuer(
  options: SupabaseOperationAccessTokenIssuerOptions,
): SupabaseOperationAccessTokenIssuer {
  const enforcementRole = validateEnforcementRole(options.enforcementRole);
  const ttl = validateTtl(options.ttlSeconds ?? DEFAULT_TTL_SECONDS);
  const { signer } = options;
  const now = options.now ?? Date.now;
  return async ({ decision, request }: SupabaseOperationAccessTokenInput) => {
    if (decision.effect !== 'allow') {
      return {
        ok: false,
        error: createDbError(
          'permission_denied',
          'Authorization decision is not an explicit allow; no credential was issued.',
        ),
      };
    }
    let claims: SupabaseOperationTokenClaims;
    try {
      claims = createClaims(request, decision, enforcementRole, ttl, now());
    } catch (error) {
      if (error instanceof TypeError) {
        return { ok: false, error: createDbError('validation_error', error.message) };
      }
      return providerFailure();
    }
    return signClaims(signer, claims);
  };
}

/** Signs the claims with the host signer and accepts the result only if it matches exactly. */
async function signClaims(
  signer: SupabaseOperationAccessTokenIssuerOptions['signer'],
  claims: SupabaseOperationTokenClaims,
): Promise<IssuerResult> {
  const expectedClaims = snapshotClaims(claims);
  try {
    const accessToken = await signer(claims);
    if (!isFaithfullySigned(accessToken, expectedClaims)) {
      return providerFailure();
    }
    return { ok: true, data: { accessToken, expiresAt: expectedClaims.exp } };
  } catch {
    return providerFailure();
  }
}

/** Retains the authorized claims independently of the mutable object handed to the signer. */
function snapshotClaims(claims: SupabaseOperationTokenClaims): SupabaseOperationTokenClaims {
  return Object.freeze({
    ...claims,
    ankh_authz: Object.freeze({
      ...claims.ankh_authz,
      resource: Object.freeze({ ...claims.ankh_authz.resource }),
    }),
  });
}

/** Builds the failure result for a signer or provider problem without leaking details. */
function providerFailure(): IssuerResult {
  return {
    ok: false,
    error: createDbError('provider_error', 'Supabase access token could not be issued.'),
  };
}

/** Validates the enforcement role exactly, without normalization, and rejects privileged names. */
function validateEnforcementRole(role: string): string {
  if (
    typeof role !== 'string' ||
    role.length === 0 ||
    role.length > MAX_ROLE_LENGTH ||
    !/^[a-z_][a-z0-9_]*$/.test(role)
  ) {
    throw new TypeError('Enforcement role must be an explicit lowercase SQL role name.');
  }
  if (FORBIDDEN_ROLES.has(role) || role.startsWith('pg_') || role.startsWith('supabase_')) {
    throw new TypeError('Enforcement role must be a dedicated non-privileged technical role.');
  }
  return role;
}

/** Validates the token lifetime as an integer number of seconds within the allowed bound. */
function validateTtl(ttl: number): number {
  if (!Number.isInteger(ttl) || ttl < 1 || ttl > MAX_TTL_SECONDS) {
    throw new TypeError(`Token lifetime must be an integer from 1 to ${MAX_TTL_SECONDS} seconds.`);
  }
  return ttl;
}

/** Requires an identity to be non-empty and canonical so it is never silently altered. */
function requireExact(value: unknown, label: string): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new TypeError(`${label} is required.`);
  }
  if (value !== value.trim() || /\p{Cc}/u.test(value)) {
    throw new TypeError(`${label} must not contain surrounding whitespace or control characters.`);
  }
  return value;
}

/** Converts a clock reading in milliseconds to whole seconds, rejecting invalid values. */
function toIssuedAt(clockMilliseconds: number): number {
  const issuedAt = Math.floor(clockMilliseconds / 1000);
  if (typeof clockMilliseconds !== 'number' || !Number.isSafeInteger(issuedAt) || issuedAt < 0) {
    throw new TypeError('Clock must return a finite, non-negative time in milliseconds.');
  }
  return issuedAt;
}

/** Builds the claims for one allowed operation with the exact authorized identities. */
function createClaims(
  request: AuthorizationDecisionRequest,
  decision: AuthorizationDecision,
  role: string,
  ttl: number,
  clockMilliseconds: number,
): SupabaseOperationTokenClaims {
  const issuedAt = toIssuedAt(clockMilliseconds);
  return {
    [AUTHORIZATION_CLAIM]: {
      action: requireExact(request.action, 'Action'),
      effect: 'allow',
      resource: {
        id: requireExact(request.resource.id, 'Resource id'),
        kind: requireExact(request.resource.kind, 'Resource kind'),
      },
    },
    exp: issuedAt + ttl,
    iat: issuedAt,
    jti: crypto.randomUUID(),
    role,
    sub: requireExact(request.principal.id, 'Principal id'),
  };
}

/** Checks that the signer returned a signed compact JWT carrying exactly the requested claims. */
function isFaithfullySigned(token: unknown, claims: SupabaseOperationTokenClaims): boolean {
  if (typeof token !== 'string') return false;
  const segments = token.split('.');
  if (segments.length !== 3 || segments.some((segment) => segment.length === 0)) return false;
  const [header, payload] = segments.map(decodeSegment);
  const algorithm = isRecord(header) ? header.alg : undefined;
  if (typeof algorithm !== 'string' || algorithm.toLowerCase() === 'none') return false;
  return sameJson(payload, claims);
}

/** Decodes one base64url JWT segment to JSON, or undefined when it is malformed. */
function decodeSegment(segment: string | undefined): unknown {
  try {
    const binary = atob((segment ?? '').replaceAll('-', '+').replaceAll('_', '/'));
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const parsed: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    return parsed;
  } catch {
    return undefined;
  }
}

/** Narrows a value to a plain JSON object. */
function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Compares two JSON values structurally, ignoring key order. */
function sameJson(left: unknown, right: unknown): boolean {
  if (isRecord(left) && isRecord(right)) {
    const entries = Object.entries(left);
    const rightMap = new Map(Object.entries(right));
    return (
      entries.length === rightMap.size &&
      entries.every(([key, value]) => rightMap.has(key) && sameJson(value, rightMap.get(key)))
    );
  }
  return left === right;
}
