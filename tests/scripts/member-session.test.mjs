/* eslint-env es2021 */
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { afterEach, test } from 'node:test';

const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.endsWith('/scripts/member-session.js')) {
      if (specifier === '@dropins/tools/lib.js') {
        return {
          url: 'data:text/javascript,export const getCookie = () => globalThis.memberTestToken;',
          shortCircuit: true,
        };
      }
      if (specifier === './aem.js') {
        return {
          url: 'data:text/javascript,export const getMetadata = () => "";',
          shortCircuit: true,
        };
      }
    }
    return next(specifier, context);
  },
});
let establishMemberSession;
let endMemberSession;
try {
  ({ establishMemberSession, endMemberSession } = await import('../../scripts/member-session.js'));
} finally {
  hooks.deregister();
}

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
  delete globalThis.memberTestToken;
});

test('establishes an uncached same-origin server session without placing the token in a URL', async () => {
  globalThis.memberTestToken = 'synthetic-test-token';
  globalThis.fetch = async (url, options) => {
    assert.equal(url, '/api/member/session');
    assert.equal(options.method, 'POST');
    assert.equal(options.headers.Authorization, 'Bearer synthetic-test-token');
    assert.equal(options.cache, 'no-store');
    assert.equal(options.credentials, 'same-origin');
    assert.ok(options.signal instanceof AbortSignal);
    return new Response(null, { status: 204 });
  };
  await establishMemberSession();
});

test('does not navigate on a missing token, nonmember response or unavailable gateway', async () => {
  await assert.rejects(establishMemberSession(), /Sign in before/);
  globalThis.memberTestToken = 'synthetic-test-token';
  globalThis.fetch = async () => new Response(null, { status: 403 });
  await assert.rejects(establishMemberSession(), /HTTP 403/);
  globalThis.fetch = async () => { throw new Error('Gateway unavailable'); };
  await assert.rejects(establishMemberSession(), /Gateway unavailable/);
});

test('ends the server session and reports failed logout rather than pretending success', async () => {
  globalThis.fetch = async (url, options) => {
    assert.equal(url, '/api/member/session');
    assert.equal(options.method, 'DELETE');
    assert.equal(options.headers.Authorization, undefined);
    return new Response(null, { status: 204 });
  };
  await endMemberSession();
  globalThis.fetch = async () => new Response(null, { status: 502 });
  await assert.rejects(endMemberSession(), /HTTP 502/);
});
