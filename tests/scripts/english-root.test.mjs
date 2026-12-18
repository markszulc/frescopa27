import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  getLanguage, getLanguageHref, parseLanguageRows,
} from '../../scripts/languages.js';
import { loadNavigation } from '../../blocks/header/navigation.js';
import { loadLocalizedFragment } from '../../blocks/fragment/localized-fragment.js';

const rows = [
  {
    Locale: 'en', Path: '/en/', Code: 'en', Label: 'English', Tagline: 'Coffee first.',
  },
  {
    Locale: 'en', Path: '/de/', Code: 'de', Label: 'German', Tagline: 'Erst Kaffee.',
  },
];
const languages = parseLanguageRows(rows);
const locationFor = (path) => new URL(path, 'https://frescopa.coffee');

test('accepts English in /en and retains legacy root-based language sheets', () => {
  assert.equal(getLanguage('/en/', languages).code, 'en');
  assert.equal(getLanguage('/de/machines', languages).code, 'de');
  assert.equal(getLanguage('/unknown', languages).code, 'en');
  const legacy = parseLanguageRows([{ ...rows[0], Path: '/' }, rows[1]]);
  assert.equal(getLanguage('/machines', legacy).prefix, '');
  assert.throws(() => parseLanguageRows([rows[1]]), /requires an English row/);
  assert.throws(
    () => parseLanguageRows([rows[0], { ...rows[1], Path: '/' }]),
    /Path \/ must be English/,
  );
});

test('switches languages with an English folder without truncating unprefixed paths', () => {
  assert.equal(getLanguageHref(languages[0], locationFor('/de/machines?q=1#details'), languages), '/en/machines?q=1#details');
  assert.equal(getLanguageHref(languages[1], locationFor('/en/machines?q=1#details'), languages), '/de/machines?q=1#details');
  assert.equal(getLanguageHref(languages[1], locationFor('/machines'), languages), '/de/machines');
  assert.equal(getLanguageHref(languages[0], locationFor('/en'), languages), '/en/');
  assert.equal(getLanguageHref(languages[0], locationFor('/'), languages), '/en/');
});

test('loads shared English navigation and footer on /en home and deep pages', async () => {
  const fragment = {};
  await Promise.all(['/en', '/en/', '/en/machines/atelier'].map(async (pathname) => {
    const location = locationFor(pathname);
    await Promise.all(['', '/fragments/nav'].map(async (metadata) => {
      const requests = [];
      const result = await loadNavigation(metadata, location, async (path) => {
        requests.push(path);
        return fragment;
      }, languages);
      assert.deepEqual(requests, ['/fragments/nav']);
      assert.deepEqual(result, { fragment, path: '/fragments/nav' });
    }));
    await Promise.all(['', '/fragments/footer'].map(async (metadata) => {
      const requests = [];
      const result = await loadLocalizedFragment('/fragments/footer', metadata, location, async (path) => {
        requests.push(path);
        return fragment;
      }, 'Footer', languages);
      assert.deepEqual(requests, ['/fragments/footer']);
      assert.deepEqual(result, { fragment, path: '/fragments/footer' });
    }));
  }));
});

test('preserves translated fragments, English fallback, and explicit metadata', async (t) => {
  const warning = t.mock.method(console, 'warn', () => {});
  const fragment = {};
  const requests = [];
  const result = await loadNavigation('', locationFor('/de/'), async (path) => {
    requests.push(path);
    return path === '/fragments/nav' ? fragment : null;
  }, languages);
  assert.deepEqual(requests, ['/de/fragments/nav', '/fragments/nav']);
  assert.equal(result.fragment, fragment);
  assert.equal(warning.mock.callCount(), 1);
  const custom = await loadNavigation('/en/fragments/custom-nav', locationFor('/en/'), async (path) => {
    assert.equal(path, '/en/fragments/custom-nav');
    return fragment;
  }, languages);
  assert.equal(custom.path, '/en/fragments/custom-nav');
});
