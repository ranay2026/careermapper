'use strict';
const test = require('node:test');
const assert = require('node:assert');
const f = require('../netlify/functions/interviewer.js');

const payload = (o) => Object.assign({
  part: 'Part B: what you did', message: 'I answered phones and trained 2 new hires.',
  questions: [{ key: 'week', text: 'What did a normal week look like?', answer: '' },
              { key: 'ex_my_part', text: 'What did you do personally?', answer: '' }],
  history: []
}, o || {});
const ev = (o, body) => Object.assign({ httpMethod: 'POST', headers: { 'x-nf-client-connection-ip': '2.2.2.2' }, body: JSON.stringify(body || payload()) }, o);
const body = (r) => JSON.parse(r.body);
const model = (obj) => { global.fetch = async () => ({ ok: true, json: async () => ({ content: [{ type: 'text', text: typeof obj === 'string' ? obj : JSON.stringify(obj) }] }) }); };

test.beforeEach(() => { f._resetRateLimit(); process.env.ANTHROPIC_API_KEY = 'test-key'; });
test.afterEach(() => { delete process.env.ANTHROPIC_API_KEY; });

test('no key -> 503 with reason no_key', async () => {
  delete process.env.ANTHROPIC_API_KEY;
  const r = await f.handler(ev());
  assert.strictEqual(r.statusCode, 503);
  assert.strictEqual(body(r).reason, 'no_key');
});
test('method, bad json, empty message, no questions', async () => {
  assert.strictEqual((await f.handler(ev({ httpMethod: 'GET' }))).statusCode, 405);
  assert.strictEqual((await f.handler(ev({ body: 'nope' }))).statusCode, 400);
  assert.strictEqual((await f.handler(ev({}, payload({ message: '  ' })))).statusCode, 400);
  assert.strictEqual((await f.handler(ev({}, payload({ questions: [] })))).statusCode, 400);
});
test('oversize body -> 413, no upstream call', async () => {
  let called = false; global.fetch = async () => { called = true; };
  const r = await f.handler(ev({}, payload({ message: 'x'.repeat(15000) })));
  assert.strictEqual(r.statusCode, 413); assert.strictEqual(called, false);
});
test('success keeps a grounded proposal; key never in request body', async () => {
  let sent;
  global.fetch = async (u, o) => { sent = o; return { ok: true, json: async () => ({ content: [{ type: 'text', text: JSON.stringify({ reply: 'Thanks.', proposals: [{ key: 'ex_my_part', text: 'I trained 2 new hires.' }] }) }] }) }; };
  const r = await f.handler(ev());
  assert.strictEqual(r.statusCode, 200);
  assert.deepStrictEqual(body(r).proposals, [{ key: 'ex_my_part', text: 'I trained 2 new hires.' }]);
  assert.ok(!sent.body.includes('test-key')); assert.strictEqual(sent.headers['x-api-key'], 'test-key');
});
test('drops proposals with invented numbers or unknown keys', async () => {
  model({ reply: 'ok', proposals: [{ key: 'ex_my_part', text: 'I trained 5 new hires.' }, { key: 'evil', text: 'x' }, { key: 'week', text: 'I answered phones.' }] });
  const r = body(await f.handler(ev()));
  assert.deepStrictEqual(r.proposals, [{ key: 'week', text: 'I answered phones.' }]);
});
test('numbers already typed in a box count as grounded', () => {
  const p = f.checkProposals([{ key: 'a', text: 'Saved 40 hours' }], new Set(['a']), 'typed: 40 hours');
  assert.strictEqual(p.length, 1);
});
test('non-JSON model text becomes a plain reply with no proposals', async () => {
  model('What does "normal" mean here? Try a typical Tuesday.');
  const r = body(await f.handler(ev()));
  assert.strictEqual(r.ok, true); assert.deepStrictEqual(r.proposals, []); assert.ok(r.reply.startsWith('What does'));
});
test('fenced JSON is parsed', async () => {
  model('```json\n{"reply":"Hi","proposals":[]}\n```');
  assert.strictEqual(body(await f.handler(ev())).reply, 'Hi');
});
test('upstream failure -> 502; contact details stripped before sending', async () => {
  let sent; global.fetch = async (u, o) => { sent = o.body; return { ok: false }; };
  const r = await f.handler(ev({}, payload({ message: 'mail me at a@b.com or 305-555-1234' })));
  assert.strictEqual(r.statusCode, 502);
  assert.ok(!sent.includes('a@b.com') && !sent.includes('555-1234'));
});
test('rate limit', async () => {
  model({ reply: 'ok', proposals: [] });
  let last; for (let i = 0; i < 13; i++) last = await f.handler(ev());
  assert.strictEqual(last.statusCode, 429);
});
