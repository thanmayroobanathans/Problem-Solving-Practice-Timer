// Regression tests for Google sign-in on index.html.
// Run: node --test tests/auth.test.mjs   (needs Playwright with Chromium: npm i -g playwright && npx playwright install chromium)
// External scripts (Google, CDNs) are blocked, so the tests run offline and never sign in for real.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const PAGE = process.env.PAGE_UNDER_TEST || fileURLToPath(new URL('../index.html', import.meta.url));

// Unsigned JWT-shaped token with a UTF-8 payload, like the one Google Identity Services passes in.
const b64url = s => Buffer.from(s).toString('base64url');
const token = claims => `${b64url('{"alg":"none"}')}.${b64url(JSON.stringify(claims))}.sig`;

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

async function open() {
  const page = await browser.newPage();
  const errors = [];
  const dialogs = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => { dialogs.push(d.message()); d.dismiss(); });
  await page.route(/^https?:/, r => r.abort());
  await page.goto(pathToFileURL(PAGE).href);
  return { page, errors, dialogs };
}
const visible = (page, sel) => page.$eval(sel, el => getComputedStyle(el).display !== 'none');

test('source declares questionRecords and currentUser exactly once', () => {
  const html = readFileSync(PAGE, 'utf8');
  assert.equal(html.match(/\b(let|const|var)\s+questionRecords\b/g)?.length, 1);
  assert.equal(html.match(/\b(let|const|var)\s+currentUser\b/g)?.length, 1);
});

test('page loads without script errors and the sign-in callback exists', async () => {
  const { page, errors } = await open();
  assert.deepEqual(errors, []);
  assert.equal(await page.evaluate(() => typeof handleGoogleLogin), 'function');
  assert.ok(await page.$('#authContainer .g_id_signin'), 'sign-in button sits inside #authContainer');
  assert.equal(await page.$eval('#g_id_onload', el => el.dataset.callback), 'handleGoogleLogin');
  await page.close();
});

test('valid sign-in hides the auth UI, shows the app and keeps non-ASCII names', async () => {
  const { page, errors, dialogs } = await open();
  await page.evaluate(t => handleGoogleLogin({ credential: t }), token({ email: 'a@example.com', name: 'Thanmay Rooban' + ' ரூ' }));
  assert.deepEqual(errors, []);
  assert.deepEqual(dialogs, []);
  assert.equal(await visible(page, '#authContainer'), false);
  assert.equal(await visible(page, '#main'), true);
  assert.match(await page.textContent('#greeting'), /Welcome, Thanmay Rooban ரூ!/);
  await page.close();
});

for (const [label, response] of [
  ['no response', undefined],
  ['no credential', {}],
  ['not a JWT', { credential: 'garbage' }],
  ['bad base64', { credential: 'a.!!!.c' }],
  ['payload is not JSON', { credential: `x.${b64url('nope')}.y` }],
  ['payload has no email', { credential: token({ name: 'No Email' }) }],
]) {
  test(`failed sign-in (${label}) is reported and keeps the user signed out`, async () => {
    const { page, errors, dialogs } = await open();
    await page.evaluate(r => handleGoogleLogin(r), response);
    assert.deepEqual(errors, []);
    assert.equal(dialogs.length, 1);
    assert.match(dialogs[0], /sign-in failed/i);
    assert.equal(await visible(page, '#authContainer'), true);
    assert.equal(await visible(page, '#main'), false);
    assert.equal(await page.evaluate(() => currentUser), null);
    await page.close();
  });
}

test('signed-in attempts are saved to and loaded from that user\'s storage', async () => {
  const { page, errors } = await open();
  await page.evaluate(() => localStorage.setItem('user_b@example.com', JSON.stringify([{ subject: 'Physics', solved: true, timeSpent: 5, timestamp: 't' }])));
  await page.evaluate(t => handleGoogleLogin({ credential: t }), token({ email: 'b@example.com', name: 'B' }));
  assert.equal(await page.evaluate(() => questionRecords.length), 1, 'existing history loaded');
  await page.evaluate(() => markSolved(7));
  const stored = await page.evaluate(() => ({
    user: JSON.parse(localStorage.getItem('user_b@example.com')).length,
    anon: localStorage.getItem('questionRecords'),
  }));
  assert.deepEqual(stored, { user: 2, anon: null });
  assert.deepEqual(errors, []);
  await page.evaluate(() => localStorage.clear());
  await page.close();
});

test('name-only session still works and saves to the shared key', async () => {
  const { page, errors } = await open();
  await page.fill('#userName', 'Guest');
  await page.click('text=Start Session');
  assert.equal(await visible(page, '#main'), true);
  assert.match(await page.textContent('#greeting'), /Welcome, Guest!/);
  await page.evaluate(() => markUnsolved(3));
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('questionRecords')).length), 1);
  assert.deepEqual(errors, []);
  await page.evaluate(() => localStorage.clear());
  await page.close();
});
