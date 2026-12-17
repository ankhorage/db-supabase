import type {
  AuthorizationDecision,
  AuthorizationDecisionRequest,
} from '@ankhorage/contracts/authorization';
import type { DbResult } from '@ankhorage/contracts/db';

import { createDbError } from './errors.js';
import type { SupabaseOperationAccessToken, SupabaseOperationAccessTokenOptions } from './types.js';
import { validateKey } from './validation.js';

/** Name of the JWT claim that row level security policies read with `auth.jwt() -> 'ankh_authz'`. */
export const AUTHORIZATION_CLAIM = 'ankh_authz';

const DEFAULT_TTL_SECONDS = 60;
const MAX_TTL_SECONDS = 900;

type AccessTokenResult = DbResult<SupabaseOperationAccessToken>;

/***
 * Issues a short-lived Supabase access token bound to one explicitly allowed operation.
 *
 * Runs only at a trusted execution boundary: `jwtSecret` is the Supabase project JWT secret and
 * must never reach clients. The trusted host resolves the verified principal, action and resource,
 * obtains the explicit authorization decision, and passes both here. Anything other than an
 * explicit `allow` issues no credential. The token carries the Postgres `authenticated` role, the
 * principal as `sub`, and the action and resource in the `ankh_authz` claim, so row level security
 * stays the enforcement point; the adapter forwards the token through `accessToken`.
 *
 * @security The signing secret is used only to sign and is never returned or embedded in errors.
 */
export async function issueSupabaseOperationAccessToken(
  options: SupabaseOperationAccessTokenOptions,
): Promise<AccessTokenResult> {
  const { decision, request } = options;
  if (decision.effect !== 'allow') {
    return denied('Authorization decision is not an explicit allow; no credential was issued.');
  }
  try {
    const claims = createClaims(request, decision, options);
    const accessToken = await signJwt(claims.payload, validateKey(options.jwtSecret, 'JWT secret'));
    return { ok: true, data: { accessToken, expiresAt: claims.expiresAt } };
  } catch (error) {
    if (error instanceof TypeError) {
      return { ok: false, error: createDbError('validation_error', error.message) };
    }
    return {
      ok: false,
      error: createDbError('provider_error', 'Supabase access token could not be issued.'),
    };
  }
}

interface ClaimSet {
  readonly expiresAt: number;
  readonly payload: Readonly<Record<string, unknown>>;
}

/** Builds the JWT claims for one allowed operation with a bounded lifetime. */
function createClaims(
  request: AuthorizationDecisionRequest,
  decision: AuthorizationDecision,
  options: SupabaseOperationAccessTokenOptions,
): ClaimSet {
  const ttl = options.ttlSeconds ?? DEFAULT_TTL_SECONDS;
  if (!Number.isInteger(ttl) || ttl < 1 || ttl > MAX_TTL_SECONDS) {
    throw new TypeError(`Token lifetime must be an integer from 1 to ${MAX_TTL_SECONDS} seconds.`);
  }
  const subject = validateKey(request.principal.id, 'Principal id');
  const action = validateKey(request.action, 'Action');
  const resourceKind = validateKey(request.resource.kind, 'Resource kind');
  const resourceId = validateKey(request.resource.id, 'Resource id');
  const issuedAt = Math.floor((options.now?.() ?? Date.now()) / 1000);
  const expiresAt = issuedAt + ttl;
  return {
    expiresAt,
    payload: {
      aud: 'authenticated',
      role: 'authenticated',
      sub: subject,
      iat: issuedAt,
      exp: expiresAt,
      jti: crypto.randomUUID(),
      [AUTHORIZATION_CLAIM]: {
        effect: decision.effect,
        action,
        resource: { id: resourceId, kind: resourceKind },
      },
    },
  };
}

/** Signs the payload as an HS256 JWT with the Web Crypto API. */
async function signJwt(payload: ClaimSet['payload'], secret: string): Promise<string> {
  const encoder = new TextEncoder();
  const signingInput = `${encodeSegment(encoder, { alg: 'HS256', typ: 'JWT' })}.${encodeSegment(encoder, payload)}`;
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(signingInput));
  return `${signingInput}.${toBase64Url(new Uint8Array(signature))}`;
}

/** Encodes a JSON value as one base64url JWT segment. */
function encodeSegment(encoder: TextEncoder, value: unknown): string {
  return toBase64Url(encoder.encode(JSON.stringify(value)));
}

/** Encodes bytes as unpadded base64url. */
function toBase64Url(bytes: Uint8Array): string {
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

/** Builds the failure result for a non-allow decision. */
function denied(message: string): AccessTokenResult {
  return { ok: false, error: createDbError('permission_denied', message) };
}
