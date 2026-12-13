'use strict';
const test = require('node:test');
const assert = require('node:assert');
const f = require('../netlify/functions/reword.js');
const P = { role: 'Front desk assistant', example: 'What I did: trained 2 new hires.\nResult: wait fell to 5 minutes.', wish: '' };
const ev = (o, b) => Object.assign({ httpMethod: 'POST', headers: { 'x-nf-client-connection-ip': '3.3.3.3' }, body: JSON.stringify(b || P) }, o);
const body = (r) => JSON.parse(r.body);
const model = (o) => { global.fetch = async () => ({ ok: true, json: async () => ({ content: [{ type: 'text', text: typeof o === 'string' ? o : JSON.stringify(o) }] }) }); };
test.beforeEach(() => { f._resetRateLimit(); process.env.ANTHROPIC_API_KEY = 'k'; });
test.afterEach(() => { delete process.env.ANTHROPIC_API_KEY; });

test('no key -> 503 no_key', async () => {
  delete process.env.ANTHROPIC_API_KEY;
  const r = await f.handler(ev()); assert.strictEqual(r.statusCode, 503); assert.strictEqual(body(r).reason, 'no_key');
});
test('method / json / empty example / oversize', async () => {
  assert.strictEqual((await f.handler(ev({ httpMethod: 'GET' }))).statusCode, 405);
  assert.strictEqual((await f.handler(ev({ body: 'x' }))).statusCode, 400);
  assert.strictEqual((await f.handler(ev({}, { example: ' ' }))).statusCode, 400);
  assert.strictEqual((await f.handler(ev({}, { example: 'x'.repeat(7000) }))).statusCode, 413);
});
test('good draft passes with note', async () => {
  model({ draft: 'Trained 2 new hires; wait time fell to 5 minutes.', note: 'Tightened.' });
  const r = body(await f.handler(ev())); assert.strictEqual(r.ok, true); assert.ok(r.draft.includes('2 new hires')); assert.strictEqual(r.note, 'Tightened.');
});
test('invented number is blocked', async () => {
  model({ draft: 'Trained 12 new hires.', note: '' });
  const r = body(await f.handler(ev())); assert.strictEqual(r.blocked, true); assert.strictEqual(r.draft, undefined);
});
test('non-JSON model output -> 502', async () => {
  model('Sure! here you go');
  assert.strictEqual((await f.handler(ev())).statusCode, 502);
});
test('contact details stripped before sending', async () => {
  let sent; global.fetch = async (u, o) => { sent = o.body; return { ok: false }; };
  await f.handler(ev({}, { example: 'call 305-555-1234 or a@b.com' }));
  assert.ok(!sent.includes('555-1234') && !sent.includes('a@b.com'));
});
