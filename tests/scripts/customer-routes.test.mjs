import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  getCustomerRoutes,
  getCustomerReturnPath,
  isCustomerAuthPage,
  isCustomerPage,
  withCustomerReturnUrl,
} from '../../scripts/customer-routes.js';

const languages = [
  { prefix: 'en', code: 'en' },
  { prefix: 'de', code: 'de' },
  { prefix: 'jp', code: 'ja' },
];
const locationFor = (path) => new URL(path, 'https://frescopa.coffee');

test('routes customer screens using the authored language path, not its locale code', () => {
  languages.forEach(({ prefix }) => {
    [`/${prefix}`, `/${prefix}/`, `/${prefix}/machines/atelier`].forEach((pathname) => {
      const routes = getCustomerRoutes(locationFor(pathname), languages);
      assert.equal(routes.home, `/${prefix}/`);
      assert.equal(routes.customer, `/${prefix}/customer`);
      assert.equal(routes.login, `/${prefix}/customer/login`);
      assert.equal(routes.create, `/${prefix}/customer/create`);
      assert.equal(routes.confirmAccount, `/${prefix}/customer/confirm-account`);
      assert.equal(routes.account, `/${prefix}/customer/account`);
      assert.equal(routes.orders, `/${prefix}/customer/orders`);
      assert.equal(routes.address, `/${prefix}/customer/address`);
    });
  });
});

test('preserves legacy unprefixed routes without mistaking partial prefixes for languages', () => {
  ['/', '/machines', '/english', '/deutsch'].forEach((pathname) => {
    assert.equal(getCustomerRoutes(locationFor(pathname), languages).login, '/customer/login');
  });
  const legacy = [{ prefix: '', code: 'en' }, languages[1]];
  assert.equal(getCustomerRoutes(locationFor('/customer/login'), legacy).home, '/');
});

test('preserves a configured market root beneath the language and avoids double prefixes', () => {
  const location = locationFor('/en/au/customer/login');
  const routes = getCustomerRoutes(location, languages, '/en/au/');
  assert.equal(routes.home, '/en/au/');
  assert.equal(routes.login, '/en/au/customer/login');
  assert.equal(routes.account, '/en/au/customer/account');
  assert.equal(getCustomerRoutes(locationFor('/en/august'), languages, '/en/au/').login, '/en/customer/login');
  assert.equal(getCustomerRoutes(locationFor('/de/'), languages, '/en/au/').login, '/de/customer/login');
});

test('recognizes customer areas and auth screens with exact path boundaries', () => {
  ['/customer', '/customer/orders', '/en/customer/account', '/jp/customer/login'].forEach((path) => {
    assert.equal(isCustomerPage(path, languages), true);
  });
  ['/customers', '/en/customer-service', '/english/customer/login'].forEach((path) => {
    assert.equal(isCustomerPage(path, languages), false);
  });
  ['/en/customer/login', '/de/customer/create/', '/jp/customer/confirm-account'].forEach((path) => {
    assert.equal(isCustomerAuthPage(path, languages), true);
  });
  assert.equal(isCustomerAuthPage('/en/customer/account', languages), false);
  assert.equal(isCustomerAuthPage('/en/customer/login-help', languages), false);
  assert.equal(isCustomerAuthPage('/en/au/customer/login', languages, '/en/au/'), true);
});

test('preserves same-origin return paths including protected customer pages and URL state', () => {
  ['/en/machines?coffee=espresso#details', '/en/customer/account', '/de/customer/orders?id=1#order'].forEach((returnPath) => {
    const location = locationFor(`/en/customer/login?returnUrl=${encodeURIComponent(returnPath)}`);
    assert.equal(getCustomerReturnPath(location, languages), returnPath);
    assert.equal(
      withCustomerReturnUrl('/en/customer/create', location, languages),
      `/en/customer/create?returnUrl=${encodeURIComponent(returnPath)}`,
    );
  });
});

test('rejects external and auth-page returns with a warning and uses the localized home', (t) => {
  const warning = t.mock.method(console, 'warn', () => {});
  [
    'https://other.test/en/customer/account',
    '//other.test/',
    'https://[',
    '/customer/login',
    '/de/customer/create',
    '/en/customer/../customer/login/',
    '/jp/customer/forgotpassword',
  ].forEach((returnPath) => {
    const location = locationFor(`/en/customer/login?returnUrl=${encodeURIComponent(returnPath)}`);
    assert.equal(getCustomerReturnPath(location, languages), '/en/');
  });
  assert.equal(warning.mock.callCount(), 7);
  const location = locationFor('/en/au/customer/login?returnUrl=%2Fen%2Fau%2Fcustomer%2Flogin');
  assert.equal(getCustomerReturnPath(location, languages, '/en/au/'), '/en/au/');
});

test('omits redundant returnUrl parameters and defaults to the current language or market home', () => {
  assert.equal(
    withCustomerReturnUrl('/de/customer/login', locationFor('/de/customer/create'), languages),
    '/de/customer/login',
  );
  assert.equal(getCustomerReturnPath(locationFor('/jp/customer/login'), languages), '/jp/');
  assert.equal(getCustomerReturnPath(locationFor('/en/au/customer/login'), languages, '/en/au/'), '/en/au/');
});
