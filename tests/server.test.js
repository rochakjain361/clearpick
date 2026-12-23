import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
process.env.CLEARPICK_LOG = join(mkdtempSync(join(tmpdir(), 'clearpick-')), 'decisions.json'); // never the real record
delete process.env.ANTHROPIC_API_KEY; delete process.env.CLEARPICK_PROVIDER;
const { server } = await import('../server/server.js'); let url;
before(() => new Promise(r => server.listen(0, '127.0.0.1', () => { url = `http://127.0.0.1:${server.address().port}`; r(); })));
after(() => server.close());
const post = (p, b, h = { 'content-type': 'application/json' }) => fetch(url + p, { method: 'POST', headers: h, body: typeof b === 'string' ? b : JSON.stringify(b) });
test('health says no model without a key', async () => { assert.deepEqual(await (await fetch(url + '/api/health')).json(), { model: null }); });
test('unchecked words cannot be tested', async () => { assert.equal((await post('/api/shop', { needId: 'N1', added_text: 'Best ever', order: ['P1', 'P2', 'P3', 'P4', 'P5'] })).status, 403); });
test('exaggerated words are blocked by the server without AI', async () => { const r = await (await post('/api/check', { added_text: 'zero white cast for everyone', source_id: 'D2', source_quote: '37 of 40 saw no visible white cast after 5 minutes.' })).json(); assert.equal(r.supported, false); });
test('health needs get no draft', async () => { assert.equal((await post('/api/fix', { needId: 'N5' })).status, 403); });
test('start over clears the decision record', async () => {
  const kept = await (await post('/api/decisions', { decision: 'Rejected', need: 'No white cast', words: 'x', source: 'y', test: 'not tested' })).json(); assert.equal(kept.length, 1);
  assert.equal((await post('/api/reset', {})).status, 200); assert.deepEqual(await (await fetch(url + '/api/decisions')).json(), []);
});
test('only known order outcomes are recorded', async () => {
  const b = { decision: 'Outcome', need: 'No white cast', words: 'x', source: 'y', test: 'z' };
  assert.equal((await post('/api/decisions', { ...b, reason: 'Sales tripled' })).status, 400); assert.equal((await post('/api/decisions', { ...b, reason: 'Returns rose' })).status, 200); await post('/api/reset', {});
});
test('bad input is refused', async () => {
  assert.equal((await post('/api/shop', 'nope')).status, 400); assert.equal((await post('/api/shop', '{}', { 'content-type': 'text/plain' })).status, 415);
  assert.equal((await post('/api/constructor', {})).status, 404); assert.equal((await fetch(url + '/..%2fsettings.json')).status, 404); assert.equal((await fetch(url + '/%')).status, 400);
});
