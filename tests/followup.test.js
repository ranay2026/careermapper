'use strict';
const test = require('node:test');
const assert = require('node:assert');
const f = require('../netlify/functions/followup.js');

const ev = (o) => Object.assign({ httpMethod: 'POST', headers: { 'x-nf-client-connection-ip': '1.1.1.1' },
  body: JSON.stringify({ question: 'What did you do?', answer: 'I ran the front desk.' }) }, o);
const body = (r) => JSON.parse(r.body);

test.beforeEach(() => { f._resetRateLimit(); process.env.ANTHROPIC_API_KEY = 'test-key'; });
test.afterEach(() => { delete process.env.ANTHROPIC_API_KEY; });

test('no key -> 503 {ok:false}', async () => {
  delete process.env.ANTHROPIC_API_KEY;
  const r = await f.handler(ev());
  assert.strictEqual(r.statusCode, 503);
  assert.deepStrictEqual(body(r), { ok: false });
});

test('bad method -> 405', async () => {
  for (const m of ['GET', 'PUT', 'DELETE']) {
    assert.strictEqual((await f.handler(ev({ httpMethod: m }))).statusCode, 405);
  }
});

test('oversize body -> 413, no upstream call', async () => {
  let called = false;
  global.fetch = async () => { called = true; };
  const r = await f.handler(ev({ body: JSON.stringify({ answer: 'x'.repeat(5000) }) }));
  assert.strictEqual(r.statusCode, 413);
  assert.strictEqual(called, false);
});

test('bad JSON / missing answer -> 400', async () => {
  assert.strictEqual((await f.handler(ev({ body: 'nope' }))).statusCode, 400);
  assert.strictEqual((await f.handler(ev({ body: '{"question":"a"}' }))).statusCode, 400);
});

test('success: trims, strips contacts, sends no key in body', async () => {
  let sent;
  global.fetch = async (url, opts) => {
    sent = { url, opts, payload: JSON.parse(opts.body) };
    return { ok: true, json: async () => ({ content: [{ type: 'text', text: ' Which part was hardest? ' }] }) };
  };
  const answer = 'Email me at a@b.com or call 305-555-1234. ' + 'y'.repeat(2000);
  const r = await f.handler(ev({ body: JSON.stringify({ question: 'q'.repeat(400), answer }) }));
  assert.strictEqual(r.statusCode, 200);
  assert.deepStrictEqual(body(r), { ok: true, question: 'Which part was hardest?' });
  assert.strictEqual(sent.url, 'https://api.anthropic.com/v1/messages');
  assert.strictEqual(sent.opts.headers['x-api-key'], 'test-key');
  assert.strictEqual(sent.payload.model, 'claude-haiku-5-5');
  assert.strictEqual(sent.payload.max_tokens, 120);
  const c = sent.payload.messages[0].content;
  assert.ok(!c.includes('a@b.com') && !c.includes('555-1234'));
  assert.ok(c.includes('<question>' + 'q'.repeat(300) + '</question>'));
  assert.ok(!c.includes('q'.repeat(301)));
  assert.ok(!c.includes('y'.repeat(1501)));
  assert.ok(!sent.opts.body.includes('test-key'));
});

test('upstream failure / throw / empty -> {ok:false}, no details', async () => {
  global.fetch = async () => ({ ok: false, status: 500, json: async () => ({ error: 'secret detail' }) });
  let r = await f.handler(ev());
  assert.strictEqual(r.statusCode, 502);
  assert.deepStrictEqual(body(r), { ok: false });
  global.fetch = async () => { throw new Error('boom secret'); };
  r = await f.handler(ev());
  assert.deepStrictEqual(body(r), { ok: false });
  assert.ok(!r.body.includes('secret'));
  global.fetch = async () => ({ ok: true, json: async () => ({ content: [] }) });
  assert.deepStrictEqual(body(await f.handler(ev())), { ok: false });
});

test('rate limit: 11th request in a minute -> 429; other IP unaffected', async () => {
  global.fetch = async () => ({ ok: true, json: async () => ({ content: [{ type: 'text', text: 'Why?' }] }) });
  for (let i = 0; i < 10; i++) assert.strictEqual((await f.handler(ev())).statusCode, 200);
  assert.strictEqual((await f.handler(ev())).statusCode, 429);
  const other = ev({ headers: { 'x-nf-client-connection-ip': '2.2.2.2' } });
  assert.strictEqual((await f.handler(other)).statusCode, 200);
});
