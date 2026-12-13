// Run: node site/tests/core.test.js   (from the repo root; no packages needed)
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const CM = require(path.join(__dirname, '..', 'js', 'core.js'));
const DATA = path.join(__dirname, '..', 'data');
let pass = 0, failed = 0;
function t(name, fn) {
  try { const r = fn(); if (r && r.then) return r.then(() => { pass++; }, e => { failed++; console.log('FAIL', name, '\n  ', e.message); }); pass++; }
  catch (e) { failed++; console.log('FAIL', name, '\n  ', e.message); }
}
function memBackend(opts) {
  const m = {}; opts = opts || {};
  return { getItem: k => (k in m ? m[k] : null), setItem(k, v) { if (opts.full) throw new Error('quota'); m[k] = String(v); }, removeItem: k => { delete m[k]; }, _m: m };
}
const files = {};
CM.DATA_FILES.required.concat(CM.DATA_FILES.optional).forEach(f => { files[f] = fs.readFileSync(path.join(DATA, f), 'utf8'); });
const built = CM.buildData(files);
const data = built.data;

(async () => {
  const S15 = new Set(data.occupations.slice(0, 15).map(o => o.soc));
  await t('data builds, 750 occupations (original 15 first), rpp and baseline', () => {
    assert(built.ok, built.errors.join(';'));
    assert.strictEqual(data.occupations.length, 750);
    assert.deepStrictEqual(data.occupations.slice(0, 5).map(o => o.soc), ['11-3111', '11-3121', '13-1071', '13-1141', '13-1151']);
    assert.strictEqual(data.rpp, 112.317); assert.strictEqual(data.baseline, 3.5);
    assert.strictEqual(data.skillNames.length, 17);
    assert.deepStrictEqual(data.skillNames.slice().sort(), CM.SKILL_NAMES.slice().sort());
    data.occupations.forEach(o => assert.strictEqual(o.top3.length, 3));
  });
  await t('T42 adjusted pay reference values', () => {
    const ref = { '11-3111': [149230, 132865], '11-3121': [149280, 132910], '13-1071': [75940, 67612], '13-1141': [78210, 69633], '13-1151': [69280, 61683], '13-1082': [102320, 91099], '13-1111': [101860, 90690], '13-1161': [78760, 70123], '15-2031': [88940, 79187], '15-2051': [120230, 107045], '15-1232': [61860, 55076], '41-3091': [69990, 62315], '43-1011': [69500, 61878], '43-4051': [44770, 39860], '43-6014': [47540, 42327] };
    Object.keys(ref).forEach(s => { assert.strictEqual(data.bySoc[s].medianPay, ref[s][0], s); assert.strictEqual(data.bySoc[s].adjustedPay, ref[s][1], s); });
  });
  await t('adjustedPay edge cases', () => {
    assert.strictEqual(CM.calc.adjustedPay('', 112.317), null);
    assert.strictEqual(CM.calc.adjustedPay(100000, ''), null);
    assert.strictEqual(CM.calc.adjustedPay('abc', 100), null);
    assert.strictEqual(CM.calc.adjustedPay(100000, 0), null);
    assert.strictEqual(CM.calc.adjustedPay(0, 100), 0);
    assert.strictEqual(CM.calc.adjustedPay(100, 100), 100);
    assert.strictEqual(CM.calc.adjustedPay(100.5, 100), 101);
  });
  await t('isGrowing strict above 3.5; 9 growing, 6 not', () => {
    assert.strictEqual(CM.calc.isGrowing(3.5, 3.5), false);
    assert.strictEqual(CM.calc.isGrowing(3.6, 3.5), true);
    assert.strictEqual(CM.calc.isGrowing(3.6), true);
    assert.strictEqual(CM.calc.isGrowing('', 3.5), null);
    assert.strictEqual(CM.calc.isGrowing(5, ''), null);
    assert.strictEqual(CM.calc.isGrowing(0, -1), true);
    assert.strictEqual(data.occupations.filter(o => S15.has(o.soc) && o.growing === true).length, 9);
    assert.strictEqual(data.occupations.filter(o => S15.has(o.soc) && o.growing === false).length, 6);
  });
  await t('where used counts match data-model oddity 4', () => {
    const exp = { 'Adaptability': 13, 'Writing and reading': 12, 'Leadership': 3, 'Detail oriented': 3, 'Problem solving and decision making': 3, 'Computers and information technology': 3, 'Critical and analytical thinking': 2, 'Mathematics': 2, 'Customer service': 2, 'Interpersonal': 1, 'Speaking and listening': 1, 'Science': 0, 'Fine motor': 0, 'Mechanical': 0, 'Creativity and innovation': 0, 'Project management': 0, 'Physical strength and stamina': 0 };
    Object.keys(exp).forEach(s => {
      const w = CM.calc.whereUsed(s, data);
      assert.strictEqual(w.socs.filter(c => S15.has(c)).length, exp[s], s); assert.strictEqual(w.socs.length, w.count);
      assert.strictEqual(Object.values(w.labelCounts).reduce((a, b) => a + b, 0), w.count);
      const cats = w.socs.filter(c => S15.has(c)).map(c => data.bySoc[c].exposure);
      assert(cats.every(c => CM.EXPOSURE_CATEGORIES.includes(c)), s);
      assert.strictEqual(Object.values(w.exposureCounts).reduce((a, b) => a + b, 0), w.socs.filter(c => data.bySoc[c].exposure).length);
    });
  });
  await t('exposure: category when present, Not available when blank or unknown (T33, T35)', () => {
    assert.strictEqual(CM.labels.exposure(data, '13-1071'), 'Very high');
    assert.strictEqual(CM.labels.exposure(data, '99-9999'), 'Not available');
    assert.strictEqual(CM.labels.exposure(null, '13-1071'), 'Not available');
    assert.strictEqual(data.occupations.filter(o => S15.has(o.soc) && o.exposure === null).length, 0);
    assert.strictEqual(data.occupations.filter(o => !S15.has(o.soc) && o.exposure === null).length, 0);
    assert.deepStrictEqual(Object.keys(data.occupations.reduce((a, o) => (a[o.exposure] = 1, a), {})).sort(), ['High', 'Low', 'Moderate', 'Very high']);
    assert.strictEqual(CM.util.exposureCategory(' very HIGH '), 'Very high');
    ['', null, undefined, 'Severe', 'Safe', '7'].forEach(v => assert.strictEqual(CM.util.exposureCategory(v), null));
    const csv = files['ai-exposure-outlook.csv'].split('\n');
    const cols = csv[0].split(','); const ix = cols.indexOf('ai_exposure');
    const mk = v => { const rows = csv.slice(); const c = rows[1].split(','); c[ix] = v; rows[1] = c.join(','); const f = Object.assign({}, files); f['ai-exposure-outlook.csv'] = rows.join('\n'); return CM.buildData(f).data; };
    const soc = csv[1].split(',')[0];
    assert.strictEqual(CM.labels.exposure(mk(''), soc), 'Not available');
    assert.strictEqual(CM.labels.exposure(mk('Severe'), soc), 'Not available');
    assert.strictEqual(CM.labels.exposure(mk('Low'), soc), 'Low');
    assert(/relative to other occupations/.test(CM.NOTES.BLS_EXPOSURE));
    assert(/never combined/.test(CM.NOTES.AEI_2026));
  });
  await t('labels: exact text, not available, task list, aei', () => {
    const l = CM.labels.aiLabel(data, '11-3111');
    assert.strictEqual(l.label, 'Augment'); assert.strictEqual(l.automationShare, 0.31);
    const blank = CM.labels.aiLabel(data, '13-1082');
    assert.strictEqual(blank.label, 'Not enough data'); assert.strictEqual(blank.automationShare, null);
    assert.strictEqual(CM.labels.aiLabel(data, '99-9999').label, 'Not available');
    const tl = CM.labels.taskList(data, '11-3111');
    assert.strictEqual(Object.keys(tl).length, 4);
    const a = CM.labels.aeiContext(data, '13-1151');
    assert(Math.abs(a.automationPct + a.augmentationPct - 100.74) < 1e-9); assert.strictEqual(a.estimated, true); assert.strictEqual(a.geography, 'global');
    assert.strictEqual(CM.labels.aeiContext(data, '99-9999'), null);
    assert.strictEqual(CM.labels.exposure(data, '11-3111'), 'High');
  });
  await t('parseCSV quotes, CRLF, BOM, short rows', () => {
    const r = CM.parseCSV('﻿a,b,c\r\n1,"x, ""y""",3\r\n\r\n4,5\r\n');
    assert.strictEqual(r.length, 2); assert.strictEqual(r[0].b, 'x, "y"'); assert.strictEqual(r[1].c, '');
    assert.deepStrictEqual(CM.parseCSV(''), []); assert.deepStrictEqual(CM.parseCSV(null), []);
  });
  await t('buildData missing file gives plain error', () => {
    const f = Object.assign({}, files); delete f['bls-skills.csv'];
    const b = CM.buildData(f);
    assert.strictEqual(b.ok, false); assert(/bls-skills\.csv could not be loaded/.test(b.errors[0]));
    const f2 = Object.assign({}, files); delete f2['ai-task-detail.csv'];
    assert(CM.buildData(f2).ok);
  });
  await t('loadData with failing fetch never rejects', async () => {
    const r = await CM.loadData('data/', () => Promise.reject(new Error('net')));
    assert.strictEqual(r.ok, false); assert(r.errors.length >= 8);
    const ok = await CM.loadData('x', u => Promise.resolve({ ok: true, text: () => Promise.resolve(files[u.split('/').pop()]) }));
    assert.strictEqual(ok.ok, true);
    const r404 = await CM.loadData('data', () => Promise.resolve({ ok: false }));
    assert.strictEqual(r404.ok, false);
  });

  // ---- record + matching
  function sampleRecord() {
    let r = CM.record.newRecord('Test Person');
    let a = CM.record.addJob(r, { title: 'Clerk', employer: 'Example Co', start: '2020-01', end: 'present', mode: 'full' }); r = a.record;
    const e = CM.record.addExample(r, a.id, { problem: 'p', my_part: 'I trained four cashiers', result: 'faster lines' }); r = e.record;
    return { r, job: a.id, ex: e.id };
  }
  await t('addJob, addExample ids unique, requires content', () => {
    let { r, job } = sampleRecord();
    const j2 = CM.record.addJob(r, { title: 'Second' }); assert.strictEqual(j2.id, 'job2');
    const e2 = CM.record.addExample(j2.record, job, { my_part: 'x' }); assert.strictEqual(e2.id, 'ex2');
    assert.strictEqual(CM.record.addExample(r, job, {}).ok, false);
    assert.strictEqual(CM.record.addJob(r, { title: '  ' }).ok, false);
    assert.strictEqual(CM.record.addExample(r, 'nope', { my_part: 'x' }).ok, false);
  });
  await t('input record not mutated', () => {
    const { r, job, ex } = sampleRecord(); const snap = JSON.stringify(r);
    CM.record.addSkillEvidence(r, { name: 'Leadership', source: 'example', jobId: job, exampleId: ex, quote: 'q' });
    CM.record.confirmJob(r, job); CM.record.markGap(r, 'Mathematics');
    assert.strictEqual(JSON.stringify(r), snap);
  });
  await t('skill needs evidence; dedupe per example; level suggestion', () => {
    let { r, job, ex } = sampleRecord();
    assert.strictEqual(CM.record.addSkillEvidence(r, { name: 'Leadership', source: 'self', jobId: job, quote: '' }).ok, false);
    assert.strictEqual(CM.record.addSkillEvidence(r, { name: 'Leadership', source: 'example', jobId: job, exampleId: 'zzz', quote: 'q' }).ok, false);
    let a = CM.record.addSkillEvidence(r, { name: 'Leadership', source: 'example', jobId: job, exampleId: ex, quote: 'I trained four cashiers' });
    assert(a.ok && a.added); r = a.record;
    assert.strictEqual(r.skills[0].level, 3); assert.strictEqual(r.skills[0].confirmed, false);
    const dup = CM.record.addSkillEvidence(r, { name: 'Leadership', source: 'example', jobId: job, exampleId: ex, quote: 'trained trained trained' });
    assert.strictEqual(dup.added, false); assert.strictEqual(dup.record.skills[0].evidence.length, 1);
    assert.strictEqual(CM.calc.countExamples(dup.record.skills[0]), 1);
    // resume only -> level 0
    const rs = CM.record.addSkillEvidence(CM.record.newRecord('x'), { name: 'Mathematics', source: 'resume', quote: 'Budgeting' });
    assert.strictEqual(rs.record.skills[0].level, 0);
    const sf = CM.record.addSkillEvidence(sampleRecord().r, { name: 'Mathematics', source: 'self', jobId: 'job1', quote: 'I did budgets' });
    assert.strictEqual(sf.record.skills[0].level, 1);
  });
  await t('matching: Shown / Partly / Gap / Not asked; counts add to 3', () => {
    let { r, job, ex } = sampleRecord();
    r = CM.record.addSkillEvidence(r, { name: 'Leadership', source: 'example', jobId: job, exampleId: ex, quote: 'q' }).record;
    assert.strictEqual(CM.calc.skillLabel(r, 'Leadership'), 'Partly shown'); // not confirmed
    r = CM.record.setSkillLevel(r, 'Leadership', 3).record;
    assert.strictEqual(CM.calc.skillLabel(r, 'Leadership'), 'Shown');
    assert.strictEqual(CM.calc.skillLabel(r, 'Mathematics'), 'Not asked');
    r = CM.record.skipGap(r, 'Mathematics').record;
    assert.strictEqual(CM.calc.skillLabel(r, 'Mathematics'), 'Not asked');
    r = CM.record.markGap(r, 'Mathematics').record;
    assert.strictEqual(CM.calc.skillLabel(r, 'Mathematics'), 'Gap');
    assert.strictEqual(CM.record.skipGap(r, 'Mathematics').record.skill_checks[0].answer, 'does not have');
    // evidence outranks a gap answer
    let r2 = CM.record.addSkillEvidence(r, { name: 'Mathematics', source: 'self', jobId: job, quote: 'budgets' }).record;
    assert.strictEqual(CM.calc.skillLabel(r2, 'Mathematics'), 'Partly shown');
    r = CM.record.undoGap(r, 'Mathematics').record;
    assert.strictEqual(CM.calc.skillLabel(r, 'Mathematics'), 'Not asked');
    r = CM.record.markGap(r, 'Mathematics').record;
    const m = CM.calc.matchTop3(r, ['Leadership', 'Mathematics', 'Adaptability']);
    assert.deepStrictEqual(m.counts, { shown: 1, partly: 0, gap: 1, not_asked: 1 });
    assert.strictEqual(m.items.length, 3);
    data.occupations.forEach(o => { const c = CM.calc.matchAll(r, data)[o.soc].counts; assert.strictEqual(c.shown + c.partly + c.gap + c.not_asked, 3); });
    // Not-workplace context cannot be Shown
    let r3 = CM.record.addSkillEvidence(sampleRecord().r, { name: 'Leadership', source: 'self', jobId: 'job1', quote: 'q', context: 'formal training', level: 3, confirmed: true }).record;
    assert.strictEqual(CM.calc.skillLabel(r3, 'Leadership'), 'Partly shown');
    assert.strictEqual(CM.calc.matchTop3(CM.record.newRecord('e'), ['A', 'B', 'C']).hasSkills, false);
  });
  await t('reject and restore; all rejected leaves the map; activity log', () => {
    let { r, job, ex } = sampleRecord();
    r = CM.record.addSkillEvidence(r, { name: 'Leadership', source: 'example', jobId: job, exampleId: ex, quote: 'q' }).record;
    r = CM.record.rejectEvidence(r, 'Leadership', 0).record;
    assert.strictEqual(CM.calc.skillsOnMap(r).length, 0);
    assert.strictEqual(r.activity[0].action, 'Skill tag rejected: Leadership');
    assert.strictEqual(CM.record.rejectEvidence(r, 'Leadership', 0).ok, false);
    assert.strictEqual(CM.calc.skillLabel(r, 'Leadership'), 'Not asked');
    r = CM.record.restoreEvidence(r, 'Leadership', 0).record;
    assert.strictEqual(CM.calc.skillsOnMap(r).length, 1);
    assert.strictEqual(r.activity[0].action, 'Skill tag restored: Leadership');
    assert.strictEqual(CM.record.rejectEvidence(r, 'Nope', 0).ok, false);
    assert.strictEqual(CM.record.rejectEvidence(r, 'Leadership', 9).ok, false);
  });
  await t('activity capped at 50, newest first', () => {
    let r = CM.record.newRecord('x');
    for (let i = 0; i < 60; i++) r = CM.record.addActivity(r, 'e' + i);
    assert.strictEqual(r.activity.length, 50); assert.strictEqual(r.activity[0].action, 'e59');
  });
  await t('paths: choose needs yes, only one chosen', () => {
    let r = CM.record.newRecord('x');
    assert.strictEqual(CM.record.choosePath(r, '13-1151').ok, false);
    assert.strictEqual(CM.record.setPathResponse(r, 'bad', 'T', 'yes').ok, false);
    r = CM.record.setPathResponse(r, '13-1151', 'Trainers', 'yes').record;
    r = CM.record.setPathResponse(r, '15-2051', 'Data Scientists', 'yes').record;
    r = CM.record.choosePath(r, '13-1151').record; r = CM.record.choosePath(r, '15-2051').record;
    assert.deepStrictEqual(r.paths.map(p => p.chosen), [false, true]);
    assert.strictEqual(r.activity[0].action, 'Path chosen: Data Scientists');
    r = CM.record.setPathResponse(r, '15-2051', 'Data Scientists', 'no').record;
    assert.strictEqual(r.paths[1].chosen, false);
    assert.strictEqual(r.activity[0].action, 'Path marked no: Data Scientists');
  });
  await t('gapQuestions: only unseen top-3 skills of chosen occupations', () => {
    let r = CM.record.newRecord('x');
    const q = CM.record.gapQuestions(r, data, ['11-3111']);
    assert.deepStrictEqual(q, data.bySoc['11-3111'].top3);
    assert.deepStrictEqual(CM.record.gapQuestions(r, data, []), []);
    r = CM.record.markGap(r, q[0]).record; r = CM.record.skipGap(r, q[1]).record;
    assert.deepStrictEqual(CM.record.gapQuestions(r, data, ['11-3111']), q.slice(1));
    assert.deepStrictEqual(CM.record.gapQuestions(r, data, ['00-0000', '11-3111']), q.slice(1));
  });
  await t('suggestSkills: proposals only, no auto-add, rejected excluded', () => {
    const r = CM.record.newRecord('x'); const snap = JSON.stringify(r);
    const s = CM.suggestSkills('I trained four cashiers and wrote a checklist for each member. Excellent work.');
    const names = s.map(x => x.skill);
    ['Leadership', 'Writing and reading', 'Customer service'].forEach(n => assert(names.includes(n), n));
    assert(!names.includes('Computers and information technology'), 'Excellent must not match Excel');
    assert.strictEqual(JSON.stringify(r), snap);
    assert(!CM.suggestSkills('I trained people', { rejected: ['Leadership'] }).length);
    assert.deepStrictEqual(CM.suggestSkills(''), []); assert.deepStrictEqual(CM.suggestSkills(null), []); assert.deepStrictEqual(CM.suggestSkills('I just help people'), []);
    s.forEach(x => assert(CM.SKILL_NAMES.includes(x.skill)));
  });
  await t('cleanResumeText drops phone, email, street address, keeps years', () => {
    const o = CM.record.cleanResumeText('Jo Test\n123 Main Street, Apt 4\n(305) 555-0142 jo@example.com\n2019 - 2023 Cashier, 305-555-0100');
    assert(!/Main Street|555|@/.test(o), o); assert(/2019 - 2023 Cashier/.test(o), o);
  });

  // ---- validation
  await t('validate: version, id, drops personal fields and unknown keys', () => {
    const good = CM.record.newRecord('A');
    assert(CM.record.validate(good).ok);
    const bad = Object.assign(clone(good), { version: 2 });
    assert.strictEqual(CM.record.validate(bad).error, CM.MSG.BAD_VERSION);
    assert.strictEqual(CM.record.validate(null).error, CM.MSG.BAD_FILE);
    assert.strictEqual(CM.record.validate([]).error, CM.MSG.BAD_FILE);
    assert.strictEqual(CM.record.validate({ version: 1, profile: { id: '../x', name: 'a' } }).error, CM.MSG.BAD_FILE);
    assert.strictEqual(CM.record.validate({ version: 1, profile: { id: 'p-abc', name: '  ' } }).error, CM.MSG.BAD_FILE);
    const x = clone(good); x.age = 52; x.profile.phone = '305'; x.address = 'x'; x.profile.race = 'y'; x.__proto__x = 1;
    const v = CM.record.validate(x).record;
    assert(!('age' in v) && !('address' in v) && !('phone' in v.profile) && !('race' in v.profile));
    const y = clone(good); y.skills = [{ name: 'Leadership', evidence: [] }, { name: 'Math', evidence: [{ source: 'resume', quote: 'q' }] }];
    assert.strictEqual(CM.record.validate(y).record.skills.length, 1);
    const z = clone(good); z.paths = [{ soc: '13-1151', user_response: 'yes', chosen: true }, { soc: '15-2051', user_response: 'yes', chosen: true }];
    assert.strictEqual(CM.record.validate(z).record.paths.filter(p => p.chosen).length, 1);
    const w = clone(good); w.profile.name = 'x'.repeat(200); assert.strictEqual(CM.record.validate(w).record.profile.name.length, 60);
    const p = JSON.parse('{"version":1,"profile":{"id":"p-abc","name":"n"},"training":[{"__proto__":{"polluted":1}}]}');
    CM.record.validate(p); assert.strictEqual(({}).polluted, undefined);
    assert.deepStrictEqual(CM.record.validate(good).record.goals.metros, ['33100']);
  });
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  await t('three sample files validate and match', () => {
    const idx = JSON.parse(fs.readFileSync(path.join(DATA, 'samples', 'index.json'), 'utf8'));
    assert.strictEqual(idx.files.length, 3);
    idx.files.forEach(f => {
      const raw = JSON.parse(fs.readFileSync(path.join(DATA, 'samples', f), 'utf8'));
      const v = CM.record.validate(raw);
      assert(v.ok, f);
      assert.strictEqual(v.record.skills.length, raw.skills.length, f + ' skills kept');
      assert.strictEqual(v.record.jobs.length, raw.jobs.length);
      assert.strictEqual(v.record.paths.filter(p => p.chosen).length, 1);
      const all = CM.calc.matchAll(v.record, data);
      Object.values(all).forEach(m => assert.strictEqual(m.counts.shown + m.counts.partly + m.counts.gap + m.counts.not_asked, 3));
    });
  });

  await t('LinkedIn guide: statuses save, survive export and load, unknown cards are dropped', () => {
    const r0 = CM.record.newRecord('Test Person');
    assert.strictEqual(CM.linkedin.status(r0, 'headline'), 'todo');
    const a = CM.record.setLinkedInStatus(r0, 'headline', 'done');
    assert(a.ok); assert.strictEqual(CM.linkedin.status(a.record, 'headline'), 'done');
    assert(a.record.activity[0].action.includes('Headline'));
    const b = CM.record.setLinkedInStatus(a.record, 'headline', 'skip');
    assert.strictEqual(b.record.linkedin.length, 1); assert.strictEqual(CM.linkedin.status(b.record, 'headline'), 'skip');
    assert(!CM.record.setLinkedInStatus(r0, 'nope', 'done').ok);
    assert(!CM.record.setLinkedInStatus(r0, 'headline', 'maybe').ok);
    const raw = JSON.parse(JSON.stringify(b.record));
    raw.linkedin.push({ card: 'bogus', status: 'done' }, { card: 'about', status: 'weird' }, { card: 'headline', status: 'done' });
    const v = CM.record.validate(raw);
    assert(v.ok); assert.deepStrictEqual(v.record.linkedin, [{ card: 'headline', status: 'skip' }]);
    const be = memBackend(), st = CM.makeStorage(be);
    st.save(b.record);
    const out = st.exportJSON(b.record);
    const back = CM.record.validate(JSON.parse(out.text || out.json || out.content || JSON.stringify(b.record)));
    assert.strictEqual(CM.linkedin.status(back.record, 'headline'), 'skip');
    assert.strictEqual(CM.linkedin.status(st.get(b.record.profile.id), 'headline'), 'skip');
    const s = CM.linkedin.summary(b.record);
    assert.strictEqual(s.total, CM.LINKEDIN_CARDS.length); assert.strictEqual(s.skip, 1); assert.strictEqual(s.todo, s.total - 1);
    assert.strictEqual(CM.record.setLinkedInStatus(b.record, 'headline', 'new').record.linkedin.length, 0);
  });
  await t('LinkedIn guide: record-fed content uses only confirmed entries and never invents', () => {
    const empty = CM.linkedin.fromRecord(CM.record.newRecord('Empty'), data);
    assert.strictEqual(empty.example, null); assert.strictEqual(empty.headlineDraft, ''); assert.deepStrictEqual(empty.allSkills, []);
    ['jordan-sample', 'priya-placeholder', 'marcus-example'].forEach(n => {
      const rec = CM.record.validate(JSON.parse(fs.readFileSync(path.join(DATA, 'samples', n + '.json'), 'utf8'))).record;
      assert(rec.linkedin.length >= 5, n);
      const fr = CM.linkedin.fromRecord(rec, data);
      const conf = rec.skills.filter(s => s.confirmed).map(s => s.name);
      fr.allSkills.forEach(k => assert(conf.includes(k), k));
      fr.topSkills.forEach(k => assert(fr.allSkills.includes(k)));
      if (fr.example) {
        assert(fr.example.result && fr.example.my_part);
        const ex = rec.jobs.reduce((acc, j) => acc.concat(j.accomplishments), []).find(a => a.result === fr.example.result);
        assert(ex, 'example text comes from the record');
        fr.example.skills.forEach(k => assert(conf.includes(k), k));
      }
      assert(fr.path, n + ' has chosen path');
    });
  });

  await t('Pay: total, benefits share, leave not added, unknown not zero', () => {
    const p = CM.sanitizePay({ current: { base: 58000, supplemental: 1500, health_employer: 7200, retirement_match: 2900, other_employer: 0, you_pay: 2100, leave_days: 15 } });
    const tt = CM.pay.total(p.current);
    assert.strictEqual(tt.total, 69600); assert.strictEqual(tt.benefits, 10100);
    assert(Math.abs(tt.share - 10100 / 69600) < 1e-9); assert(tt.complete);
    const q = CM.sanitizePay({ current: { base: 50000, health_employer: 5000 } });
    const tq = CM.pay.total(q.current);
    assert.strictEqual(tq.total, 55000); assert.strictEqual(tq.complete, false);
    assert.deepStrictEqual(tq.unknown, ['supplemental', 'retirement_match', 'other_employer']);
    assert.strictEqual(CM.pay.total(CM.sanitizePay({}).current).total, null);
  });
  await t('Pay: floor solves exactly, blanks are unknown unless assume-same, negatives and junk dropped', () => {
    const cur = { base: 80000, supplemental: 4000, health_employer: 6000, retirement_match: 3200, other_employer: 0, you_pay: 2400 };
    let p = CM.sanitizePay({ current: cur, offer: { supplemental: 5000 } });
    const r0 = CM.pay.solve(p, 0);
    assert.strictEqual(r0.base, null); assert(r0.missing.length >= 3);
    p = CM.sanitizePay({ current: cur, offer: { assume_same: true } });
    assert.strictEqual(CM.pay.solve(p, 0).base, 80000);
    p = CM.sanitizePay({ current: cur, offer: { supplemental: 0, health_employer: 4000, retirement_match: 1000, other_employer: 0, you_pay: 3000 } });
    const f = CM.pay.solve(p, 0);   // net now 90800; offer net = base + 5000 - 3000
    assert.strictEqual(f.base, 90800 + 3000 - 5000); assert.strictEqual(f.currentNet, 90800);
    assert.strictEqual(CM.pay.solve(p, 10).base, Math.round(90800 * 1.1) + 3000 - 5000);
    const bad = CM.sanitizePay({ current: { base: -5, supplemental: 'abc', health_employer: 1e12 }, history: [{ year: 1900, base: 1 }, { year: 2024, base: 5 }, { year: 2024, base: 6 }], increase_pct: 500, leaving_costs: -1 });
    assert.strictEqual(bad.current.base, null); assert.strictEqual(bad.current.supplemental, null); assert.strictEqual(bad.current.health_employer, null);
    assert.strictEqual(bad.history.length, 1); assert.strictEqual(bad.increase_pct, null); assert.strictEqual(bad.leaving_costs, null);
  });
  await t('Pay: history change, stay raise, setPay saves through validate, samples carry pay', () => {
    const p = CM.sanitizePay({ history: [{ year: 2023, base: 50000 }, { year: 2022, base: 48000 }, { year: 2025, base: 55000 }] });
    const h = CM.pay.history(p);
    assert.deepStrictEqual(h.map(x => x.year), [2022, 2023, 2025]);
    assert.strictEqual(h[1].baseChangePct, 4.2); assert.strictEqual(h[2].baseChangePct, null);
    assert.strictEqual(CM.pay.stayRaise(p), 4.2);
    const r = CM.record.newRecord('Test Person');
    const res = CM.record.setPay(r, { current: { base: 60000 }, history: [] });
    assert(res.ok); assert.strictEqual(res.record.pay.current.base, 60000);
    ['priya-placeholder', 'marcus-example', 'jordan-sample'].forEach(n => {
      const v = CM.record.validate(JSON.parse(fs.readFileSync(path.join(DATA, 'samples', n + '.json'), 'utf8')));
      assert(v.ok, n);
      assert.strictEqual(CM.pay.hasCurrent(v.record.pay), n !== 'jordan-sample');
    });
    const pr = CM.record.validate(JSON.parse(fs.readFileSync(path.join(DATA, 'samples', 'priya-placeholder.json'), 'utf8'))).record.pay;
    assert.strictEqual(CM.pay.history(pr).length, 5);
    const mr = CM.record.validate(JSON.parse(fs.readFileSync(path.join(DATA, 'samples', 'marcus-example.json'), 'utf8'))).record.pay;
    assert.strictEqual(CM.pay.history(mr).length, 0);
  });
  await t('Pay: retirement match from percents, in current and offer, solved exactly', () => {
    const p = CM.sanitizePay({ current: { base: 60000, supplemental: 0, health_employer: 6000, other_employer: 0, you_pay: 2000, retirement_pct: { rate: 50, cap: 6, contrib: 8 } },
      offer: { supplemental: 0, health_employer: 5000, other_employer: 0, you_pay: 2500, retirement_pct: { rate: 100, cap: 4, contrib: 6 } } });
    assert.strictEqual(CM.pay.matchFraction(p.current), 0.03);       // min(8,6)=6% x 50%
    assert.strictEqual(CM.pay.resolve(p.current).retirement_match, 1800);
    const tt = CM.pay.total(p.current); assert.strictEqual(tt.total, 60000 + 6000 + 1800); assert(tt.complete);
    const f = CM.pay.solve(p, 0);   // curNet 65800; base*(1.04) = 65800 + 2500 - 5000
    assert.strictEqual(f.base, Math.round((65800 + 2500 - 5000) / 1.04)); assert.strictEqual(f.offerRetirement, Math.round(f.base * 0.04));
    const part = CM.sanitizePay({ current: { base: 60000, retirement_match: 999, retirement_pct: { rate: 100, cap: 5 } } });
    assert.strictEqual(CM.pay.resolve(part.current).retirement_match, 999, 'incomplete percents fall back to dollars');
    const same = CM.sanitizePay({ current: { base: 60000, supplemental: 0, health_employer: 0, other_employer: 0, you_pay: 0, retirement_pct: { rate: 100, cap: 5, contrib: 5 } }, offer: { assume_same: true } });
    const fs2 = CM.pay.solve(same, 0); assert.strictEqual(fs2.base, 60000); assert(fs2.assumed.length >= 1);
  });
  await t('Pay: ECI reference is sourced', () => { assert.strictEqual(CM.PAY_ECI.wagesPct, 3.4); assert.strictEqual(CM.PAY_ECI.compensationPct, 3.5); assert(/26-1656-ATL/.test(CM.PAY_ECI.source)); });
  await t('Pay: scripts hold no law claims and never state the floor', () => {
    const p = CM.sanitizePay({ current: { base: 80000, supplemental: 4000, health_employer: 6000, retirement_match: 3200, other_employer: 0, you_pay: 2400 }, offer: { assume_same: true }, increase_pct: 10 });
    const floor = String(CM.pay.solve(p, 0).base), target = CM.pay.targetTotal(p, 10);
    const sc = CM.pay.scripts(p, 10);
    assert.strictEqual(sc.length, 4);
    sc.forEach(x => { assert(!/\blaw\b|illegal|statute/i.test(x.text), x.id); });
    assert(sc[0].text.includes('$' + String(target).replace(/\B(?=(\d{3})+(?!\d))/g, ',')));
    assert(!CM.pay.scripts(CM.sanitizePay({}), null).some(x => /\d/.test(x.text)), 'no numbers when nothing entered');
    assert(!sc.some(x => x.text.includes('$80,000')), 'floor not spoken');
    assert(floor === '80000');
    const np = CM.pay.scripts(Object.assign({}, p, { increase_pct: null }), null);
    assert(!np.some(x => /\\d/.test(x.text)), 'no target chosen: no numbers, floor not spoken');
  });

  await t('Delete job: impact is reported, evidence and orphan skills go, record still validates; set-aside and remove rules', () => {
    const raw = JSON.parse(fs.readFileSync(path.join(DATA, 'samples', 'priya-placeholder.json'), 'utf8'));
    const rec = CM.record.validate(raw).record;
    const job = rec.jobs[1];
    const im = CM.record.deleteJobImpact(rec, job.id);
    assert(im.evidence > 0 && im.skills.length > 0);
    const d = CM.record.deleteJob(rec, job.id);
    assert(d.ok && d.record.jobs.length === rec.jobs.length - 1);
    d.record.skills.forEach(sk => { assert(sk.evidence.length > 0); sk.evidence.forEach(e => assert.notStrictEqual(e.job_id, job.id)); });
    im.removedSkills.forEach(n => assert(!d.record.skills.some(sk => sk.name === n)));
    assert(CM.record.validate(d.record).ok);
    assert(!CM.record.deleteJob(rec, 'nope').ok);
    assert(!CM.record.removeJob(rec, job.id).ok);
    assert(!CM.record.setJobDeferred(rec, job.id, true).ok);
  });
  await t('Paths relevance: null with no skills; IT-shown skills rank IT paths above HR; uses only confirmed evidence', () => {
    assert.strictEqual(CM.calc.relevance(CM.record.empty ? CM.record.empty() : { skills: [] }, data), null);
    const raw = JSON.parse(fs.readFileSync(path.join(DATA, 'samples', 'jordan-sample.json'), 'utf8'));
    const v = CM.record.validate(raw); assert(v.ok);
    const r = CM.calc.relevance(v.record, data);
    assert.strictEqual(r.order.length, 750);
    for (let i = 1; i < r.order.length; i++) assert(r.score[r.order[i - 1].soc].total >= r.score[r.order[i].soc].total);
    // an occupation whose top 3 skills are all Not asked gets 0 points
    const none = CM.record.validate(Object.assign({}, raw, { skills: raw.skills.filter(s => s.name === 'Customer service') }));
    if (none.ok) { const rr = CM.calc.relevance(none.record, data); Object.values(rr.score).forEach(x => assert(x.points <= 2 * 3)); }
  });


  await t('past-job titles: matched word for word to O*NET titles; too general or unknown titles match nothing', () => {
    const g = x => CM.calc.titleOccupations(x, data);
    assert(g('Help Desk Specialist').includes('15-1232'));
    assert(g('help desk specialists!').includes('15-1232'), 'case, punctuation, plural');
    assert(g('Senior Help Desk Specialist').includes('15-1232'), 'leading Senior');
    assert(g('Administrative Assistant').includes('43-6014'));
    assert.deepStrictEqual(g('Team member'), []);
    assert.deepStrictEqual(g('teacher'), [], 'fits more than 8 occupations');
    assert.deepStrictEqual(g(''), []);
  });
  await t('past-job links: own > Primary > Supplemental, shared across a title that fits several occupations, never for a record without matching titles', () => {
    const v = CM.record.validate(JSON.parse(fs.readFileSync(path.join(DATA, 'samples', 'marcus-example.json'), 'utf8')));
    const L = CM.calc.pastJobLinks(v.record, data);
    assert.strictEqual(L['15-1232'].kind, 'own'); assert.strictEqual(L['15-1232'].strength, 1);
    Object.values(L).forEach(x => assert(x.strength > 0 && x.strength <= 1 && x.from.length >= 1));
    assert(Object.keys(L).every(s => data.bySoc[s] && !/all other/i.test(data.bySoc[s].title) || L[s].kind !== 'own'));
    const none = JSON.parse(JSON.stringify(v.record)); none.jobs.forEach(j => { j.title = 'Team member'; });
    assert.deepStrictEqual(CM.calc.pastJobLinks(none, data), {});
    const r = CM.calc.relevance(v.record, data);
    assert(r.order.findIndex(o => o.soc === '15-1232') < 5, 'own past occupation ranks near the top');
    const r2 = CM.calc.relevance(none, data);
    r2.order.forEach(o => assert.strictEqual(r2.score[o.soc].link, null));
  });


  await t('relevance uses all 17 BLS skill percentiles: coverage share, only Shown/Partly shown count, link and word bonuses are separate', () => {
    assert.strictEqual(Object.keys(data.skillPct).length, 750);
    Object.values(data.skillPct).forEach(p => { assert.strictEqual(Object.keys(p).length, 17); Object.values(p).forEach(v => assert(v >= 0 && v <= 100)); });
    const raw = JSON.parse(fs.readFileSync(path.join(DATA, 'samples', 'priya-placeholder.json'), 'utf8'));
    const rec = CM.record.validate(raw).record;
    const r = CM.calc.relevance(rec, data);
    const rank = t => r.order.findIndex(o => o.title.startsWith(t));
    assert(rank('Management Analysts') < 10, 'her stated goal and past-job links put it near the top');
    ['Petroleum Engineers', 'Mining and Geological Engineers', 'Environmental Engineers'].forEach(t => assert(rank(t) > 100, t + ' ' + rank(t)));
    r.order.forEach(o => { const x = r.score[o.soc]; assert(x.coverage >= 0 && x.coverage <= 100); assert(Math.abs(x.total - (x.coverage + x.linkPoints + x.wordPoints)) < 1e-9); });
    // hand check: one occupation's coverage = sum(weight * percentile) / sum(percentile)
    const o = data.bySoc['13-1111'], p = data.skillPct['13-1111']; let n = 0, d = 0;
    data.skillNames.forEach(k => { const l = CM.calc.skillLabel(rec, k); n += (l === 'Shown' ? 1 : l === 'Partly shown' ? 0.5 : 0) * p[k]; d += p[k]; });
    assert(Math.abs(r.score['13-1111'].coverage - 100 * n / d) < 1e-9);
    // nothing confirmed beyond one resume-only mention: Shown weight never applies to unconfirmed skills
    const weak = JSON.parse(JSON.stringify(rec)); weak.skills.forEach(s => { s.confirmed = false; });
    const rw = CM.calc.relevance(weak, data); const sc = Object.values(rw.score);
    assert(Math.max.apply(null, sc.map(x => x.coverage)) <= 0.5 * 100 + 1e-9, 'unconfirmed skills count at most half');
  });


  await t('no skills yet: order still uses past-job links and goal words; null only with nothing to go on', () => {
    const rec = CM.record.validate(JSON.parse(fs.readFileSync(path.join(DATA, 'samples', 'priya-placeholder.json'), 'utf8'))).record;
    rec.skills = [];
    const r = CM.calc.relevance(rec, data);
    assert(r && r.hasSkills === false);
    Object.values(r.score).forEach(x => assert.strictEqual(x.coverage, 0));
    assert(r.order.slice(0, 5).some(o => o.title === 'Management Analysts'), 'her stated goal and past job show up');
    assert(!/Compensation and Benefits Managers/.test(r.order[0].title));
    const none = CM.record.newRecord('Blank Person');
    assert.strictEqual(CM.calc.relevance(none, data), null);
  });

  await t('local wages: OEWS May 2025 metro medians join by SOC; blanks stay Not available; reference carries them', () => {
    const f = data.bySoc;
    assert.strictEqual(f['15-1252'].local.median, 132650); assert.strictEqual(f['15-1252'].local.p25, 102710);
    assert.strictEqual(f['43-4051'].local.median, 39560);
    assert(/Miami-Fort Lauderdale/.test(f['15-1252'].local.area) && /OEWS May 2025/.test(f['15-1252'].local.release));
    const withLocal = data.occupations.filter(o => o.local).length;
    assert(withLocal > 600 && withLocal <= 750, String(withLocal));
    data.occupations.filter(o => o.local).forEach(o => assert(Number.isFinite(o.local.median) && o.local.median > 0, o.soc));
    const rec = CM.record.setPathResponse(CM.record.newRecord('T'), '15-1252', 'Software Developers', 'yes').record;
    const ch = CM.record.choosePath(rec, '15-1252'); const ref = CM.pay.reference(ch.record || ch, data);
    assert.strictEqual(ref.local.median, 132650);
  });
  await t('AI labels for all 750: same rules, original 15 unchanged, Not enough data where the Index has no task list', () => {
    const L = data.labels; assert.strictEqual(Object.keys(L).length, 750);
    const allowed = ['Augment', 'Replace-leaning', 'Insulated (so far)', 'Not enough data'];
    data.occupations.forEach(o => { assert(allowed.includes(L[o.soc].label), o.soc); assert(L[o.soc].label_reason, o.soc); });
    assert.strictEqual(L['13-1071'].label, 'Replace-leaning'); assert.strictEqual(L['11-3111'].label, 'Augment'); assert.strictEqual(L['13-1082'].label, 'Not enough data'); assert.strictEqual(L['41-3091'].label, 'Not enough data');
    const counts = {}; data.occupations.forEach(o => counts[L[o.soc].label] = (counts[L[o.soc].label] || 0) + 1);
    assert.strictEqual(counts['Augment'] + counts['Replace-leaning'] + counts['Insulated (so far)'] + counts['Not enough data'], 750);
    data.occupations.filter(o => L[o.soc].label !== 'Not enough data').forEach(o => assert(Number(L[o.soc].tasks_classified) >= 3, o.soc));
    assert.strictEqual(CM.labels.aiLabel(data, '15-1252').available, true);
  });
  await t('AI labels use the 2010-to-2019 crosswalk: catch-all and brand-new codes are not borrowed; labels lost on the crosswalk are kept and starred', () => {
    const L = data.labels;
    const sw = CM.labels.aiLabel(data, '15-1252');
    assert.notStrictEqual(sw.label, 'Not enough data'); assert.strictEqual(sw.kept, false);
    ['17-2081', '25-3099', '29-1125'].forEach(k => { const l = CM.labels.aiLabel(data, k); assert.strictEqual(l.kept, true, k); assert.notStrictEqual(l.label, 'Not enough data', k); assert(l.keptNote, k); });
    assert.strictEqual(CM.labels.aiLabel(data, '11-3111').kept, false);
    assert.strictEqual(L['13-1082'].onet_codes_used, '', 'Project Management Specialists would only borrow from All Other catch-all codes');
        data.occupations.forEach(o => { const r = L[o.soc]; if (r.mapped_from_older_code === 'yes' || r.kept_earlier_label === 'yes') assert(r.crosswalk_note, o.soc); assert(!/\brisk\b|score/i.test(r.label_reason + r.crosswalk_note), o.soc); });
    const n = data.occupations.filter(o => L[o.soc].label !== 'Not enough data').length; assert.strictEqual(n, 286);
  });

  await t('expanded data: every occupation joins Florida + BLS + 3 skills; sources and related links are sane', () => {
    const f = data.bySoc;
    data.occupations.forEach(o => { assert(o.florida && o.florida.pct !== null && o.florida.openings !== null, o.soc); assert.strictEqual(o.top3.length, 3, o.soc); });
    assert.strictEqual(f['15-2051'].florida.pct, 44.9); assert.strictEqual(f['15-2051'].florida.period, '2024-2034');
    assert.strictEqual(f['43-4051'].florida.pct, 1.6);
    const ids = data.occupations.map(o => o.soc); assert.strictEqual(new Set(ids).size, ids.length);
    assert(f['15-1252'] && /computer|software/i.test(f['15-1252'].title));
    // related: only known SOCs, Primary before Supplemental, no self-links
    Object.keys(data.related).forEach(s => { assert(f[s], s); const seenSupp = []; data.related[s].forEach(r => { assert(f[r.soc], r.soc); assert.notStrictEqual(r.soc, s); if (r.tier === 'Supplemental') seenSupp.push(1); else assert.strictEqual(seenSupp.length, 0, s + ' Primary after Supplemental'); }); });
    assert(data.related['15-1252'].some(r => r.soc === '15-1211' && r.tier === 'Primary'));
  });
  await t('relatedToYes: Primary first, excludes the seeds, empty without Yes', () => {
    const base = CM.record.newRecord('Test');
    assert.deepStrictEqual(CM.calc.relatedToYes(base, data), []);
    const r1 = CM.record.setPathResponse(base, '15-1252', 'Software Developers', 'yes');
    const out = CM.calc.relatedToYes(r1.record || r1, data);
    assert(out.length > 0 && out.length <= 20);
    assert(out.every(x => x.occ.soc !== '15-1252'));
    const firstSupp = out.findIndex(x => x.tier === 'Supplemental');
    if (firstSupp >= 0) out.slice(firstSupp).forEach(x => assert.strictEqual(x.tier, 'Supplemental'));
  });

  await t('new-path note: saved, trimmed, capped, logged, survives validate', () => {
    const base = CM.record.newRecord('Test');
    const r1 = CM.record.setNewPathNote(base, '  explore training roles  ');
    assert(r1.ok); assert.strictEqual(r1.record.goals.new_path_note, 'explore training roles');
    assert.strictEqual(r1.record.activity[0].action, 'New-path note saved');
    const v = CM.record.validate(JSON.parse(JSON.stringify(r1.record)));
    assert(v.ok); assert.strictEqual(v.record.goals.new_path_note, 'explore training roles');
    assert.strictEqual(CM.record.setNewPathNote(base, 'x'.repeat(5000)).record.goals.new_path_note.length, 2000);
    assert.strictEqual(CM.record.setNewPathNote(base, '').record.activity.length, base.activity.length);
    assert.strictEqual(CM.record.validate(JSON.parse(JSON.stringify(base))).record.goals.new_path_note, '');
  });

  // ---- storage
  await t('storage: create, list order, get, rename, remove, active', () => {
    const b = memBackend(), st = CM.makeStorage(b);
    assert.strictEqual(st.createProfile('  ').error, CM.MSG.NAME_REQUIRED);
    assert.strictEqual(st.createProfile('x'.repeat(61)).error, CM.MSG.NAME_TOO_LONG);
    const a = st.createProfile('Alice'), c = st.createProfile('Bob');
    assert(a.ok && c.ok);
    assert.strictEqual(st.list().length, 2);
    assert.strictEqual(st.getActive(), null);
    assert(st.setActive(a.record.profile.id).ok); assert.strictEqual(st.getActive(), a.record.profile.id);
    assert.strictEqual(st.rename(a.record.profile.id, 'Alicia').record.profile.name, 'Alicia');
    assert.strictEqual(st.list().filter(x => x.name === 'Alicia').length, 1);
    assert.strictEqual(st.get(a.record.profile.id).profile.name, 'Alicia');
    assert.strictEqual(st.rename('p-nope', 'x').ok, false);
    assert(st.remove(a.record.profile.id).ok);
    assert.strictEqual(st.getActive(), null); assert.strictEqual(st.list().length, 1);
    assert.strictEqual(st.get(c.record.profile.id).profile.name, 'Bob');
    assert.strictEqual(st.get('../etc'), null);
    assert.strictEqual(st.setActive('bad key').ok, false);
  });
  await t('storage: list sorted newest updated first; damaged index and record tolerated', () => {
    const b = memBackend(), st = CM.makeStorage(b);
    ['p-aaa', 'p-bbb', 'p-ccc'].forEach((id, i) => {
      const r = CM.record.newRecord('N' + i); r.profile.id = id; r.updated = '2026-12-0' + (i + 1);
      b.setItem('cm.profile.' + id, JSON.stringify(r));
    });
    b.setItem('cm.profiles', JSON.stringify([{ id: 'p-aaa', name: 'N0', updated: '2026-12-01' }, { id: 'p-ccc', name: 'N2', updated: '2026-12-03' }, { id: 'p-bbb', name: 'N1', updated: '2026-12-02' }, { id: 'p-gone', name: 'X', updated: '2027-01-01' }, 'junk']));
    assert.deepStrictEqual(st.list().map(x => x.id), ['p-ccc', 'p-bbb', 'p-aaa']);
    b.setItem('cm.profile.p-aaa', '{not json'); assert.strictEqual(st.get('p-aaa'), null);
    b.setItem('cm.profiles', '{{'); assert.deepStrictEqual(st.list(), []);
  });
  await t('storage full or blocked gives plain message, no throw', () => {
    const st = CM.makeStorage(memBackend({ full: true }));
    const r = st.createProfile('A'); assert.strictEqual(r.ok, false); assert.strictEqual(r.error, CM.MSG.STORAGE_FAIL);
    assert(/Download your record/.test(r.error));
    assert.strictEqual(st.save(CM.record.newRecord('A')).error, CM.MSG.STORAGE_FAIL);
    const blocked = CM.makeStorage(() => { throw new Error('SecurityError'); });
    assert.strictEqual(blocked.available(), false); assert.deepStrictEqual(blocked.list(), []);
    assert.strictEqual(blocked.createProfile('A').ok, false);
    assert.strictEqual(CM.makeStorage(null).available(), false);
    // failed write rolls back
    const b = memBackend(), s2 = CM.makeStorage(b); const ok = s2.createProfile('Keep');
    const id = ok.record.profile.id, before = b._m['cm.profile.' + id];
    b.setItem = () => { throw new Error('quota'); };
    assert.strictEqual(s2.rename(id, 'New').ok, false); assert.strictEqual(b._m['cm.profile.' + id], before);
    assert.strictEqual(s2.remove(id).ok, false);
  });
  await t('save updates index in step; export filename and JSON', () => {
    const st = CM.makeStorage(memBackend());
    let r = st.createProfile('Zoe / Q?').record;
    r = CM.record.addActivity(r, 'x'); assert(st.save(r).ok);
    const ex = st.exportJSON(st.get(r.profile.id));
    assert(/^career-mapper-Zoe-Q-\d{4}-\d{2}-\d{2}\.json$/.test(ex.filename), ex.filename);
    assert.strictEqual(JSON.parse(ex.text).profile.id, r.profile.id);
    assert.strictEqual(CM.util.safeFileName('../..//'), 'profile');
  });
  await t('import: bad JSON, bad version, size, conflict, replace, keep both', () => {
    const st = CM.makeStorage(memBackend());
    const before = JSON.stringify(st.list());
    assert.strictEqual(st.importJSON('not json').error, CM.MSG.BAD_FILE);
    assert.strictEqual(st.importJSON('[1]').error, CM.MSG.BAD_FILE);
    assert.strictEqual(st.importJSON(JSON.stringify({ version: 2, profile: { id: 'p-a', name: 'n' } })).error, CM.MSG.BAD_VERSION);
    assert.strictEqual(st.importJSON('x'.repeat(5 * 1024 * 1024 + 1)).ok, false);
    assert.strictEqual(st.importJSON(null).ok, false);
    assert.strictEqual(JSON.stringify(st.list()), before);
    const src = CM.record.newRecord('Imp'); src.profile.id = 'p-imp12345';
    const text = JSON.stringify(src);
    const first = st.importJSON(text); assert(first.ok); assert.strictEqual(first.record.activity[0].action, 'File loaded');
    const conflict = st.importJSON(text); assert.strictEqual(conflict.ok, false); assert.strictEqual(conflict.conflict, true);
    assert.strictEqual(st.list().length, 1);
    assert(st.importJSON(text, 'replace').ok); assert.strictEqual(st.list().length, 1);
    const keep = st.importJSON(text, 'keep'); assert(keep.ok); assert.notStrictEqual(keep.id, 'p-imp12345');
    assert.strictEqual(st.list().length, 2);
  });
  await t('installDemos writes only sample ids; reset leaves own profiles; bad fetch changes nothing', async () => {
    const b = memBackend(), st = CM.makeStorage(b);
    const own = st.createProfile('Mine').record;
    const f = u => { const p = path.join(DATA, 'samples', u.split('/').pop()); return Promise.resolve(fs.existsSync(p) ? { ok: true, text: () => Promise.resolve(fs.readFileSync(p, 'utf8')) } : { ok: false }); };
    assert.strictEqual(st.hasDemos(), false);
    const r = await st.installDemos('data/samples', f);
    assert(r.ok, r.error); assert.deepStrictEqual(r.installed.sort(), ['p-sample01', 'p-sample02', 'p-sample03']);
    assert.strictEqual(st.hasDemos(), true); assert.strictEqual(st.list().length, 4);
    assert(st.list().filter(x => x.sample).length === 3);
    const mine = JSON.stringify(st.get(own.profile.id));
    const dm = st.get('p-sample01'); dm.jobs = []; st.save(dm);
    assert((await st.installDemos('data/samples', f)).ok);
    assert(st.get('p-sample01').jobs.length > 0); assert.strictEqual(JSON.stringify(st.get(own.profile.id)), mine);
    const snap = JSON.stringify(b._m);
    const bad = await st.installDemos('data/samples', () => Promise.resolve({ ok: false }));
    assert.strictEqual(bad.ok, false); assert.strictEqual(JSON.stringify(b._m), snap);
    // a demo file with a non-sample id is refused
    const evil = await st.installDemos('x', u => Promise.resolve({ ok: true, text: () => Promise.resolve(u.endsWith('index.json') ? '{"files":["a.json"]}' : JSON.stringify(CM.record.newRecord('E'))) }));
    assert.strictEqual(evil.ok, false); assert.strictEqual(JSON.stringify(b._m), snap);
  });
  await t('util: money, toNum, escapeHtml, id', () => {
    assert.strictEqual(CM.util.formatMoney(132865), '$132,865'); assert.strictEqual(CM.util.formatMoney(null), 'Not available');
    assert.strictEqual(CM.util.formatMoney(0), '$0'); assert.strictEqual(CM.util.formatMoney(NaN), 'Not available');
    assert.strictEqual(CM.util.toNum('  '), null); assert.strictEqual(CM.util.toNum('0'), 0); assert.strictEqual(CM.util.toNum('1e999'), null);
    assert.strictEqual(CM.util.escapeHtml('<img onerror="x">'), '&lt;img onerror=&quot;x&quot;&gt;');
    assert(/^p-[a-z0-9]{8}$/.test(CM.util.newProfileId()));
  });

  await t('T08 maxLevel caps levels by evidence', () => {
    const ev = (source, rejected) => ({ example_id: source === 'example' ? 'ex1' : '', job_id: source === 'resume' ? '' : 'job1', source, quote: 'q', rejected: !!rejected });
    assert.strictEqual(CM.record.maxLevel({ evidence: [ev('resume')] }), 0);
    assert.strictEqual(CM.record.maxLevel({ evidence: [ev('resume'), ev('self')] }), 1);
    assert.strictEqual(CM.record.maxLevel({ evidence: [ev('self'), ev('example', true)] }), 1);
    assert.strictEqual(CM.record.maxLevel({ evidence: [ev('self'), ev('example')] }), 3);
    assert.strictEqual(CM.record.maxLevel({ evidence: [] }), 0); assert.strictEqual(CM.record.maxLevel(null), 0);
    let r = CM.record.newRecord('T');
    r = CM.record.addJob(r, { title: 'Clerk' }).record;
    let a = CM.record.addSkillEvidence(r, { name: 'Speaking', source: 'self', jobId: 'job1', quote: 'I did it', level: 3, confirmed: true });
    assert(a.ok); assert.strictEqual(a.record.skills[0].level, 1);
    const s = CM.record.setSkillLevel(a.record, 'Speaking', 3); assert(s.ok); assert.strictEqual(s.record.skills[0].level, 1);
    assert.strictEqual(CM.record.setSkillLevel(a.record, 'Speaking', 0).record.skills[0].level, 0);
    let b = CM.record.addSkillEvidence(r, { name: 'Excel', source: 'resume', quote: 'Excel', level: 2 });
    assert.strictEqual(b.record.skills[0].level, 0);
    const ex = CM.record.addExample(r, 'job1', { my_part: 'I fixed it', result: 'faster' });
    const c = CM.record.addSkillEvidence(ex.record, { name: 'Fixing', source: 'example', jobId: 'job1', exampleId: ex.id, quote: 'fixed', level: 3 });
    assert.strictEqual(c.record.skills[0].level, 3);
    const raw = JSON.parse(JSON.stringify(a.record)); raw.skills[0].level = 3;
    assert.strictEqual(CM.record.validate(raw).record.skills[0].level, 1);
    const low = JSON.parse(JSON.stringify(c.record)); low.skills[0].level = 1;
    assert.strictEqual(CM.record.validate(low).record.skills[0].level, 1);
  });

  await t('suggestions beyond the first 15: O*NET Core tasks, drawn in the person\'s relevance order, never counted as evidence', () => {
    const f = data.onetTasks; const socs = Object.keys(f);
    assert(socs.length > 600);
    socs.forEach(k => { assert(f[k].length >= 1 && f[k].length <= 8, k); assert(!S15.has(k), k + ' is one of the original 15, which keep their AEI task rows'); f[k].forEach(x => assert(x.task_type === 'Core' && x.task.length > 10)); });
    const mkS = n => ({ name: n, type: 'skill', level: 2, confirmed: true, evidence: [{ example_id: 'e' + n, job_id: 'j1', source: 'example', quote: 'made-up example', rejected: false }] });
    let r = CM.record.newRecord('IT Test'); r.jobs = [{ id: 'j1', employer: 'Acme', title: 'Tech', accomplishments: [] }];
    r.skills = [mkS('Computers and information technology'), mkS('Problem solving and decision making')];
    const sug = CM.calc.suggestionsFor(r, data, 'Computers and information technology');
    assert(sug.length === 3);
    sug.forEach(x => { assert(data.bySoc[x.soc].top3.includes('Computers and information technology')); assert.strictEqual(x.status, 'new'); });
    assert(sug.some(x => !S15.has(x.soc)), 'at least one suggestion should come from an occupation beyond the first 15');
    assert(sug.every(x => /^15-|^17-|^11-3021|^43-9/.test(x.soc)), sug.map(x => x.soc).join(','));
    assert.strictEqual(CM.calc.skillsOnMap(r).length, 2);
  });

  await t('suggestions: from top-3 occupations; saving where confirms as Self-reported and Remove undoes it', () => {
    let r0 = CM.record.newRecord('Test Person');
    r0.jobs = [{ id: 'job1', employer: 'Acme', title: 'Clerk', accomplishments: [] }];
    r0.skills = [{ name: 'Leadership', type: 'skill', level: 0, confirmed: false, evidence: [{ example_id: '', job_id: '', source: 'resume', quote: 'Led a team', rejected: false }] }];
    const sug = CM.calc.suggestionsFor(r0, data, 'Leadership');
    assert(sug.length > 0 && sug.length <= 3);
    sug.forEach(x => assert(data.bySoc[x.soc].top3.includes('Leadership') && x.status === 'new'));
    // an unconfirmed suggestion changes nothing
    assert.strictEqual(CM.calc.skillsOnMap(r0).length, 1);
    assert.strictEqual(CM.record.setSuggestion(r0, 'Leadership', sug[0].task_id, 'confirmed', null, sug[0].task).ok, false);
    assert.strictEqual(CM.record.setSuggestion(r0, 'Other skill', sug[0].task_id, 'confirmed', { kind: 'job', job_id: 'job1' }, sug[0].task).ok, false);
    const res = CM.record.setSuggestion(r0, 'Leadership', sug[0].task_id, 'confirmed', { kind: 'school project', job_id: '', note: 'club' }, sug[0].task);
    assert(res.ok, res.error);
    const sk = res.record.skills[0];
    assert.strictEqual(sk.evidence.length, 2);
    assert.strictEqual(sk.evidence[1].source, 'self');
    assert.strictEqual(sk.level, 1);
    assert.strictEqual(CM.calc.countExamples(sk), 0);
    assert.strictEqual(CM.calc.suggestionsFor(res.record, data, 'Leadership')[0].status, 'confirmed');
    const withJob = CM.record.setSuggestion(res.record, 'Leadership', sug[1].task_id, 'confirmed', { kind: 'job', job_id: 'job1', note: '' }, sug[1].task);
    assert.strictEqual(withJob.record.skills[0].evidence[2].job_id, 'job1');
    const back = CM.record.setSuggestion(res.record, 'Leadership', sug[0].task_id, 'new', null, sug[0].task);
    assert.strictEqual(back.record.skills[0].evidence.length, 1);
    assert.strictEqual(back.record.suggestions.length, 0);
    assert.strictEqual(back.record.skills[0].level, 0);
    // rejecting the evidence line returns the task to a plain suggestion
    const rej = JSON.parse(JSON.stringify(res.record)); rej.skills[0].evidence[1].rejected = true;
    assert.strictEqual(CM.calc.suggestionsFor(rej, data, 'Leadership')[0].status, 'new');
    // legacy "to confirm" entries are dropped on load
    const legacy = JSON.parse(JSON.stringify(res.record)); legacy.suggestions = [{ skill: 'Leadership', task_id: '1', status: 'to confirm', where: null }];
    assert.strictEqual(CM.record.validate(legacy).record.suggestions.length, 0);
    const dr = CM.record.setSuggestion(r0, 'Leadership', sug[0].task_id, 'dropped', null, sug[0].task);
    assert.strictEqual(dr.record.skills[0].evidence.length, 1);
  });

  await t('full report: built only from the record, skipped shows as not provided, resume text left out', () => {
    const load = n => CM.record.validate(JSON.parse(fs.readFileSync(path.join(DATA, 'samples', n + '.json'), 'utf8'))).record;
    const pr = load('priya-placeholder'), jo = load('jordan-sample');
    pr.resume_text = 'SECRET RESUME TEXT';
    const R = CM.report.build(pr, data);
    assert.strictEqual(JSON.stringify(R).indexOf('SECRET RESUME TEXT'), -1);
    assert.strictEqual(JSON.stringify(R).indexOf(pr.profile.id), -1);
    assert.strictEqual(R.jobs.length, pr.jobs.length);
    assert.strictEqual(R.skills.length, CM.calc.skillsOnMap(pr).length);
    R.skills.forEach(s => s.evidence.forEach(e => assert(e.quote)));
    assert(R.pay && R.pay.total && R.pay.floor.base);
    assert.strictEqual(R.linkedin.cards.length, CM.LINKEDIN_CARDS.length);
    assert.deepStrictEqual(CM.report.build(jo, data).linkedin.drafts, []);
    const withDraft = JSON.parse(JSON.stringify(pr)); withDraft.linkedin_drafts = [{ id: 'd1', job_id: 'li', example_id: 'headline', label: 'Headline', original: 'Teacher', text: 'Teacher and data fan', date: '2026-12-13' }];
    const D = CM.report.build(CM.record.validate(withDraft).record, data).linkedin.drafts;
    assert.strictEqual(D.length, 1); assert.strictEqual(D[0].source, 'From your LinkedIn PDF'); assert.strictEqual(D[0].text, 'Teacher and data fan');
    assert.strictEqual(CM.report.build(jo, data).pay, null);          // no pay entries: nothing invented
    const blank = CM.report.build(CM.record.newRecord('Test Person'), data);
    assert.strictEqual(blank.jobs.length, 0); assert.strictEqual(blank.skills.length, 0); assert.strictEqual(blank.paths.length, 0); assert.strictEqual(blank.pay, null);
    assert(blank.goals.every(g => g.value === '' || g.value === undefined));
  });

  await t('LinkedIn redrafts: save, replace per example, delete, survive validate; empty text refused', () => {
    const r0 = CM.record.newRecord('Test Person');
    assert(!CM.record.saveLinkedInDraft(r0, { text: '  ' }).ok);
    const a = CM.record.saveLinkedInDraft(r0, { job_id: 'job1', example_id: 'ex1', label: 'x', original: 'o', text: 'Trained 2 hires.' });
    assert(a.ok); assert.strictEqual(a.record.linkedin_drafts.length, 1);
    const b = CM.record.saveLinkedInDraft(a.record, { job_id: 'job1', example_id: 'ex1', text: 'Second version.' });
    assert.strictEqual(b.record.linkedin_drafts.length, 1); assert.strictEqual(b.record.linkedin_drafts[0].text, 'Second version.');
    const v = CM.record.validate(JSON.parse(JSON.stringify(b.record)));
    assert(v.ok); assert.strictEqual(v.record.linkedin_drafts[0].text, 'Second version.');
    assert.strictEqual(CM.record.deleteLinkedInDraft(b.record, b.record.linkedin_drafts[0].id).record.linkedin_drafts.length, 0);
    assert.deepStrictEqual(CM.record.validate(r0).record.linkedin_drafts, []);
  });

  await t('LinkedIn review: dates parse, jobs match by employer, differences flagged, nothing invented', () => {
    assert.deepStrictEqual(CM.linkedin.parseDates('August 2017 - Present (9 years 5 months)'), { start: '2017-08', end: 'present' });
    assert.deepStrictEqual(CM.linkedin.parseDates('January 2015 - June 2018 (3 years 6 months)'), { start: '2015-01', end: '2018-06' });
    assert.deepStrictEqual(CM.linkedin.parseDates('2011 - 2015'), { start: '2011', end: '2015' });
    const rec = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '../data/samples/priya-placeholder.json'), 'utf8'));
    const prof = { headline: 'Project Coordinator at Example Marine Services', about: 'I coordinate projects.',
      positions: [{ title: 'Project Coordinator', company: 'Example Marine Services', dates: 'June 2020 - Present (6 years)', description: 'I moved 3 teams.' },
                  { title: 'Administrative Assistant', company: 'Example Port Logistics', dates: 'January 2015 - June 2018', description: '' },
                  { title: 'Barista', company: 'Cafe', dates: '2010', description: '' }],
      skills: ['Teaching', 'Adaptability'] };
    const r = CM.linkedin.review(prof, rec);
    assert.strictEqual(r.headline.chars, 'Project Coordinator at Example Marine Services'.length);
    const t1 = r.jobs.filter(j => j.title === 'Project Coordinator')[0], t2 = r.jobs.filter(j => j.title === 'Administrative Assistant')[0];
    assert(t1.found); assert.strictEqual(t1.dates, 'same'); assert(t1.li.hasNumber);
    assert(t2.found); assert.strictEqual(t2.dates, 'differs'); assert.strictEqual(t2.li.words, 0);
    assert.strictEqual(r.jobs.filter(j => !j.found).length, 1); // the record job with no employer
    assert.strictEqual(r.extra.length, 1); assert.strictEqual(r.extra[0].company, 'Cafe');
    assert(r.skills.matched.indexOf('Adaptability') >= 0);
    assert.strictEqual(CM.linkedin.review({}, rec).about.present, false);
  });

  console.log(failed ? `${failed} FAILED, ${pass} passed` : `All ${pass} checks passed`);
  process.exit(failed ? 1 : 0);
})();
