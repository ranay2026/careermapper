'use strict';
const test = require('node:test');
const assert = require('node:assert');
const f = require('../netlify/functions/linkedin-extract.js');
const SRC = 'Priya Placeholder Teacher at Sample County Schools Summary I teach math and like finding patterns in student results. Experience Sample County Schools High School Teacher August 2017 - Present I teach algebra and statistics. Top Skills Teaching Mathematics';
const ev = (o, b) => Object.assign({ httpMethod: 'POST', headers: { 'x-nf-client-connection-ip': '4.4.4.4' }, body: JSON.stringify(b || { text: SRC }) }, o);
const body = (r) => JSON.parse(r.body);
const model = (o) => { global.fetch = async () => ({ ok: true, json: async () => ({ content: [{ type: 'text', text: typeof o === 'string' ? o : JSON.stringify(o) }] }) }); };
test.beforeEach(() => { f._resetRateLimit(); process.env.ANTHROPIC_API_KEY = 'k'; });
test.afterEach(() => { delete process.env.ANTHROPIC_API_KEY; });

test('no key / method / short text / oversize', async () => {
  delete process.env.ANTHROPIC_API_KEY;
  assert.strictEqual(body(await f.handler(ev())).reason, 'no_key');
  process.env.ANTHROPIC_API_KEY = 'k';
  assert.strictEqual((await f.handler(ev({ httpMethod: 'GET' }))).statusCode, 405);
  assert.strictEqual((await f.handler(ev({}, { text: 'hi' }))).statusCode, 400);
  assert.strictEqual((await f.handler(ev({}, { text: 'x'.repeat(41000) }))).statusCode, 413);
});
test('copies grounded fields, drops invented ones', async () => {
  model({ headline: 'Teacher at Sample County Schools', about: 'I teach math and like finding patterns in student results.',
    positions: [{ title: 'High School Teacher', company: 'Sample County Schools', dates: 'August 2017 - Present', description: 'I teach algebra and statistics.' },
                { title: 'Chief Visionary Officer', company: 'Acme Rockets', dates: '2020', description: 'Led 400 engineers to Mars.' }],
    skills: ['Teaching', 'Mathematics', 'Quantum Basket Weaving'] });
  const r = body(await f.handler(ev()));
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.profile.headline, 'Teacher at Sample County Schools');
  assert.strictEqual(r.profile.positions.length, 1);
  assert.deepStrictEqual(r.profile.skills, ['Teaching', 'Mathematics']);
});
test('contact details and links stripped before sending', async () => {
  let sent; global.fetch = async (u, o) => { sent = o.body; return { ok: false }; };
  await f.handler(ev({}, { text: SRC + ' mail a@b.com www.linkedin.com/in/x (555) 010-0000' }));
  assert.ok(!sent.includes('a@b.com') && !sent.includes('linkedin.com/in') && !sent.includes('010-0000'));
});
test('year ranges survive stripping', () => {
  assert.ok(f.clean('Bachelor 2011 - 2015', 100).includes('2011 - 2015'));
});
test('bad model output -> 502', async () => {
  model('nope'); assert.strictEqual((await f.handler(ev())).statusCode, 502);
});
