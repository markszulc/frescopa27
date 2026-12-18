/* eslint-env node */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { test } from 'node:test';

const run = promisify(execFile);
const chrome = process.env.CHROME_BIN || (process.platform === 'darwin'
  ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');
const files = new Map([
  ['/overview.js', new URL('../../blocks/customer-overview/customer-overview.js', import.meta.url)],
  ['/refill.js', new URL('../../blocks/smart-refill/smart-refill.js', import.meta.url)],
  ['/navigation.js', new URL('../../blocks/product-jumpnav/product-jumpnav.js', import.meta.url)],
  ['/fixture.html', new URL('../../drafts/en/customer/account.plain.html', import.meta.url)],
]);

const browserTest = `
  import overview from '/overview.js';
  import refill from '/refill.js';
  import navigation from '/navigation.js';
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  const element = (html) => {
    const root = document.createElement('div');
    root.innerHTML = html;
    return root.firstElementChild;
  };
  const warnings = [];
  console.warn = (message) => warnings.push(message);
  try {
    const html = await (await fetch('/fixture.html')).text();
    const fixture = new DOMParser().parseFromString(html, 'text/html');
    const block = fixture.querySelector('.customer-overview');
    const greeting = block.querySelector('h1');
    const member = [...block.querySelectorAll('p')]
      .find(p => p.textContent.includes('Member since'));
    overview(block);
    check(block.querySelector('h1') === greeting && member.isConnected,
      'Overview must retain authored greeting/member nodes for personalization');
    const progress = block.querySelector('progress');
    check(progress.value === 2480 && progress.max === 3000, 'Points progress bounds');
    check(progress.getAttribute('aria-label') === '2,480 points', 'Authored progress label');
    check(member.textContent.includes('{name}'), 'Name placeholder survives decoration');

    const pointCases = [
      ['0', '3000', true], ['3000', '3000', true],
      ['-1', '3000', false], ['3001', '3000', false],
      ['0', '0', false], ['', '3000', false], ['2,480', '3000', false],
      ['Infinity', '3000', false],
    ];
    for (const inline of [false, true]) {
      for (const [current, target, valid] of pointCases) {
        const sample = element(inline
          ? '<div><div><div>Welcome</div><div><h2>Points</h2><p>Member details</p>'
            + '<p>' + current + '</p><p>' + target + '</p></div></div></div>'
          : '<div><div><div>Welcome</div><div><h2>Points</h2></div></div>'
            + '<div><div>' + current + '</div><div>' + target + '</div></div></div>');
        const values = inline ? [...sample.firstElementChild.lastElementChild.children].slice(-2)
          : [sample.lastElementChild];
        const before = warnings.length;
        overview(sample);
        const rendered = sample.querySelector('progress');
        check(!!rendered === valid, 'Progress validity: ' + current + '/' + target + ', inline=' + inline);
        check(!valid || (rendered.value === Number(current) && rendered.max === Number(target)
          && values.every(value => !sample.contains(value))), 'Valid values become progress, not visible numbers');
        check(valid || (values.every(value => sample.contains(value)) && warnings.length === before + 1),
          'Invalid progress must preserve source and warn');
      }
    }
    const noProgress = element('<div><div><div>Hello</div><div><h2>Points</h2>'
      + '<p>520 points to Platinum</p><p>Member since Oct 2025</p></div></div></div>');
    const before = warnings.length;
    overview(noProgress);
    check(!noProgress.querySelector('progress') && warnings.length === before
      && noProgress.querySelectorAll('p').length === 2, 'Ordinary card copy must not be consumed as progress');
    overview(element('<div></div>'));
    overview(element('<div><div><div><h1>Greeting only</h1></div></div></div>'));

    const refillBlock = fixture.querySelector('.smart-refill');
    const heading = refillBlock.querySelector('h2');
    const action = refillBlock.querySelector('a');
    refill(refillBlock);
    check(refillBlock.querySelector('h2') === heading
      && refillBlock.querySelector('a') === action, 'Refill must preserve copy and action links');
    check(refillBlock.querySelector('meter').value === 64, 'Bean level from authored data');
    check(refillBlock.querySelector('meter').getAttribute('aria-label') === 'Bean level',
      'Localized meter label');
    check(refillBlock.querySelectorAll('ol > li').length === 3, 'Ordered authored timeline');
    for (const [value, valid] of [['0', true], ['100', true], ['-1', false], ['101', false], ['bad', false]]) {
      const sample = element('<div><div><div><p>Refill</p></div></div>'
        + '<div><div>Beans remaining</div><div>' + value + '</div></div></div>');
      const row = sample.lastElementChild;
      const before = warnings.length;
      refill(sample);
      const meter = sample.querySelector('meter');
      check(!!meter === valid && (!valid || meter.value === Number(value)), 'Meter bounds: ' + value);
      check(valid || (sample.contains(row) && warnings.length === before + 1),
        'Invalid meter must preserve source and warn');
    }
    refill(element('<div></div>'));
    refill(element('<div><div><div><h2>Copy without a meter</h2></div></div></div>'));

    const nav = fixture.querySelector('.product-jumpnav');
    navigation(nav);
    check(nav.querySelector('nav').getAttribute('aria-label') === 'Customer area', 'Authorable nav label');
    check(nav.querySelectorAll('[aria-current="page"]').length === 1
      && nav.querySelector('[aria-current]').textContent === 'Overview', 'Only current customer page marked');
    const source = '<div><div><div>Account navigation</div><div>'
      + '<a href="/en/customer/account/?q=1">Current</a>'
      + '<a href="/en/customer/orders">Orders</a>'
      + '<a href="https://example.com/en/customer/account">External</a>'
      + '</div></div></div>';
    const customer = element(source);
    customer.className = 'product-jumpnav customer';
    navigation(customer);
    check(customer.querySelectorAll('[aria-current]').length === 1,
      'Normalize trailing slash/query without matching external or different pages');
    const product = element(source);
    navigation(product);
    check(!product.querySelector('[aria-current]')
      && product.querySelector('nav').getAttribute('aria-label') === 'Jump to a section',
    'Existing product navigation behavior unchanged');
    document.documentElement.dataset.result = 'passed';
    document.getElementById('results').textContent =
      'PASS: authored DOM preservation, progress/meter bounds, optional fields, timelines, customer navigation and product-nav regression';
  } catch (error) {
    document.documentElement.dataset.result = 'failed';
    document.getElementById('results').textContent = error.stack;
  }
`;

test('customer account block contracts in a real browser DOM', async (t) => {
  const server = createServer(async (req, res) => {
    if (req.url === '/en/customer/account') {
      res.setHeader('Content-Type', 'text/html');
      res.end(`<!doctype html><html lang="en"><body><pre id="results">Starting</pre><script type="module">${browserTest}</script></body></html>`);
      return;
    }
    const file = files.get(req.url);
    if (!file) {
      res.writeHead(404).end();
      return;
    }
    try {
      res.setHeader('Content-Type', req.url.endsWith('.js') ? 'text/javascript' : 'text/html');
      res.end(await readFile(file));
    } catch (error) {
      res.writeHead(500).end(error.message);
    }
  });
  const profile = await mkdtemp(join(tmpdir(), 'frescopa-account-checks-'));
  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
    const { stdout, stderr } = await run(chrome, [
      '--headless', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
      '--disable-background-networking', '--disable-extensions', '--no-proxy-server',
      `--user-data-dir=${profile}`, '--dump-dom', '--virtual-time-budget=10000',
      `http://127.0.0.1:${server.address().port}/en/customer/account`,
    ], { timeout: 30000, maxBuffer: 1024 * 1024 });
    const result = stdout.match(/<pre id="results">([\s\S]*?)<\/pre>/)?.[1];
    assert.ok(result, `Browser did not report a result.\n${stderr}`);
    assert.match(stdout, /data-result="passed"/, result);
    t.diagnostic(result);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => { server.close(resolve); });
    await rm(profile, { recursive: true, force: true });
  }
});
