import {spawn} from 'node:child_process';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
const dir = mkdtempSync(path.join(tmpdir(), 'aural-test-'));
const port = 18981;
const server = spawn(process.execPath, ['app.js'], {env: {...process.env, PORT: String(port), SQLITE_PATH: path.join(dir,'test.sqlite3'), DATABASE_URL: '', RENDER: ''}, stdio: ['ignore','pipe','pipe']});
let output = '';
server.stderr.on('data', x => output += x);
let cookie = '', csrf = '';
async function request(route, body) {
  const response = await fetch('http://127.0.0.1:' + port + route, {
    method: body ? 'POST' : 'GET', redirect: 'manual',
    headers: {...(cookie ? {cookie} : {}), ...(body ? {'content-type':'application/x-www-form-urlencoded'} : {})},
    body: body ? new URLSearchParams({...body, csrf}) : undefined
  });
  const set = response.headers.get('set-cookie');
  if (set) cookie = set.split(';')[0];
  const html = await response.text();
  const token = html.match(/name="csrf" value="([^"]+)"/);
  if (token) csrf = token[1];
  return {status: response.status, html};
}
try {
  let home;
  for (let i=0; i<60; i++) {
    try { home = await request('/'); break; } catch { await new Promise(r => setTimeout(r,250)); }
  }
  assert.equal(home?.status, 200, output);
  assert.match(home.html, /Shop all products/);
  assert.equal((await request('/cart/add', {id:'1'})).status, 302);
  assert.match((await request('/cart')).html, /Fresh Red Apple/);
  assert.equal((await request('/register', {username:'testbuyer', password:'testpass123'})).status, 302);
  assert.equal((await request('/checkout')).status, 200);
  assert.equal((await request('/checkout', {full_name:'Test Buyer', address:'Test address'})).status, 302);
  assert.match((await request('/orders')).html, /Order #/);
  console.log('Express smoke test passed.');
} finally {
  server.kill();
  await new Promise(resolve => server.once('exit',resolve));
  rmSync(dir, {recursive:true,force:true});
}
