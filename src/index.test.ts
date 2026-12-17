import { describe, expect, it } from 'bun:test';

import * as publicApi from './index.js';

describe('public entrypoint', () => {
  it('exposes only provider adapter operations and no form or action handlers', () => {
    expect(Object.keys(publicApi).sort()).toEqual([
      'AUTHORIZATION_CLAIM',
      'createSupabaseDbAdapter',
      'createSupabaseDbAdminAdapter',
      'createSupabaseOperationAccessTokenIssuer',
      'normalizeRealtimeEvent',
    ]);
  });
});
