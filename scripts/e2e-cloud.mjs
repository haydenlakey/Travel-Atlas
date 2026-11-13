// Exercises the cloud UI against real local PostgreSQL rules, with a test Auth/HTTP transport.
// Hosted Auth delivery and Supabase Storage still require a real project smoke test.
import { PGlite } from '@electric-sql/pglite';
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import { seededData } from '../src/data/seed.ts';
const db = new PGlite();
await db.exec(readFileSync('tests/db-bootstrap.sql', 'utf8'));
await db.exec(readFileSync('supabase/migrations/0001_init.sql', 'utf8'));
await db.exec(
  "insert into public.editors values ('hayden@example.com','a'),('suzelle@example.com','b');select set_config('test.uid','11111111-1111-4111-8111-111111111111',false);select set_config('test.email','hayden@example.com',false);",
);
const initial = seededData();
initial.settings.title = 'Private test atlas';
initial.settings.isPublic = false;
await db.query('select public.save_atlas($1::jsonb,0)', [JSON.stringify(initial)]);
let queue = Promise.resolve(),
  otp = 0;
const api = createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader(
    'Access-Control-Allow-Headers',
    req.headers['access-control-request-headers'] || 'authorization,apikey,content-type,x-client-info,x-supabase-api-version',
  );
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }
  let body = '';
  for await (const b of req) body += b;
  if (req.url.startsWith('/auth/v1/otp')) {
    otp++;
    res.setHeader('Content-Type', 'application/json');
    res.end('{}');
    return;
  }
  if (req.url.startsWith('/auth/v1/logout')) {
    res.writeHead(204);
    res.end();
    return;
  }
  let claims = {};
  try {
    claims = JSON.parse(Buffer.from(String(req.headers.authorization).split('.')[1], 'base64url').toString());
  } catch {}
  const allowed = ['hayden@example.com', 'suzelle@example.com', 'stranger@example.com'].includes(claims.email);
  queue = queue
    .catch(() => {})
    .then(async () => {
      try {
        await db.exec('reset role');
        await db.query("select set_config('test.uid',$1,false),set_config('test.email',$2,false)", [
          allowed ? claims.sub : '',
          allowed ? claims.email : '',
        ]);
        await db.exec('set role ' + (allowed ? 'authenticated' : 'anon'));
        const fn = req.url.split('/').at(-1);
        let result;
        if (fn === 'read_atlas') result = await db.query('select public.read_atlas() as value');
        else if (fn === 'is_editor') result = await db.query('select public.is_editor() as value');
        else if (fn === 'save_atlas') {
          const args = JSON.parse(body);
          result = await db.query('select public.save_atlas($1::jsonb,$2) as value', [
            JSON.stringify(args.snapshot),
            args.expected_revision,
          ]);
        } else throw new Error('Unexpected test API request: ' + req.url);
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(result.rows[0].value));
      } catch (e) {
        res.writeHead(409, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ message: e.message, code: e.code || 'TEST_ERROR' }));
      }
    });
});
await new Promise((r) => api.listen(5440, '127.0.0.1', r));
const server = spawn('npm', ['run', 'dev', '--', '--host', '127.0.0.1', '--port', '5175', '--strictPort'], {
  detached: process.platform !== 'win32',
  stdio: 'pipe',
  env: { ...process.env, VITE_SUPABASE_URL: 'http://127.0.0.1:5440', VITE_SUPABASE_PUBLISHABLE_KEY: 'test-publishable' },
});
let logs = '';
server.stdout.on('data', (b) => (logs += b));
server.stderr.on('data', (b) => (logs += b));
let browser, diagnosticPage;
const url = 'http://127.0.0.1:5175';
const session = (email) => {
  const sub = email.startsWith('hayden') ? '11111111-1111-4111-8111-111111111111' : '22222222-2222-4222-8222-222222222222';
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const token = [{ alg: 'HS256', typ: 'JWT' }, { sub, email, role: 'authenticated', aud: 'authenticated', exp }, 'test-signature']
    .map((v) => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url'))
    .join('.');
  return {
    access_token: token,
    refresh_token: 'test-refresh',
    expires_in: 3600,
    expires_at: exp,
    token_type: 'bearer',
    user: { id: sub, email, aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() },
  };
};
try {
  for (let i = 0; i < 80; i++) {
    if (server.exitCode !== null) throw new Error(logs);
    try {
      if ((await fetch(url)).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
    if (i === 79) throw new Error(logs);
  }
  browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
    args: ['--no-sandbox'],
  });
  const anon = await browser.newPage({ reducedMotion: 'reduce' });
  diagnosticPage = anon;
  anon.on('pageerror', (e) => console.error('PAGE ERROR', e.message));
  anon.on('console', (m) => {
    if (m.type() === 'error') console.error('BROWSER', m.text());
  });
  anon.on('requestfailed', (r) => console.error('FAILED REQUEST', r.url(), r.failure()?.errorText));
  await anon.goto(url + '/settings');
  await anon.getByText('This atlas is private.', { exact: false }).waitFor();
  assert.equal(await anon.getByText('Private test atlas', { exact: true }).count(), 0);
  await anon.getByLabel('Email address').fill('hayden@example.com');
  await anon.getByRole('button', { name: 'Email sign-in link' }).click();
  await anon.getByText('Check your email.', { exact: false }).waitFor();
  assert.equal(otp, 1);
  const createEditor = async (email) => {
    const ctx = await browser.newContext({ reducedMotion: 'reduce' });
    await ctx.addInitScript((value) => {
      localStorage.setItem('sb-127-auth-token', JSON.stringify(value));
    }, session(email));
    const p = await ctx.newPage();
    await p.goto(url + '/settings');
    await p.getByLabel('Atlas title', { exact: true }).waitFor();
    return p;
  };
  const a = await createEditor('hayden@example.com'),
    b = await createEditor('suzelle@example.com');
  await a.getByLabel('Atlas title', { exact: true }).fill('Saved by Hayden');
  await a.waitForFunction(() =>
    Object.entries(localStorage).some(([k, v]) => k.startsWith('our-atlas:cloud:') && JSON.parse(v).pending === false),
  );
  await b.getByLabel('Atlas title', { exact: true }).fill('Conflicting edit by Suzelle');
  await b.getByRole('alert').filter({ hasText: 'shared atlas changed' }).waitFor();
  await b.reload();
  await b.getByRole('alert').filter({ hasText: 'unsynced changes' }).waitFor();
  assert.equal(await b.getByLabel('Atlas title', { exact: true }).inputValue(), 'Conflicting edit by Suzelle');
  await b.getByRole('button', { name: 'Reload shared atlas', exact: true }).click();
  await b.getByRole('button', { name: 'Discard unsynced edits & reload' }).click();
  await b.getByRole('alert').waitFor({ state: 'hidden' });
  assert.equal(await b.getByLabel('Atlas title', { exact: true }).inputValue(), 'Saved by Hayden');
  await a.getByLabel('Allow public viewing', { exact: false }).check();
  await a.waitForFunction(() =>
    Object.entries(localStorage).some(
      ([k, v]) => k.startsWith('our-atlas:cloud:') && JSON.parse(v).pending === false && JSON.parse(v).data.settings.isPublic,
    ),
  );
  await anon.reload();
  await anon.getByRole('heading', { name: 'Settings', exact: true }).waitFor();
  assert.equal(await anon.getByLabel('Atlas title', { exact: true }).isDisabled(), true);
  assert.equal(await anon.getByRole('button', { name: 'Add place', exact: true }).count(), 0);
  await a.getByRole('button', { name: 'Sign out', exact: true }).click();
  await a.getByRole('button', { name: 'Sign out', exact: true }).click();
  await a.getByLabel('Email address').waitFor();
  assert.equal(await a.getByLabel('Atlas title', { exact: true }).isDisabled(), true);
  console.log('PASS cloud UI: private gate, email request, two-editor conflict, durable unsynced recovery, public read-only and sign-out');
  console.log('Auth/HTTP is a local test transport; hosted magic links and Storage are not exercised.');
} catch (e) {
  console.error(e);
  if (diagnosticPage) console.error((await diagnosticPage.locator('body').innerText()).slice(0, 2000));
  process.exitCode = 1;
} finally {
  await browser?.close();
  if (process.platform === 'win32') server.kill('SIGTERM');
  else {
    try {
      process.kill(-server.pid, 'SIGTERM');
    } catch {}
  }
  server.stdout.destroy();
  server.stderr.destroy();
  await new Promise((r) => api.close(r));
  await db.close();
}
