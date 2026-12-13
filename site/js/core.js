/* Career Mapper core logic. One global: CM. No DOM, no build step, works in browser and node.
   Signatures are listed in design/api.md. Rules: use only what the user provided; numbers come
   from site/data; a missing value is null here and "Not available" on screen. */
(function (root) {
  'use strict';
  var CM = {};

  // ---------------------------------------------------------------- constants
  CM.NA = 'Not available';
  CM.METRO = { cbsa: '33100', name: 'South Florida', full: 'Miami-Fort Lauderdale-West Palm Beach, FL' };
  CM.GROWTH_BASELINE = 3.5;
  CM.ACTIVITY_CAP = 50;
  CM.MATCH_LABELS = ['Shown', 'Partly shown', 'Gap', 'Not asked'];
  CM.SKILL_NAMES = [
    'Adaptability', 'Computers and information technology', 'Creativity and innovation',
    'Critical and analytical thinking', 'Customer service', 'Detail oriented', 'Fine motor',
    'Interpersonal', 'Leadership', 'Mathematics', 'Mechanical', 'Physical strength and stamina',
    'Problem solving and decision making', 'Project management', 'Science',
    'Speaking and listening', 'Writing and reading'
  ];
  CM.MSG = {
    STORAGE_FAIL: 'This browser would not save your profile. Download your record now so you do not lose it.',
    BAD_FILE: 'That file could not be read. It is not a Career Mapper record, or it is damaged. Nothing was changed.',
    BAD_VERSION: 'That file is from a version this app does not read. Nothing was changed.',
    NAME_REQUIRED: 'Enter a name to continue.',
    NAME_TOO_LONG: 'Use 60 characters or fewer.'
  };
  CM.EXPOSURE_CATEGORIES = ['Low', 'Moderate', 'High', 'Very high'];
  CM.NOTES = {
    PRIVACY: 'Profiles stay in this browser. The only time anything leaves is when you press an AI button: the interviewer chat, \'Suggest a follow-up question\', \'Reword an example for LinkedIn\', reading your LinkedIn PDF, or the Dictate button (your browser\'s speech service hears the audio), or \'Suggest where my skills could transfer\'. Each one sends only the text it needs to an AI service (a PDF has emails, phone numbers and links removed first). Anyone using this browser can open your profiles, so on a shared computer, download your record and delete your profile when you\'re done.',
    BLS_EXPOSURE: 'Exposure shows how much AI could touch this work. BLS says it does not mean job loss or automation. Exposure is relative to other occupations.',
    AI_LABEL: 'Based on how people used Claude on these tasks in early 2025 (Anthropic Economic Index). It shows patterns of use, not a prediction about jobs.',
    AEI_2026: 'Anthropic Economic Index, April to May 2026, Claude.ai, global (not US or South Florida). Time and autonomy are estimates made by Anthropic\'s classifiers. The label above comes from the 2025 task roll-up; the 2026 split needs new cutoffs before it can set a label. BLS exposure categories and the Economic Index are different measures and are never combined into one number.',
    LOCAL_PRICES: '"Same pay at South Florida prices" is the national median divided by (price parity / 100): what that national pay would buy in South Florida. It is not local pay. Local pay is the separate "South Florida median pay" column (BLS OEWS May 2025, Miami-Fort Lauderdale-West Palm Beach metro); where BLS does not publish a figure it shows Not available and is not estimated. Fort Lauderdale alone has no BEA price parity; the figure covers the whole metro.',
    STATE_OUTLOOK: 'Florida outlook: Florida long-term occupational projections, 2024 to 2034 (floridajobs.org). It covers the whole state, not South Florida alone. Occupations missing from that file show Not available. AI exposure is the BLS relative category for every occupation. AI use labels come from the Anthropic Economic Index 2025-03-27 task data; where the tasks of an occupation are not in that data or fewer than 3 tasks could be classified, the label is Not enough data. Related occupations: O*NET 31.0 Database by USDOL/ETA, used under CC BY 4.0; O*NET is a trademark of USDOL/ETA. The BLS skills, national pay and US growth columns are BLS Employment Projections 2025-35. South Florida median pay is BLS OEWS May 2025 for the Miami-Fort Lauderdale-West Palm Beach metro; it is reference data, not your pay.'
  };

  // ---------------------------------------------------------------- util
  var util = CM.util = {};
  // Returns the exact BLS category (case-insensitive match) or null. Unknown or blank is null, never a guess.
  util.exposureCategory = function (v) {
    var x = String(v === null || v === undefined ? '' : v).trim().toLowerCase();
    for (var i = 0; i < CM.EXPOSURE_CATEGORIES.length; i++) if (CM.EXPOSURE_CATEGORIES[i].toLowerCase() === x) return CM.EXPOSURE_CATEGORIES[i];
    return null;
  };
  util.escapeHtml = function (s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  util.today = function () {
    var d = new Date();
    var m = String(d.getMonth() + 1), day = String(d.getDate());
    return d.getFullYear() + '-' + (m.length < 2 ? '0' + m : m) + '-' + (day.length < 2 ? '0' + day : day);
  };
  util.newProfileId = function () {
    var chars = 'abcdefghijklmnopqrstuvwxyz0123456789', out = 'p-';
    var buf = null;
    try {
      if (root.crypto && root.crypto.getRandomValues) { buf = new Uint8Array(8); root.crypto.getRandomValues(buf); }
    } catch (e) { buf = null; }
    for (var i = 0; i < 8; i++) {
      var n = buf ? buf[i] : Math.floor(Math.random() * 256);
      out += chars.charAt(n % chars.length);
    }
    return out;
  };
  util.safeFileName = function (name) {
    var s = String(name === null || name === undefined ? '' : name).replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');
    return s || 'profile';
  };
  util.toNum = function (v) {
    if (typeof v === 'number') return isFinite(v) ? v : null;
    if (typeof v !== 'string') return null;
    var t = v.trim();
    if (t === '') return null;
    var n = Number(t);
    return isFinite(n) ? n : null;
  };
  util.formatMoney = function (n) {
    if (typeof n !== 'number' || !isFinite(n)) return CM.NA;
    var neg = n < 0, s = String(Math.abs(Math.round(n)));
    s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-$' : '$') + s;
  };
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function isStr(v) { return typeof v === 'string'; }
  function str(v, max) { return isStr(v) ? v.slice(0, max || 10000) : ''; }
  function cleanName(v) { return str(v, 500).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function fail(msg) { return { ok: false, error: msg }; }

  // ---------------------------------------------------------------- CSV
  CM.parseCSV = function (text) {
    if (!isStr(text)) return [];
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    var rows = [], row = [], field = '', inQ = false, i = 0, n = text.length, c;
    while (i < n) {
      c = text.charAt(i);
      if (inQ) {
        if (c === '"') {
          if (text.charAt(i + 1) === '"') { field += '"'; i += 2; continue; }
          inQ = false; i++; continue;
        }
        field += c; i++; continue;
      }
      if (c === '"') { inQ = true; i++; continue; }
      if (c === ',') { row.push(field); field = ''; i++; continue; }
      if (c === '\r' || c === '\n') {
        if (c === '\r' && text.charAt(i + 1) === '\n') i++;
        row.push(field); field = ''; rows.push(row); row = []; i++; continue;
      }
      field += c; i++;
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    rows = rows.filter(function (r) { return !(r.length === 1 && r[0].trim() === ''); });
    if (!rows.length) return [];
    var head = rows[0].map(function (h) { return h.trim(); });
    var out = [];
    for (var r = 1; r < rows.length; r++) {
      var o = Object.create(null);
      for (var k = 0; k < head.length; k++) { o[head[k]] = rows[r][k] === undefined ? '' : rows[r][k]; }
      out.push(o);
    }
    return out;
  };

  var REQUIRED = ['metros.csv', 'cost-of-living.csv', 'occupations.csv', 'national-occupations.csv',
    'ai-exposure-outlook.csv', 'bls-skill-names.csv', 'bls-skills.csv', 'ai-labels.csv'];
  var OPTIONAL = ['ai-task-detail.csv', 'aei-2026-context.csv', 'florida-outlook.csv', 'related-occupations.csv', 'local-wages.csv', 'onet-tasks.csv', 'job-titles.csv', 'bls-skill-percentiles.csv'];
  CM.DATA_FILES = { required: REQUIRED.slice(), optional: OPTIONAL.slice() };

  CM.buildData = function (files) {
    var errors = [], warnings = [];
    files = files || {};
    REQUIRED.forEach(function (f) {
      if (!isStr(files[f]) || files[f].trim() === '') errors.push(missingMsg(f));
    });
    OPTIONAL.forEach(function (f) {
      if (!isStr(files[f]) || files[f].trim() === '') warnings.push('The file ' + f + ' is not available, so that part shows "Not available".');
    });
    if (errors.length) return { ok: false, data: null, errors: errors, warnings: warnings };
    var t = {};
    REQUIRED.concat(OPTIONAL).forEach(function (f) { t[f] = isStr(files[f]) ? CM.parseCSV(files[f]) : []; });

    var data = { warnings: warnings, rpp: null, rppYear: null, baseline: null };
    var metro = t['metros.csv'].filter(function (r) { return r.cbsa === CM.METRO.cbsa; })[0];
    if (!metro) errors.push('The file metros.csv has no row for the South Florida area (33100).');
    var col = t['cost-of-living.csv'].filter(function (r) { return r.cbsa === CM.METRO.cbsa; })[0];
    if (col) { data.rpp = util.toNum(col.rpp_all_items); data.rppYear = col.data_year || null; }
    if (data.rpp === null || data.rpp <= 0) { data.rpp = null; warnings.push('The price parity is missing, so adjusted pay shows "Not available".'); }

    data.skillNames = t['bls-skill-names.csv'].map(function (r) { return r.skill; }).filter(Boolean);
    var national = {}, outlook = {};
    t['national-occupations.csv'].forEach(function (r) { national[r.soc] = r; });
    t['ai-exposure-outlook.csv'].forEach(function (r) {
      outlook[r.soc] = r;
      if (data.baseline === null) data.baseline = util.toNum(r.all_occupations_percent_change);
    });
    var top = {};
    t['bls-skills.csv'].forEach(function (r) {
      var rank = util.toNum(r.rank_in_top_3);
      if (rank === null || !r.skill) return;
      (top[r.soc] = top[r.soc] || []).push({ skill: r.skill, rank: rank });
    });
    data.labels = {}; t['ai-labels.csv'].forEach(function (r) { data.labels[r.soc] = r; });
    data.aei = {}; t['aei-2026-context.csv'].forEach(function (r) { data.aei[r.soc] = r; });
    /* O*NET Core task statements (top 8 by importance) for occupations without Anthropic Economic Index task data. */
    data.onetTasks = {}; t['onet-tasks.csv'].forEach(function (r) { (data.onetTasks[r.soc] = data.onetTasks[r.soc] || []).push({ soc: r.soc, task_id: r.task_id, task_type: r.task_type, task: r.task }); });
    data.tasks = {}; t['ai-task-detail.csv'].forEach(function (r) { (data.tasks[r.soc] = data.tasks[r.soc] || []).push(r); });

    var local = {};
    t['local-wages.csv'].forEach(function (r) { local[r.soc] = r; });
    var florida = {};
    t['florida-outlook.csv'].forEach(function (r) { florida[r.soc] = r; });
    /* O*NET related occupations: 10 Primary + 10 Supplemental per occupation, Primary first. */
    data.related = {};
    t['related-occupations.csv'].forEach(function (r) {
      (data.related[r.soc] = data.related[r.soc] || []).push({ soc: r.related_soc, tier: r.tier, index: util.toNum(r.index) });
    });
    /* O*NET job titles (normalized) -> occupations that use the title. Used only to read the job titles the person typed. */
    data.jobTitles = {};
    t['job-titles.csv'].forEach(function (r) { if (r.title && r.socs) data.jobTitles[r.title] = r.socs.split(' '); });
    /* BLS Table 6.5: percentile rank (0 to 100) of every occupation on all 17 skills. */
    data.skillPct = {};
    t['bls-skill-percentiles.csv'].forEach(function (r) {
      var o = {}, n = 0;
      data.skillNames.forEach(function (k) { var v = util.toNum(r[k]); if (v !== null) { o[k] = v; n++; } });
      if (n) data.skillPct[r.soc] = o;
    });
    data.bySoc = {};
    data.occupations = t['occupations.csv'].map(function (o) {
      var nat = national[o.soc] || {}, out = outlook[o.soc] || {}, fl = florida[o.soc] || null, lw = local[o.soc] || null;
      var median = util.toNum(nat.median_annual_wage_2025);
      var growth = util.toNum(out.percent_change !== undefined && out.percent_change !== '' ? out.percent_change : nat.percent_change_2025_35);
      var t3 = (top[o.soc] || []).sort(function (a, b) { return a.rank - b.rank; }).map(function (x) { return x.skill; });
      if (t3.length !== 3 && warnings.length < 20) warnings.push('Occupation ' + o.soc + ' has ' + t3.length + ' top skills in bls-skills.csv, not 3.');
      var occ = {
        soc: o.soc, title: o.title, group: o.group || '',
        medianPay: median, adjustedPay: CM.calc.adjustedPay(median, data.rpp),
        growthPct: growth, growing: CM.calc.isGrowing(growth, data.baseline),
        employment2025: util.toNum(nat.employment_2025_thousands), openings: util.toNum(nat.annual_openings_thousands),
        education: nat.typical_entry_education || '', top3: t3,
        local: lw && util.toNum(lw.annual_median) !== null ? { median: util.toNum(lw.annual_median), p10: util.toNum(lw.annual_p10), p25: util.toNum(lw.annual_p25), p75: util.toNum(lw.annual_p75), p90: util.toNum(lw.annual_p90), employment: util.toNum(lw.employment), area: lw.area, release: lw.release } : null,
        florida: fl ? { base: util.toNum(fl.base_employment), projected: util.toNum(fl.projected_employment), pct: util.toNum(fl.percent_change), openings: util.toNum(fl.annual_openings), period: fl.period } : null, exposure: CM.util.exposureCategory(out.ai_exposure)
      };
      data.bySoc[o.soc] = occ;
      return occ;
    });
    return { ok: errors.length === 0, data: errors.length ? null : data, errors: errors, warnings: warnings };
  };

  function missingMsg(f) {
    return 'The file ' + f + ' could not be loaded. Check that the site files were uploaded, then reload the page.';
  }

  CM.loadData = function (baseUrl, fetchFn) {
    baseUrl = isStr(baseUrl) ? baseUrl : 'data/';
    if (baseUrl && baseUrl.charAt(baseUrl.length - 1) !== '/') baseUrl += '/';
    fetchFn = fetchFn || (root.fetch ? root.fetch.bind(root) : null);
    if (!fetchFn) return Promise.resolve({ ok: false, data: null, errors: ['This browser cannot load the data files. Try a current browser.'] });
    var files = {};
    return Promise.all(REQUIRED.concat(OPTIONAL).map(function (f) {
      return Promise.resolve().then(function () { return fetchFn(baseUrl + f); })
        .then(function (res) { if (!res || !res.ok) throw new Error('missing'); return res.text(); })
        .then(function (txt) { files[f] = txt; })
        .catch(function () { files[f] = null; });
    })).then(function () { return CM.buildData(files); })
      .catch(function () { return { ok: false, data: null, errors: ['The data files could not be read. Reload the page.'] }; });
  };

  // ---------------------------------------------------------------- calc
  var calc = CM.calc = {};
  calc.adjustedPay = function (median, rpp) {
    var m = util.toNum(median), r = util.toNum(rpp);
    if (m === null || r === null || r <= 0) return null;
    return Math.round(m / (r / 100));
  };
  calc.isGrowing = function (pct, baseline) {
    var p = util.toNum(pct);
    var b = baseline === undefined ? CM.GROWTH_BASELINE : util.toNum(baseline);
    if (p === null || b === null) return null;
    return p > b;
  };
  calc.activeEvidence = function (skill) {
    if (!skill || !Array.isArray(skill.evidence)) return [];
    return skill.evidence.filter(function (e) { return e && e.rejected !== true; });
  };
  /* Mentions = separate examples plus self-reported lines. Used only for bubble size, never shown as a score. */
  calc.countMentions = function (skill) {
    var seen = {}, n = 0;
    calc.activeEvidence(skill).forEach(function (e) {
      if (e.source !== 'example' && e.source !== 'self') return;
      var k = e.source === 'self' ? ('s:' + (e.task_id || e.quote)) : (e.example_id || ('q:' + e.quote));
      if (!seen[k]) { seen[k] = true; n++; }
    });
    return n;
  };
  calc.countExamples = function (skill) {
    var seen = {}, n = 0;
    calc.activeEvidence(skill).forEach(function (e) {
      if (e.source !== 'example') return;
      var k = e.example_id || ('q:' + e.quote);
      if (!seen[k]) { seen[k] = true; n++; }
    });
    return n;
  };
  function findExample(record, jobId, exId) {
    var jobs = (record && record.jobs) || [];
    for (var i = 0; i < jobs.length; i++) {
      if (jobId && jobs[i].id !== jobId) continue;
      var acc = jobs[i].accomplishments || [];
      for (var j = 0; j < acc.length; j++) if (acc[j].id === exId) return acc[j];
    }
    return null;
  }
  calc.suggestLevel = function (skill, record) {
    var act = calc.activeEvidence(skill);
    if (!act.length) return 0;
    if (act.every(function (e) { return e.source === 'resume'; })) return 0;
    var level = 1;
    act.forEach(function (e) {
      if (e.source !== 'example') return;
      var ex = findExample(record, e.job_id, e.example_id);
      if (ex && str(ex.my_part).trim() !== '') {
        level = Math.max(level, str(ex.result).trim() !== '' ? 3 : 2);
      }
    });
    return level;
  };
  calc.skillsOnMap = function (record) {
    return ((record && record.skills) || []).filter(function (s) { return calc.activeEvidence(s).length > 0; });
  };
  function findOnMap(record, name) {
    var list = calc.skillsOnMap(record);
    for (var i = 0; i < list.length; i++) if (list[i].name === name) return list[i];
    return null;
  }
  function hasCheck(record, skill, answer) {
    return ((record && record.skill_checks) || []).some(function (c) { return c && c.skill === skill && c.answer === answer; });
  }
  calc.skillLabel = function (record, skillName) {
    var s = findOnMap(record, skillName);
    if (s) {
      if ((s.level === 2 || s.level === 3) && s.confirmed === true && s.context === 'workplace') return 'Shown';
      return 'Partly shown';
    }
    if (hasCheck(record, skillName, 'does not have')) return 'Gap';
    return 'Not asked';
  };
  calc.matchTop3 = function (record, top3) {
    var names = Array.isArray(top3) ? top3 : [];
    var counts = { shown: 0, partly: 0, gap: 0, not_asked: 0 };
    var items = names.map(function (n) {
      var label = calc.skillLabel(record, n);
      if (label === 'Shown') counts.shown++;
      else if (label === 'Partly shown') counts.partly++;
      else if (label === 'Gap') counts.gap++;
      else counts.not_asked++;
      return { skill: n, label: label };
    });
    return { items: items, counts: counts, total: names.length, hasSkills: calc.skillsOnMap(record).length > 0 };
  };
  calc.matchAll = function (record, data) {
    var out = {};
    ((data && data.occupations) || []).forEach(function (o) { out[o.soc] = calc.matchTop3(record, o.top3); });
    return out;
  };
  /* Past jobs -> occupations. A job title the person typed is matched, word for word, to O*NET's list of job titles
     (after lowercasing and dropping punctuation, and a leading Senior/Junior/Lead or a trailing I/II/III if there is no match).
     A title that fits more than 8 occupations is too general to use. Nothing is guessed: no match means no anchor. */
  var LEVEL_WORDS = { senior: 1, junior: 1, sr: 1, jr: 1, lead: 1 };
  function sing(w) {
    if (/ies$/.test(w) && w.length > 4) return w.slice(0, -3) + 'y';
    if (/(ss|us|is)$/.test(w) || !/s$/.test(w)) return w;
    return w.slice(0, -1);
  }
  function normTitle(t) { return String(t || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean).map(function (w, i, a) { return i === a.length - 1 ? sing(w) : w; }); }
  calc.titleOccupations = function (title, data) {
    var map = (data && data.jobTitles) || {}, w = normTitle(title);
    function look(words) { var k = words.join(' '); return map[k] && map[k].length <= 8 ? map[k] : null; }
    var hit = look(w);
    if (!hit && w.length > 1 && LEVEL_WORDS[w[0]]) hit = look(w.slice(1));
    if (!hit && w.length > 1 && /^(i|ii|iii|iv)$/.test(w[w.length - 1])) hit = look(w.slice(0, -1));
    return hit || [];
  };
  /* [{job: title typed, socs: [matching occupations]}] for the person's own jobs. Catch-all "All Other" occupations are not used as anchors. */
  calc.pastJobAnchors = function (record, data) {
    var out = [];
    ((record && record.jobs) || []).forEach(function (j) {
      var socs = calc.titleOccupations(j.title, data).filter(function (s) { return data.bySoc[s] && !/all other/i.test(data.bySoc[s].title); });
      if (socs.length) out.push({ job: String(j.title).trim(), socs: socs });
    });
    return out;
  };
  /* Occupations linked to the person's past jobs: their own past occupations, then O*NET Primary and Supplemental related ones.
     strength = 1 for the occupation itself or a Primary link, 0.5 for Supplemental, divided by how many occupations the job title fits
     (a title that fits 3 occupations gives each a third). The strongest link wins.
     Returns { soc: { kind: 'own'|'Primary'|'Supplemental', strength, from: [job titles] } }. */
  var LINK_WEIGHT = { own: 1, Primary: 1, Supplemental: 0.5 };
  calc.pastJobLinks = function (record, data) {
    var links = {}, rel = (data && data.related) || {};
    function put(soc, kind, job, share) {
      if (!data.bySoc[soc]) return;
      var st = LINK_WEIGHT[kind] / share, cur = links[soc];
      if (!cur || st > cur.strength + 1e-9) links[soc] = { kind: kind, strength: st, from: [job] };
      else if (Math.abs(st - cur.strength) < 1e-9 && cur.from.indexOf(job) < 0) cur.from.push(job);
    }
    calc.pastJobAnchors(record, data).forEach(function (a) {
      a.socs.forEach(function (s) {
        put(s, 'own', a.job, a.socs.length);
        (rel[s] || []).forEach(function (r) { put(r.soc, r.tier, a.job, a.socs.length); });
      });
    });
    return links;
  };
  /* Relevance order for Paths. Uses only the confirmed record (via skillLabel) and BLS data. Score out of about 100:
     coverage = the share of the occupation's skill demand that the person's skills cover. Demand = BLS percentile rank (0 to 100, Table 6.5)
     of the occupation on each of the 17 skills; a Shown skill covers its full percentile, a Partly shown skill half, anything else nothing
     (a Gap, or not asked, adds nothing and nothing is assumed). Then + 15 x the past-job link strength (pastJobLinks, 0 to 1)
     + 3 for each word (up to 3) the occupation title shares with the person's own job titles, two-year goal or new-path note.
     Ties: more top-3 skill points (2 per Shown + 1 per Partly shown skill in the BLS top 3), fewer Gaps, then the listed order.
     If the percentile file is missing, coverage falls back to the top-3 points as a share of 6. With no skills on the map the base score is 0 and the order comes from the past-job links and words alone; returns null only when there is nothing at all to go on. */
  calc.LINK_POINTS = 15; calc.WORD_POINTS = 3; calc.WORD_MAX = 3;
  calc.relevance = function (record, data) {
    var occs = (data && data.occupations) || [], hasSkills = calc.skillsOnMap(record).length > 0;
    var match = calc.matchAll(record, data), pct = (data && data.skillPct) || {}, names = (data && data.skillNames) || [];
    /* Words the person wrote themselves (job titles, two-year goal, new-path note). */
    var STOP = { and: 1, the: 1, for: 1, all: 1, other: 1, except: 1, with: 1, of: 1, to: 1, in: 1, a: 1, an: 1, or: 1 };
    function stems(text) {
      var out = {};
      String(text || '').toLowerCase().split(/[^a-z]+/).forEach(function (w) { if (w.length > 3 && !STOP[w]) out[w.slice(0, 5)] = true; });
      return out;
    }
    var mine = stems(((record.jobs || []).map(function (j) { return j.title; }).concat([(record.goals || {}).two_years, (record.goals || {}).new_path_note])).join(' '));
    var weight = {};
    names.forEach(function (k) { var l = calc.skillLabel(record, k); weight[k] = l === 'Shown' ? 1 : l === 'Partly shown' ? 0.5 : 0; });
    var links = calc.pastJobLinks(record, data), score = {};
    occs.forEach(function (o, i) {
      var m = match[o.soc], pts = 0, words = 0, cov, prof = pct[o.soc];
      Object.keys(stems(o.title)).forEach(function (k) { if (mine[k]) words++; });
      m.items.forEach(function (it) { pts += it.label === 'Shown' ? 2 : it.label === 'Partly shown' ? 1 : 0; });
      if (prof) {
        var num = 0, den = 0;
        names.forEach(function (k) { var v = prof[k] || 0; num += weight[k] * v; den += v; });
        cov = den > 0 ? 100 * num / den : 0;
      } else cov = 100 * pts / 6;
      var lk = links[o.soc] || null, wpts = Math.min(words, calc.WORD_MAX) * calc.WORD_POINTS, lpts = lk ? lk.strength * calc.LINK_POINTS : 0;
      score[o.soc] = { points: pts, coverage: cov, link: lk, linkPoints: lpts, words: words, wordPoints: wpts, total: cov + lpts + wpts, gaps: m.counts.gap, idx: i };
    });
    /* No skills yet: the order still uses what the person did give (past-job links, title and goal words). With none of that either, there is no basis to rank. */
    if (!hasSkills && !occs.some(function (o) { return score[o.soc].total > 0; })) return null;
    var order = occs.slice().sort(function (a, b) {
      var x = score[a.soc], y = score[b.soc];
      return (y.total - x.total) || (y.points - x.points) || (x.gaps - y.gaps) || (x.idx - y.idx);
    });
    return { order: order, score: score, hasSkills: hasSkills };
  };
  /* Occupations related (O*NET 31.0 Related Occupations) to the paths the person answered Yes to or chose.
     Primary links come before Supplemental ones. Returns [{occ, tier, from:[titles]}]. Never a recommendation. */
  calc.relatedToYes = function (record, data) {
    var seeds = ((record && record.paths) || []).filter(function (p) { return p.user_response === 'yes' || p.chosen; }).map(function (p) { return p.soc; });
    var rel = (data && data.related) || {}, seen = {}, out = [];
    seeds.forEach(function (s) { seen[s] = true; });
    ['Primary', 'Supplemental'].forEach(function (tier) {
      seeds.forEach(function (s) {
        (rel[s] || []).forEach(function (r) {
          var o = data.bySoc[r.soc];
          if (r.tier !== tier || !o) return;
          if (seen[r.soc]) { if (!seen[r.soc].from) return; seen[r.soc].from.push(data.bySoc[s] ? data.bySoc[s].title : s); return; }
          seen[r.soc] = { occ: o, tier: tier, from: [data.bySoc[s] ? data.bySoc[s].title : s] };
          out.push(seen[r.soc]);
        });
      });
    });
    return out;
  };
  calc.whereUsed = function (skillName, data) {
    var res = { skill: skillName, socs: [], titles: [], count: 0, growingCount: 0, labelCounts: {}, exposureCounts: {}, exposure: CM.NA };
    ((data && data.occupations) || []).forEach(function (o) {
      if (o.top3.indexOf(skillName) < 0) return;
      res.socs.push(o.soc); res.titles.push(o.title);
      if (o.growing === true) res.growingCount++;
      var lab = CM.labels.aiLabel(data, o.soc).label;
      res.labelCounts[lab] = (res.labelCounts[lab] || 0) + 1;
      if (o.exposure) res.exposureCounts[o.exposure] = (res.exposureCounts[o.exposure] || 0) + 1;
    });
    res.count = res.socs.length;
    var parts = CM.EXPOSURE_CATEGORIES.filter(function (c) { return res.exposureCounts[c]; })
      .map(function (c) { return res.exposureCounts[c] + ' ' + c; });
    if (parts.length) res.exposure = parts.join(', ');
    return res;
  };
  calc.relatedSkills = function (record, skillName) {
    var mine = {};
    var s = findOnMap(record, skillName);
    if (!s) return [];
    calc.activeEvidence(s).forEach(function (e) { if (e.example_id) mine[e.example_id] = true; });
    return calc.skillsOnMap(record).filter(function (o) {
      return o.name !== skillName && calc.activeEvidence(o).some(function (e) { return e.example_id && mine[e.example_id]; });
    }).map(function (o) { return o.name; });
  };
  /* Suggested tasks for one skill on the map. Source: O*NET task statements (onet-tasks.csv: top 8 Core tasks by importance; the first 15 occupations use their ai-task-detail.csv rows) of the occupations
     where this skill is a top-3 BLS skill. Never counted as evidence; only the user's own answer changes status. */
  calc.suggestionsFor = function (record, data, skillName, max) {
    var limit = max || 3, lists = [];
    /* Occupations whose BLS top 3 skills the person shows most come first (the order Skills Map suggestions have always used), and ties
       keep the Paths relevance order, so the suggestions come from work near theirs. */
    var rel = calc.relevance(record, data), pool = ((data && data.occupations) || []);
    if (rel) pool = rel.order.map(function (o, i) { return { o: o, i: i }; }).sort(function (a, b) { return (rel.score[b.o.soc].points - rel.score[a.o.soc].points) || (a.i - b.i); }).map(function (x) { return x.o; });
    pool.forEach(function (o) {
      if (o.top3.indexOf(skillName) < 0) return;
      var rows = ((data.onetTasks && data.onetTasks[o.soc]) || (data.tasks && data.tasks[o.soc]) || []).slice().sort(function (a, b) {
        return (a.task_type === 'Core' ? 0 : 1) - (b.task_type === 'Core' ? 0 : 1) || util.toNum(a.task_id) - util.toNum(b.task_id);
      });
      lists.push({ soc: o.soc, title: o.title, rows: rows });
    });
    var seen = {}, out = [], i = 0, progressed = true;
    while (out.length < limit && progressed) {
      progressed = false;
      for (var k = 0; k < lists.length && out.length < limit; k++) {
        var r = lists[k].rows[i];
        if (!r) continue;
        progressed = true;
        if (seen[r.task]) continue;
        seen[r.task] = true;
        out.push({ skill: skillName, task_id: String(r.task_id), task: r.task, soc: lists[k].soc, occupation: lists[k].title, status: 'new', where: null });
      }
      i++;
    }
    var saved = (record && record.suggestions) || [];
    out.forEach(function (x) {
      var m = saved.filter(function (y) { return y.skill === x.skill && y.task_id === x.task_id; })[0];
      if (!m) return;
      if (m.status === 'confirmed') {
        var sk = ((record && record.skills) || []).filter(function (q) { return q.name === x.skill; })[0];
        var live = sk && calc.activeEvidence(sk).some(function (e) { return e.task_id === x.task_id; });
        if (!live) return; // the user rejected that evidence: back to a plain suggestion
      }
      x.status = m.status; x.where = m.where || null;
    });
    return out;
  };
  calc.suggestionCount = function (record, data, skillName) {
    return calc.suggestionsFor(record, data, skillName).filter(function (x) { return x.status === 'new'; }).length;
  };
  calc.notOnMap = function (record, data) {
    var names = (data && data.skillNames) || CM.SKILL_NAMES;
    return names.filter(function (n) { return !findOnMap(record, n); });
  };

  // ---------------------------------------------------------------- labels
  var labels = CM.labels = {};
  labels.aiLabel = function (data, soc) {
    var r = data && data.labels && data.labels[soc];
    if (!r || !str(r.label).trim()) return { available: false, label: CM.NA, reason: '', release: '', kept: false, keptNote: '', automationShare: null, augmentationShare: null };
    return {
      available: true, label: r.label, reason: r.label_reason || '', release: r.release || '', kept: r.kept_earlier_label === 'yes', keptNote: r.kept_earlier_label === 'yes' ? (r.crosswalk_note || '') : '',
      automationShare: util.toNum(r.automation_share), augmentationShare: util.toNum(r.augmentation_share)
    };
  };
  labels.taskList = function (data, soc) {
    var out = { 'Mostly automation': [], 'Mostly augmentation': [], 'Seen but unclassified': [], 'Not seen': [] };
    ((data && data.tasks && data.tasks[soc]) || []).forEach(function (r) {
      var m = r.mode || '';
      if (m === 'Mostly automation') out['Mostly automation'].push(r.task);
      else if (m === 'Mostly augmentation') out['Mostly augmentation'].push(r.task);
      else if (m.indexOf('Seen') === 0) out['Seen but unclassified'].push(r.task);
      else if (m.indexOf('Not seen') === 0) out['Not seen'].push(r.task);
    });
    return out;
  };
  labels.aeiContext = function (data, soc) {
    var r = data && data.aei && data.aei[soc];
    if (!r) return null;
    return {
      sharePct: util.toNum(r.share_of_claude_ai_conversations_pct), workUsePct: util.toNum(r.work_use_pct),
      humanOnlyHours: util.toNum(r.estimated_human_only_time_hours), withAiMinutes: util.toNum(r.estimated_human_with_ai_time_minutes),
      autonomy: util.toNum(r.ai_autonomy_mean_1_5), automationPct: util.toNum(r.automation_pct),
      augmentationPct: util.toNum(r.augmentation_pct), release: r.release || '', geography: 'global', estimated: true
    };
  };
  labels.exposure = function (data, soc) {
    var o = data && data.bySoc && data.bySoc[soc];
    return (o && o.exposure) || CM.NA;
  };

  // ---------------------------------------------------------------- suggestSkills
  var KEYWORDS = {
    'Leadership': ['\\bled\\b', '\\blead(?:s|ing|er|ership)?\\b', '\\btaught\\b', '\\btrained\\b', '\\bsupervis\\w*', '\\bmentor\\w*'],
    'Writing and reading': ['\\bchecklists?\\b', '\\bwrote\\b', '\\bwriting\\b', '\\breports?\\b', '\\bdocumented\\b'],
    'Customer service': ['\\bcustomers?\\b', '\\bmembers?\\b', '\\bguests?\\b', '\\bclients?\\b'],
    'Critical and analytical thinking': ['\\banaly\\w*', '\\bpatterns?\\b', '\\bdata\\b'],
    'Mathematics': ['\\bmath\\w*', '\\bbudgets?\\b', '\\bcalculat\\w*'],
    'Computers and information technology': ['\\bexcel\\b', '\\bsystems?\\b', '\\bsoftware\\b', '\\bspreadsheets?\\b', '\\bdatabases?\\b'],
    'Speaking and listening': ['\\bpresent(?:ed|ation|ations)\\b', '\\bpublic speaking\\b', '\\blistened\\b', '\\bspoke\\b'],
    'Project management': ['\\bdeadlines?\\b', '\\bproject\\b', '\\bschedul\\w*'],
    'Problem solving and decision making': ['\\bsolved\\b', '\\bdecided\\b', '\\bproblems?\\b'],
    'Detail oriented': ['\\bdetails?\\b', '\\baccura\\w*', '\\bdouble-checked\\b'],
    'Interpersonal': ['\\bteamwork\\b', '\\bcollaborat\\w*', '\\bconflicts?\\b'],
    'Adaptability': ['\\badapt\\w*'],
    'Creativity and innovation': ['\\bcreated\\b', '\\bdesigned\\b', '\\binvent\\w*'],
    'Mechanical': ['\\brepair\\w*', '\\bmachinery\\b'],
    'Fine motor': ['\\bassembl\\w*'],
    'Physical strength and stamina': ['\\blifting\\b', '\\bheavy\\b'],
    'Science': ['\\bresearch\\w*', '\\bexperiment\\w*', '\\blab\\b']
  };
  var KEYWORD_RE = {};
  Object.keys(KEYWORDS).forEach(function (k) { KEYWORD_RE[k] = KEYWORDS[k].map(function (s) { return new RegExp(s, 'gi'); }); });

  CM.suggestSkills = function (text, opts) {
    if (!isStr(text) || text.trim() === '') return [];
    var skip = {};
    ((opts && Array.isArray(opts.rejected)) ? opts.rejected : []).forEach(function (n) { skip[n] = true; });
    var out = [];
    CM.SKILL_NAMES.forEach(function (name) {
      if (skip[name]) return;
      var words = [], seen = {};
      KEYWORD_RE[name].forEach(function (re) {
        re.lastIndex = 0;
        var m;
        while ((m = re.exec(text.slice(0, 20000))) !== null) {
          var w = m[0].toLowerCase();
          if (!seen[w]) { seen[w] = true; words.push(w); }
          if (m[0].length === 0) re.lastIndex++;
        }
      });
      if (words.length) out.push({ skill: name, words: words });
    });
    return out;
  };

  // ---------------------------------------------------------------- record
  var rec = CM.record = {};
  var ENERGY = ['energizes', 'neutral', 'drains', 'not asked'];
  var CONTEXT = ['workplace', 'formal training', 'personal or volunteer'];
  var INDEP = ['with help', 'on own', 'led or taught others', ''];
  var SOURCES = ['example', 'self', 'resume'];

  function plain(v, depth) {
    if (depth > 6) return null;
    if (v === null || typeof v === 'boolean') return v;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    if (isStr(v)) return v.slice(0, 5000);
    if (Array.isArray(v)) return v.slice(0, 200).map(function (x) { return plain(x, depth + 1); });
    if (typeof v === 'object') {
      var o = {};
      Object.keys(v).slice(0, 50).forEach(function (k) {
        if (k === '__proto__' || k === 'constructor' || k === 'prototype') return;
        o[k] = plain(v[k], depth + 1);
      });
      return o;
    }
    return null;
  }
  function strList(v, max) { return Array.isArray(v) ? v.slice(0, 200).filter(isStr).map(function (s) { return s.slice(0, max || 2000); }) : []; }
  function dateStr(v) { return isStr(v) && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : ''; }
  function monthOrNull(v) { return isStr(v) && /^(\d{4}-\d{2}|present)$/.test(v) ? v : null; }
  function earn(v) {
    if (!v || typeof v !== 'object') return null;
    var a = util.toNum(v.amount);
    if (a === null || (v.unit !== 'hourly' && v.unit !== 'yearly')) return null;
    return { amount: a, unit: v.unit };
  }

  function sanitizeJob(j, i) {
    j = (j && typeof j === 'object') ? j : {};
    var rv = (j.reader_view && typeof j.reader_view === 'object') ? j.reader_view : {};
    return {
      id: /^[A-Za-z0-9_-]{1,40}$/.test(j.id) ? j.id : 'job' + (i + 1),
      employer: str(j.employer, 500), title: str(j.title, 500), title_changes: str(j.title_changes, 2000),
      start: monthOrNull(j.start), end: monthOrNull(j.end),
      found_how: str(j.found_how), why_taken: str(j.why_taken), duties: strList(j.duties),
      org: str(j.org), hired_vs_did: str(j.hired_vs_did), work_products: str(j.work_products),
      first_month: str(j.first_month), benefits: str(j.benefits), money_lessons: str(j.money_lessons), proudest: str(j.proudest), undersold: str(j.undersold),
      lessons: str(j.lessons), keep_drop: str(j.keep_drop), learned_from: str(j.learned_from), team_climate: str(j.team_climate), took_with: str(j.took_with), growth: str(j.growth),
      accomplishments: (Array.isArray(j.accomplishments) ? j.accomplishments.slice(0, 200) : []).filter(function (a) { return a && typeof a === 'object'; }).map(function (a, k) {
        return { id: /^[A-Za-z0-9_-]{1,40}$/.test(a.id) ? a.id : 'ex' + (i + 1) + '_' + (k + 1), problem: str(a.problem), my_part: str(a.my_part), tools: strList(a.tools, 200), result: str(a.result) };
      }),
      joy: str(j.joy), drain: str(j.drain), would_repeat: str(j.would_repeat), how_ended: str(j.how_ended),
      earnings_start: earn(j.earnings_start), negotiated: (j.negotiated === 'yes' || j.negotiated === 'no') ? j.negotiated : null,
      earnings_end: earn(j.earnings_end),
      reader_view: { points_toward: str(rv.points_toward), provable: str(rv.provable), attention: str(rv.attention), possible_confusion: str(rv.possible_confusion), surprise: str(rv.surprise), resume_hides: str(rv.resume_hides) },
      mode: j.mode === 'quick' ? 'quick' : 'full', skipped: strList(j.skipped, 100), confirmed: j.confirmed === true, deferred: j.deferred === true && j.confirmed !== true
    };
  }
  // Highest level the evidence allows: resume-only or no active entry 0; self-reported without an example 1; any active example entry 3.
  function maxLevelOf(skill) {
    var ev = (skill && Array.isArray(skill.evidence) ? skill.evidence : []).filter(function (e) { return e && e.rejected !== true; });
    if (ev.some(function (e) { return e.source === 'example'; })) return 3;
    if (ev.some(function (e) { return e.source === 'self'; })) return 1;
    return 0;
  }
  function sanitizeSkill(s) {
    if (!s || typeof s !== 'object' || !cleanName(s.name)) return null;
    var ev = (Array.isArray(s.evidence) ? s.evidence.slice(0, 200) : []).filter(function (e) {
      return e && typeof e === 'object' && SOURCES.indexOf(e.source) >= 0 && str(e.quote).trim() !== '';
    }).map(function (e) {
      return { example_id: str(e.example_id, 40), job_id: str(e.job_id, 40), source: e.source, quote: str(e.quote, 3000), rejected: e.rejected === true, task_id: str(e.task_id, 20) };
    });
    if (!ev.length) return null; // a skill with no entry is not saved
    var lvl = util.toNum(s.level);
    var cap = maxLevelOf({ evidence: ev });
    return {
      name: cleanName(s.name).slice(0, 100), type: ['skill', 'tool', 'knowledge'].indexOf(s.type) >= 0 ? s.type : 'skill',
      level: Math.min(lvl !== null && lvl >= 0 && lvl <= 3 ? Math.floor(lvl) : 0, cap),
      context: CONTEXT.indexOf(s.context) >= 0 ? s.context : 'workplace',
      independence: INDEP.indexOf(s.independence) >= 0 ? s.independence : '',
      last_used: util.toNum(s.last_used), energy: ENERGY.indexOf(s.energy) >= 0 ? s.energy : 'not asked',
      confirmed: s.confirmed === true, evidence: ev
    };
  }

  var LI_STATUSES = ['todo', 'done', 'skip'];
  /* Saved LinkedIn redrafts of the user's own examples. Text the user accepted (and may have edited); nothing else is stored. */
  function sanitizeLinkedInDrafts(v) {
    return (Array.isArray(v) ? v.slice(0, 60) : []).filter(function (x) {
      return x && typeof x === 'object' && typeof x.text === 'string' && x.text.trim() !== '';
    }).map(function (x, i) {
      return { id: /^[A-Za-z0-9_-]{1,40}$/.test(x.id) ? x.id : 'lid' + (i + 1), job_id: str(x.job_id, 40), example_id: str(x.example_id, 40),
        label: str(x.label, 160), original: str(x.original, 1500), text: str(x.text, 1500), date: dateStr(x.date) };
    });
  }
  function liIds() { return (CM.LINKEDIN_CARDS || []).map(function (c) { return c.id; }); }
  function sanitizeLinkedIn(v) {
    var ids = liIds(), seen = {};
    return (Array.isArray(v) ? v.slice(0, 100) : []).filter(function (x) {
      if (!x || typeof x !== 'object' || ids.indexOf(x.card) < 0 || LI_STATUSES.indexOf(x.status) < 0 || seen[x.card]) return false;
      seen[x.card] = true; return true;
    }).map(function (x) { return { card: x.card, status: x.status }; });
  }

  // Whitelist copy: unknown keys (and any age, race, health, address, phone field) are dropped.
  rec.validate = function (obj) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, record: null, error: CM.MSG.BAD_FILE };
    if (obj.version !== 1) return { ok: false, record: null, error: (typeof obj.version === 'number' || isStr(obj.version)) && obj.profile ? CM.MSG.BAD_VERSION : CM.MSG.BAD_FILE };
    var p = obj.profile;
    if (!p || typeof p !== 'object' || !isStr(p.id) || !/^p-[a-z0-9]{1,40}$/.test(p.id)) return { ok: false, record: null, error: CM.MSG.BAD_FILE };
    var name = cleanName(p.name);
    if (!name) return { ok: false, record: null, error: CM.MSG.BAD_FILE };
    var g = (obj.goals && typeof obj.goals === 'object') ? obj.goals : {};
    var chosenSeen = false;
    var out = {
      version: 1,
      profile: { id: p.id, name: name.slice(0, 60), created: dateStr(p.created), sample: p.sample === true },
      updated: dateStr(obj.updated), reason_for_visit: str(obj.reason_for_visit), resume_text: str(obj.resume_text, 60000),
      jobs: (Array.isArray(obj.jobs) ? obj.jobs.slice(0, 100) : []).map(sanitizeJob),
      skills: (Array.isArray(obj.skills) ? obj.skills.slice(0, 300) : []).map(sanitizeSkill).filter(Boolean),
      training: plain(Array.isArray(obj.training) ? obj.training : [], 0),
      goals: { two_years: str(g.two_years), new_path_note: str(g.new_path_note, 2000), priorities: strList(g.priorities, 200), limits: strList(g.limits, 500), metros: [CM.METRO.cbsa],
        timing: str(g.timing), level: str(g.level), environment: str(g.environment), dealbreakers: str(g.dealbreakers), money: str(g.money), origin_story: str(g.origin_story), patterns: str(g.patterns) },
      parking_lot: plain(Array.isArray(obj.parking_lot) ? obj.parking_lot : [], 0),
      paths: (Array.isArray(obj.paths) ? obj.paths.slice(0, 50) : []).filter(function (x) { return x && typeof x === 'object' && isStr(x.soc); }).map(function (x) {
        var chosen = x.chosen === true && !chosenSeen && x.user_response === 'yes';
        if (chosen) chosenSeen = true;
        return { soc: x.soc.slice(0, 20), title: str(x.title, 300), why: str(x.why, 3000), trade_offs: str(x.trade_offs, 3000),
          user_response: ['yes', 'no', 'none'].indexOf(x.user_response) >= 0 ? x.user_response : 'none', chosen: chosen };
      }),
      suggestions: (Array.isArray(obj.suggestions) ? obj.suggestions.slice(0, 300) : []).filter(function (x) {
        return x && isStr(x.skill) && isStr(x.task_id) && ['confirmed', 'dropped'].indexOf(x.status) >= 0;
      }).map(function (x) {
        var w = x.where && typeof x.where === 'object' ? x.where : null;
        return { skill: x.skill.slice(0, 100), task_id: x.task_id.slice(0, 20), status: x.status,
          where: w && ['job', 'school project', 'personal project'].indexOf(w.kind) >= 0
            ? { kind: w.kind, job_id: w.kind === 'job' && isStr(w.job_id) ? w.job_id.slice(0, 40) : '', note: str(w.note, 300) } : null };
      }),
      linkedin: sanitizeLinkedIn(obj.linkedin),
      linkedin_drafts: sanitizeLinkedInDrafts(obj.linkedin_drafts),
      pay: CM.sanitizePay(obj.pay),
      skill_checks: (Array.isArray(obj.skill_checks) ? obj.skill_checks.slice(0, 100) : []).filter(function (c) {
        return c && isStr(c.skill) && ['has', 'does not have', 'skipped'].indexOf(c.answer) >= 0;
      }).map(function (c) { return { skill: c.skill.slice(0, 100), answer: c.answer }; }),
      activity: (Array.isArray(obj.activity) ? obj.activity : []).filter(function (a) { return a && isStr(a.action); })
        .slice(0, CM.ACTIVITY_CAP).map(function (a) { return { date: dateStr(a.date), action: a.action.slice(0, 300) }; })
    };
    if (!Array.isArray(out.training)) out.training = [];
    if (!Array.isArray(out.parking_lot)) out.parking_lot = [];
    return { ok: true, record: out, error: '' };
  };

  /* status: 'confirmed', 'dropped' or 'new' (removes the entry and any evidence it added).
     'confirmed' needs where {kind, job_id, note}: saving where the user did it IS the confirmation, and adds one Self-reported
     evidence line (level 1) to that skill, marked with the suggestion's task_id. It never creates a skill and never sets level 2 or 3. */
  rec.setSuggestion = function (record, skill, taskId, status, where, taskText) {
    var r = JSON.parse(JSON.stringify(record)), tid = String(taskId);
    var sk = (r.skills || []).filter(function (x) { return x.name === skill; })[0];
    r.suggestions = (r.suggestions || []).filter(function (x) { return !(x.skill === skill && x.task_id === tid); });
    if (sk) sk.evidence = (sk.evidence || []).filter(function (e) { return e.task_id !== tid; });
    if (status === 'confirmed') {
      var kinds = { 'job': 'in a job', 'school project': 'in a school project', 'personal project': 'in a personal project' };
      if (!sk) return fail('That skill is not on your map.');
      if (!where || !kinds[where.kind]) return fail('Choose where you did it first.');
      if (!str(taskText).trim()) return fail('That suggestion has no text.');
      var job = where.kind === 'job' ? (r.jobs || []).filter(function (j) { return j.id === where.job_id; })[0] : null;
      var label = kinds[where.kind] + (job ? ' (' + (job.title || 'job') + (job.employer ? ', ' + job.employer : '') + ')' : '');
      var note = str(where.note, 300).trim();
      sk.evidence.push({ example_id: '', job_id: job ? job.id : '', source: 'self', rejected: false, task_id: tid,
        quote: 'Confirmed from a suggested task, ' + label + ': ' + str(taskText, 2000) + (note ? ' Note: ' + note : '') });
      r.suggestions.push({ skill: skill, task_id: tid, status: 'confirmed', where: { kind: where.kind, job_id: job ? job.id : '', note: note } });
    } else if (status === 'dropped') {
      r.suggestions.push({ skill: skill, task_id: tid, status: 'dropped', where: null });
    }
    if (sk) sk.level = sk.confirmed ? Math.max(sk.level || 0, status === 'confirmed' ? 1 : 0) : calc.suggestLevel(sk, r);
    var v = rec.validate(r);
    return v.ok ? { ok: true, record: v.record, error: '' } : { ok: false, record: null, error: v.error };
  };

  rec.newRecord = function (name) {
    var today = util.today();
    return {
      version: 1, profile: { id: util.newProfileId(), name: cleanName(name).slice(0, 60), created: today, sample: false },
      updated: today, reason_for_visit: '', resume_text: '', jobs: [], skills: [], training: [],
      goals: { two_years: '', priorities: [], limits: [], metros: [CM.METRO.cbsa] }, parking_lot: [], paths: [],
      skill_checks: [], suggestions: [], linkedin: [], linkedin_drafts: [], pay: CM.sanitizePay(null), activity: [{ date: today, action: 'Profile created' }]
    };
  };

  rec.cleanResumeText = function (text) {
    if (!isStr(text)) return '';
    var t = text;
    t = t.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '');
    t = t.replace(/(?:\+?1[\s.-]?)?(?:\(\d{3}\)|\b\d{3})[\s.-]?\d{3}[\s.-]?\d{4}\b/g, '');
    t = t.replace(/\b\d{1,6}\s+(?:[A-Z][A-Za-z0-9.]*\s+){0,3}(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Drive|Dr|Lane|Ln|Court|Ct|Way|Place|Pl|Highway|Hwy|Terrace|Circle)\b\.?(?:,?\s*(?:Apt|Suite|Ste|Unit|#)\.?\s*\w+)?/g, '');
    return t.replace(/[ \t]+\n/g, '\n').replace(/[ \t]{2,}/g, ' ');
  };

  rec.addActivity = function (record, action, date) {
    var r = clone(record);
    r.activity = Array.isArray(r.activity) ? r.activity : [];
    r.activity.unshift({ date: dateStr(date) || util.today(), action: str(action, 300) });
    r.activity = r.activity.slice(0, CM.ACTIVITY_CAP);
    return r;
  };
  function findJob(r, id) { return (r.jobs || []).filter(function (j) { return j.id === id; })[0] || null; }
  function nextId(prefix, ids) {
    var max = 0;
    ids.forEach(function (id) { var m = new RegExp('^' + prefix + '(\\d+)$').exec(id || ''); if (m) max = Math.max(max, Number(m[1])); });
    return prefix + (max + 1);
  }
  rec.addJob = function (record, f) {
    f = f || {};
    var title = cleanName(f.title);
    if (!title) return fail('A job needs a title, or say it is a project and give it a name.');
    var r = clone(record);
    var id = nextId('job', (r.jobs || []).map(function (j) { return j.id; }));
    r.jobs.push(sanitizeJob({ id: id, title: title, employer: cleanName(f.employer), start: f.start, end: f.end, mode: f.mode }, r.jobs.length));
    return { ok: true, record: r, id: id };
  };
  /* Put a job aside (true) or pick it back up (false). A confirmed job cannot be set aside. */
  rec.setJobDeferred = function (record, jobId, on) {
    var r = clone(record), j = findJob(r, jobId);
    if (!j) return fail('That job is not in this record.');
    if (j.confirmed) return fail('A confirmed job cannot be set aside. Use Edit in My Record.');
    j.deferred = !!on;
    return { ok: true, record: r };
  };
  /* Remove a job that has not been confirmed yet. Confirmed jobs have skills behind them, so they stay. */
  rec.removeJob = function (record, jobId) {
    var r = clone(record), j = findJob(r, jobId);
    if (!j) return fail('That job is not in this record.');
    if (j.confirmed) return fail('A confirmed job has skills behind it, so it cannot be removed here.');
    r.jobs = r.jobs.filter(function (x) { return x.id !== jobId; });
    return { ok: true, record: r };
  };
  /* What deleting a job would take with it: evidence lines from that job, skills left with no evidence, and saved LinkedIn drafts. */
  rec.deleteJobImpact = function (record, jobId) {
    var evidence = 0, gone = [], hit = [];
    ((record && record.skills) || []).forEach(function (sk) {
      var mine = (sk.evidence || []).filter(function (e) { return e.job_id === jobId; }).length;
      if (!mine) return;
      evidence += mine; hit.push(sk.name);
      if ((sk.evidence || []).length === mine) gone.push(sk.name);
    });
    var drafts = ((record && record.linkedin_drafts) || []).filter(function (d) { return d.job_id === jobId; }).length;
    return { evidence: evidence, skills: hit, removedSkills: gone, drafts: drafts };
  };
  /* Delete any job, confirmed or not. Evidence taken from it goes too; a skill with no evidence left leaves the map;
     a skill with other evidence stays and its level is capped to what that evidence allows. */
  rec.deleteJob = function (record, jobId) {
    var r = clone(record), j = findJob(r, jobId);
    if (!j) return fail('That job is not in this record.');
    var title = j.title || 'Untitled';
    r.jobs = r.jobs.filter(function (x) { return x.id !== jobId; });
    r.skills = (r.skills || []).map(function (sk) {
      sk.evidence = (sk.evidence || []).filter(function (e) { return e.job_id !== jobId; });
      return sk;
    }).filter(function (sk) { return sk.evidence.length > 0 || !(record.skills || []).some(function (o) { return o.name === sk.name && (o.evidence || []).some(function (e) { return e.job_id === jobId; }); }); });
    r.skills.forEach(function (sk) { if (sk.evidence.length) sk.level = Math.min(sk.level, maxLevelOf(sk)); });
    if (Array.isArray(r.linkedin_drafts)) r.linkedin_drafts = r.linkedin_drafts.filter(function (d) { return d.job_id !== jobId; });
    return { ok: true, record: rec.addActivity(r, 'Deleted job: ' + title) };
  };
  rec.confirmJob = function (record, jobId) {
    var r = clone(record), j = findJob(r, jobId);
    if (!j) return fail('That job is not in this record.');
    j.confirmed = true; j.deferred = false;
    return { ok: true, record: rec.addActivity(r, 'Confirmed job: ' + (j.title || 'Untitled')) };
  };
  rec.addExample = function (record, jobId, f) {
    f = f || {};
    var r = clone(record), j = findJob(r, jobId);
    if (!j) return fail('That job is not in this record.');
    if (![f.problem, f.my_part, f.result].some(function (x) { return isStr(x) && x.trim() !== ''; })) return fail('Write at least one line about what happened.');
    var ids = [];
    r.jobs.forEach(function (jj) { (jj.accomplishments || []).forEach(function (a) { ids.push(a.id); }); });
    var id = nextId('ex', ids);
    j.accomplishments.push({ id: id, problem: str(f.problem), my_part: str(f.my_part), tools: strList(f.tools, 200), result: str(f.result) });
    return { ok: true, record: r, id: id };
  };

  rec.maxLevel = maxLevelOf;
  function intLevel(v) { var n = util.toNum(v); return n !== null && n >= 0 && n <= 3 ? Math.floor(n) : null; }
  rec.addSkillEvidence = function (record, f) {
    f = f || {};
    var name = cleanName(f.name).slice(0, 100), quote = str(f.quote, 3000).trim();
    if (!name) return fail('A skill needs a name.');
    if (!quote) return fail('A skill needs at least one example or resume line behind it.');
    if (SOURCES.indexOf(f.source) < 0) return fail('Say where this came from: example, self or resume.');
    var r = clone(record), jobId = '', exId = '';
    if (f.source !== 'resume') {
      var j = findJob(r, f.jobId);
      if (!j) return fail('That job is not in this record.');
      jobId = j.id;
    }
    if (f.source === 'example') {
      if (!findExample(r, jobId, f.exampleId)) return fail('That example is not in this record.');
      exId = f.exampleId;
    }
    var skill = (r.skills || []).filter(function (s) { return s.name === name; })[0];
    if (!skill) {
      skill = { name: name, type: ['skill', 'tool', 'knowledge'].indexOf(f.type) >= 0 ? f.type : 'skill', level: 0,
        context: CONTEXT.indexOf(f.context) >= 0 ? f.context : 'workplace', independence: INDEP.indexOf(f.independence) >= 0 ? f.independence : '',
        last_used: null, energy: ENERGY.indexOf(f.energy) >= 0 ? f.energy : 'not asked', confirmed: false, evidence: [] };
      r.skills.push(skill);
    }
    var dup = skill.evidence.some(function (e) {
      if (f.source === 'example') return e.source === 'example' && e.example_id === exId && e.job_id === jobId;
      return e.source === f.source && e.job_id === jobId && e.quote === quote;
    });
    if (!dup) skill.evidence.push({ example_id: exId, job_id: jobId, source: f.source, quote: quote, rejected: false });
    var lvl = intLevel(f.level);
    if (lvl !== null) { skill.level = Math.min(lvl, maxLevelOf(skill)); if (f.confirmed === true) skill.confirmed = true; }
    else if (!skill.confirmed) skill.level = calc.suggestLevel(skill, r);
    return { ok: true, record: r, added: !dup };
  };
  rec.setSkillLevel = function (record, name, level) {
    var lvl = intLevel(level);
    if (lvl === null) return fail('Level must be 0, 1, 2 or 3.');
    var r = clone(record), s = (r.skills || []).filter(function (x) { return x.name === name; })[0];
    if (!s) return fail('That skill is not in this record.');
    s.level = Math.min(lvl, maxLevelOf(s)); s.confirmed = true;
    return { ok: true, record: r };
  };
  function flipEvidence(record, name, index, rejected) {
    var r = clone(record), s = (r.skills || []).filter(function (x) { return x.name === name; })[0];
    if (!s) return fail('That skill is not in this record.');
    var e = s.evidence[index];
    if (!e) return fail('That entry is not in this record.');
    if ((e.rejected === true) === rejected) return fail(rejected ? 'That entry is already rejected.' : 'That entry is not rejected.');
    e.rejected = rejected;
    if (!s.confirmed) s.level = calc.suggestLevel(s, r);
    return { ok: true, record: rec.addActivity(r, (rejected ? 'Skill tag rejected: ' : 'Skill tag restored: ') + name) };
  }
  rec.rejectEvidence = function (record, name, index) { return flipEvidence(record, name, index, true); };
  rec.restoreEvidence = function (record, name, index) { return flipEvidence(record, name, index, false); };

  rec.setSkillCheck = function (record, skill, answer) {
    if (!isStr(skill) || !skill.trim()) return fail('A skill name is needed.');
    if (['has', 'does not have', 'skipped'].indexOf(answer) < 0) return fail('Answer must be has, does not have or skipped.');
    var r = clone(record);
    r.skill_checks = (r.skill_checks || []).filter(function (c) { return c.skill !== skill; });
    r.skill_checks.push({ skill: skill, answer: answer });
    return { ok: true, record: r };
  };
  rec.markGap = function (record, skill) { return rec.setSkillCheck(record, skill, 'does not have'); };
  rec.skipGap = function (record, skill) {
    if (hasCheck(record, skill, 'does not have') || hasCheck(record, skill, 'has')) return { ok: true, record: clone(record) };
    return rec.setSkillCheck(record, skill, 'skipped');
  };
  rec.undoGap = function (record, skill) {
    var r = clone(record);
    r.skill_checks = (r.skill_checks || []).filter(function (c) { return !(c.skill === skill && c.answer === 'does not have'); });
    return { ok: true, record: r };
  };
  rec.gapQuestions = function (record, data, socs) {
    var out = [];
    (socs || []).forEach(function (soc) {
      var o = data && data.bySoc && data.bySoc[soc];
      if (!o) return;
      o.top3.forEach(function (s) {
        if (out.indexOf(s) >= 0 || findOnMap(record, s)) return;
        if (hasCheck(record, s, 'has') || hasCheck(record, s, 'does not have')) return;
        out.push(s);
      });
    });
    return out;
  };
  rec.setPathResponse = function (record, soc, title, response) {
    if (!isStr(soc) || !/^\d{2}-\d{4}$/.test(soc)) return fail('That occupation code is not valid.');
    if (['yes', 'no', 'none'].indexOf(response) < 0) return fail('Response must be yes, no or none.');
    var r = clone(record), p = (r.paths || []).filter(function (x) { return x.soc === soc; })[0];
    if (!p) { p = { soc: soc, title: str(title, 300), why: '', trade_offs: '', user_response: 'none', chosen: false }; r.paths.push(p); }
    else if (isStr(title) && title) p.title = str(title, 300);
    p.user_response = response;
    if (response !== 'yes') p.chosen = false;
    if (response === 'yes' || response === 'no') r = rec.addActivity(r, 'Path marked ' + response + ': ' + p.title);
    return { ok: true, record: r };
  };
  rec.setNewPathNote = function (record, text) {
    var r = clone(record); r.goals = r.goals || {};
    r.goals.new_path_note = str(text, 2000).trim();
    return { ok: true, record: r.goals.new_path_note ? rec.addActivity(r, 'New-path note saved') : r };
  };
  rec.choosePath = function (record, soc) {
    var r = clone(record), p = (r.paths || []).filter(function (x) { return x.soc === soc; })[0];
    if (!p || p.user_response !== 'yes') return fail('Mark this path yes before choosing it.');
    r.paths.forEach(function (x) { x.chosen = false; });
    p.chosen = true;
    return { ok: true, record: rec.addActivity(r, 'Path chosen: ' + p.title) };
  };

  /* LinkedIn profile guide: status per card ('todo', 'done', 'skip'; 'new' clears it). Never touches skills, jobs or evidence. */
  rec.setLinkedInStatus = function (record, cardId, status) {
    var card = (CM.LINKEDIN_CARDS || []).filter(function (c) { return c.id === cardId; })[0];
    if (!card) return fail('That LinkedIn card does not exist.');
    if (LI_STATUSES.indexOf(status) < 0 && status !== 'new') return fail('Status must be to do, done or skip.');
    var r = clone(record);
    r.linkedin = (Array.isArray(r.linkedin) ? r.linkedin : []).filter(function (x) { return x.card !== cardId; });
    if (status !== 'new') r.linkedin.push({ card: cardId, status: status });
    if (status === 'done') r = rec.addActivity(r, 'LinkedIn guide: ' + card.title + ' marked done');
    return { ok: true, record: r };
  };
  /* Save or delete a LinkedIn redraft. Only the user's accepted text; the original stays in the job untouched. */
  rec.saveLinkedInDraft = function (record, d) {
    d = d || {};
    if (typeof d.text !== 'string' || d.text.trim() === '') return fail('There is no text to save.');
    var r = clone(record);
    var list = Array.isArray(r.linkedin_drafts) ? r.linkedin_drafts : [];
    var n = 1; list.forEach(function (x) { var m = /^lid(\d+)$/.exec(x.id); if (m) n = Math.max(n, +m[1] + 1); });
    list = list.filter(function (x) { return !(x.job_id === str(d.job_id, 40) && x.example_id === str(d.example_id, 40)); });
    list.push({ id: 'lid' + n, job_id: str(d.job_id, 40), example_id: str(d.example_id, 40), label: str(d.label, 160), original: str(d.original, 1500), text: str(d.text, 1500), date: new Date().toISOString().slice(0, 10) });
    r.linkedin_drafts = list.slice(-60);
    return { ok: true, record: rec.addActivity(r, 'LinkedIn: saved a reworded example') };
  };
  rec.deleteLinkedInDraft = function (record, id) {
    var r = clone(record);
    r.linkedin_drafts = (Array.isArray(r.linkedin_drafts) ? r.linkedin_drafts : []).filter(function (x) { return x.id !== id; });
    return { ok: true, record: r };
  };
  rec.progress = function (record) {
    var jobs = (record && record.jobs) || [];
    return { jobs: jobs.length, confirmed: jobs.filter(function (j) { return j.confirmed === true; }).length };
  };


  // ---------------------------------------------------------------- LinkedIn profile guide (school build: static cards + the user's own record)
  CM.LINKEDIN_LEVELS = [
    { id: 'foundation', title: 'Foundation', blurb: 'The basics every profile needs.' },
    { id: 'proof', title: 'Proof', blurb: 'Show what you did, not only what you are called.' },
    { id: 'visibility', title: 'Visibility', blurb: 'Help the right people find and place you.' },
    { id: 'situational', title: 'Situational', blurb: 'Only if it applies to you. Skip the rest.' }
  ];
  /* what/how are fixed guidance text. 'why' gets the chosen path title where one exists. 'use' names which part of the record feeds the card. */
  CM.LINKEDIN_CARDS = [
    { id: 'photo', level: 'foundation', title: 'Profile photo and banner', use: null,
      what: 'A clear photo of your face, and an optional banner image behind it.',
      why: 'It is the first thing people see next to your name in search results, comments and requests.',
      how: ['Open your profile and press the photo to add or change it.', 'Pick a recent photo where your face fills most of the frame.', 'A banner is optional. A plain colour is fine.'] },
    { id: 'headline', level: 'foundation', title: 'Headline', use: 'headline',
      what: 'The line under your name. LinkedIn fills it with your latest job title unless you change it.',
      why: 'It shows beside your name everywhere your profile appears, so it is your short answer to "who is this?"',
      how: ['Open your profile and press the pencil next to your name.', 'Edit the headline. Use the draft building blocks from your record below as a start, and rewrite them in your own words.', 'Say what you do now. If you are changing direction, you may add the direction you are heading.'] },
    { id: 'about', level: 'foundation', title: 'About section', use: 'about',
      what: 'A short paragraph in your own voice, near the top of the profile.',
      why: 'It is the one place to connect your past work to where you want to go.',
      how: ['Write 3 to 5 short sentences: what you do, one thing you are proud of, and what you want next.', 'Keep every claim to something you actually did. Your record below shows your own words you can reuse.', 'Read it aloud once. Cut anything you would not say to a person.'] },
    { id: 'experience', level: 'foundation', title: 'Experience entries', use: 'experience',
      what: 'Your jobs, each with title, employer, dates and a short description.',
      why: 'A reader checks this list to see whether your work history matches what your headline says.',
      how: ['Add each job with the same title, employer and dates as in your record.', 'Under each, write one to three lines about what you did and any result you gave in your interview.', 'Do not add numbers you do not have. A plain true sentence beats an invented figure.'] },
    { id: 'featured', level: 'proof', title: 'Featured section', use: 'featured',
      what: 'A shelf near the top of your profile where you can pin a post, link or file.',
      why: 'It lets a reader see one real example before reading anything else.',
      how: ['Open your profile and use Add profile section, then Featured.', 'Choose one example that has a result. Your strongest one from the record is shown below.', 'Write it as a short post, or attach a file you are allowed to share. Leave out anything confidential or private.'] },
    { id: 'skills', level: 'proof', title: 'Skills section', use: 'skills',
      what: 'A list of skills on your profile that others can endorse.',
      why: 'It tells a reader which skills you want to be known for.',
      how: ['Open your profile and use Add profile section, then Skills.', 'Add only skills you have confirmed in your record (shown below).', 'Choose which ones show first. Put the ones that match your path at the top.'] },
    { id: 'recommendation', level: 'proof', title: 'One recommendation', use: null,
      what: 'A short written note from someone who saw your work.',
      why: 'It is evidence from someone other than you.',
      how: ['Pick one person who saw an example from your Featured section.', 'Message them first and tell them which example you mean.', 'Use the Request a recommendation option on your profile. Never write one for yourself.'] },
    { id: 'url', level: 'visibility', title: 'Custom profile address', use: null,
      what: 'The web address of your profile, which you can shorten and make readable.',
      why: 'A short address fits on a resume or email signature and is easy to read.',
      how: ['Open your profile and look for Edit public profile and URL.', 'Choose a plain version of your name.', 'Add the address to your resume.'] },
    { id: 'opento', level: 'visibility', title: 'Open to Work setting', use: 'opento',
      what: 'A setting that tells people you are looking, with the job titles you want.',
      why: 'It lets the right people know what you are looking for.',
      how: ['Open your profile and look for Open to, then Finding a new job.', 'Enter the job titles you want. Your chosen path is shown below if you have one.', 'Check who can see it. LinkedIn lets you limit it to recruiters only. Pick the option that fits your situation, for example if your current employer should not see it.'] },
    { id: 'network', level: 'visibility', title: 'Follow and connect in your field', use: 'network',
      what: 'Following companies and people, and sending connection requests with a short note.',
      why: 'Your feed and the people you connect with start to match the direction you are heading.',
      how: ['Search for the job title of your path and follow a few companies and people in that work.', 'When you send a connection request, add one sentence about why you are reaching out.', 'Keep it to people you have a real reason to contact.'] },
    { id: 'change', level: 'situational', title: 'Changing direction', use: 'change',
      what: 'One or two sentences that explain how your past work leads to the new path.',
      why: 'When your job titles and your chosen path differ, a reader needs the link spelled out.',
      how: ['Put one sentence in your About section that links the old work to the new direction.', 'Use only skills and examples from your record.', 'Skip this card if your path matches your current work.'] },
    { id: 'gap', level: 'situational', title: 'A gap in your work history', use: null,
      what: 'A period with no job, such as study, caregiving, health or a job search.',
      why: 'An unexplained gap makes a reader guess. One plain line removes the guess.',
      how: ['Add one line where the gap sits, or in your About section.', 'You decide how much to say. You do not owe details.', 'Skip this card if you have no gap.'] },
    { id: 'training', level: 'situational', title: 'Education, licenses and certifications', use: null,
      what: 'Schools, courses, licenses and certificates, each in its own section.',
      why: 'Training can show a skill that no job has yet shown.',
      how: ['Open your profile and use Add profile section for Education or Licenses and certifications.', 'Add only what you completed.', 'In the record, training alone does not count as workplace evidence, and the same care applies here: list it as training.'] },
    { id: 'projects', level: 'situational', title: 'Volunteer work and projects', use: null,
      what: 'Volunteer roles and school or personal projects, in their own sections.',
      why: 'If your paid jobs do not cover a skill, a project may be the honest place it shows.',
      how: ['Open your profile and use Add profile section for Volunteer experience or Projects.', 'Add one line on what you did and what came of it.', 'Skip this card if your jobs already show it.'] }
  ];
  CM.linkedin = {};
  CM.linkedin.status = function (record, cardId) {
    var l = (record && Array.isArray(record.linkedin)) ? record.linkedin : [];
    for (var i = 0; i < l.length; i++) if (l[i].card === cardId) return l[i].status;
    return 'todo';
  };
  CM.linkedin.summary = function (record) {
    var out = { total: CM.LINKEDIN_CARDS.length, done: 0, todo: 0, skip: 0, levels: {} };
    CM.LINKEDIN_LEVELS.forEach(function (lv) { out.levels[lv.id] = { total: 0, done: 0 }; });
    CM.LINKEDIN_CARDS.forEach(function (c) {
      var s = CM.linkedin.status(record, c.id);
      out[s]++; out.levels[c.level].total++; if (s === 'done') out.levels[c.level].done++;
    });
    return out;
  };
  function chosenPathTitle(record, data) {
    var p = ((record && record.paths) || []).filter(function (x) { return x.chosen; })[0];
    if (!p) return '';
    var o = data && data.bySoc && data.bySoc[p.soc];
    return (o && o.title) || p.title || '';
  }
  function latestJob(record) {
    var jobs = ((record && record.jobs) || []).filter(function (j) { return j.confirmed === true && str(j.title).trim() !== ''; });
    if (!jobs.length) return null;
    var key = function (j) { return j.end === 'present' ? '9999-99' : (j.end || j.start || ''); };
    return jobs.slice().sort(function (a, b) { return key(a) < key(b) ? 1 : key(a) > key(b) ? -1 : 0; })[0];
  }
  /* Top confirmed skills: most separate examples first, then level, then name. Confirmed means the user confirmed it. */
  CM.linkedin.confirmedSkills = function (record) {
    return calc.skillsOnMap(record).filter(function (s) { return s.confirmed === true; }).sort(function (a, b) {
      return calc.countExamples(b) - calc.countExamples(a) || b.level - a.level || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
    });
  };
  /* Strongest example: written by the user, has a "what I did" and a result, and sits behind at least one confirmed skill.
     Ranked by how many confirmed skills it backs, then the highest level among them. Returns null if none qualifies. */
  CM.linkedin.strongestExample = function (record) {
    var best = null;
    var confirmed = CM.linkedin.confirmedSkills(record);
    ((record && record.jobs) || []).forEach(function (j) {
      (j.accomplishments || []).forEach(function (a) {
        if (str(a.my_part).trim() === '' || str(a.result).trim() === '') return;
        var backs = confirmed.filter(function (s) {
          return calc.activeEvidence(s).some(function (e) { return e.source === 'example' && e.example_id === a.id; });
        });
        if (!backs.length) return;
        var lvl = Math.max.apply(null, backs.map(function (s) { return s.level; }));
        if (!best || backs.length > best.backs || (backs.length === best.backs && lvl > best.level)) {
          best = { job_id: j.id, job_title: j.title, employer: j.employer, problem: str(a.problem), my_part: str(a.my_part), result: str(a.result), skills: backs.map(function (s) { return s.name; }), backs: backs.length, level: lvl };
        }
      });
    });
    return best;
  };
  /* What each card can show from the record. Only the user's own confirmed entries; empty pieces stay empty. */
  CM.linkedin.fromRecord = function (record, data) {
    var top = CM.linkedin.confirmedSkills(record);
    var job = latestJob(record), g = (record && record.goals) || {};
    var path = chosenPathTitle(record, data);
    var jobs = ((record && record.jobs) || []).filter(function (j) { return j.confirmed === true; }).map(function (j) {
      return { title: j.title, employer: j.employer, start: j.start, end: j.end,
        results: (j.accomplishments || []).filter(function (a) { return str(a.result).trim() !== ''; }).map(function (a) { return str(a.result); }) };
    });
    return {
      path: path,
      latest: job ? { title: job.title, employer: job.employer } : null,
      topSkills: top.slice(0, 3).map(function (s) { return s.name; }),
      allSkills: top.map(function (s) { return s.name; }),
      example: CM.linkedin.strongestExample(record),
      jobs: jobs,
      origin: str(g.origin_story).trim(), patterns: str(g.patterns).trim(),
      /* draft parts for the headline: a starting point built from confirmed entries only */
      headlineDraft: (function () {
        var parts = [];
        if (job) parts.push(str(job.title).replace(/^thin:\s*/i, ''));
        if (top.length) parts.push(top.slice(0, 3).map(function (s) { return s.name; }).join(' · '));
        return parts.join(' | ');
      })()
    };
  };


  /* Checks of an uploaded LinkedIn profile (text copied out of the user's PDF) against the user's own record.
     Everything here is plain counting and matching on the user's data. No model, no scores. */
  var MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  function norm(t) { return str(t).toLowerCase().replace(/^thin:\s*/, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function nwords(t) { var n = str(t).trim(); return n ? n.split(/\s+/).length : 0; }
  function liPoint(t) {
    t = str(t).trim().toLowerCase();
    if (/^(present|current|now)$/.test(t)) return 'present';
    var m = /^([a-z]{3})[a-z]*\.?\s+((?:19|20)\d\d)$/.exec(t);
    if (m && MONTHS[m[1]]) return m[2] + '-' + (MONTHS[m[1]] < 10 ? '0' : '') + MONTHS[m[1]];
    m = /^((?:19|20)\d\d)$/.exec(t);
    return m ? m[1] : null;
  }
  CM.linkedin.parseDates = function (text) {
    var t = str(text).split('(')[0].replace(/[–—]/g, '-'), parts = t.split(/\s+-\s+|\s*-\s*(?=[A-Za-z])/);
    if (parts.length < 2) return { start: liPoint(parts[0]), end: null };
    return { start: liPoint(parts[0]), end: liPoint(parts[1]) };
  };
  function sameDate(a, b) { // a from LinkedIn (month or year only), b from the record
    if (!a || !b) return null;
    return b.slice(0, a.length) === a || a === b;
  }
  CM.linkedin.review = function (profile, record) {
    profile = profile || {};
    var jobs = ((record && record.jobs) || []).filter(function (j) { return j.confirmed === true; });
    var positions = (profile.positions || []).slice(), used = {};
    var latest = latestJob(record);
    var head = str(profile.headline).trim(), about = str(profile.about).trim();
    var out = {
      headline: { text: head, chars: head.length, hasLatestTitle: head && latest ? norm(head).indexOf(norm(latest.title)) >= 0 : null, latestTitle: latest ? str(latest.title).replace(/^thin:\s*/i, '') : '' },
      about: { text: about, present: about !== '', words: nwords(about) },
      jobs: [], extra: [], skills: null
    };
    jobs.forEach(function (j) {
      var emp = norm(j.employer), title = norm(j.title), idx = -1;
      positions.forEach(function (p, i) {
        if (idx >= 0 || used[i]) return;
        var pc = norm(p.company), pt = norm(p.title);
        var byEmp = emp && pc && (pc.indexOf(emp) >= 0 || emp.indexOf(pc) >= 0);
        var byTitle = title && pt && (pt === title);
        if (byEmp || (!emp && byTitle)) idx = i;
      });
      var li = null, datesNote = '';
      if (idx >= 0) {
        used[idx] = true; var p = positions[idx], d = CM.linkedin.parseDates(p.dates);
        var s1 = sameDate(d.start, j.start), e1 = d.end === 'present' || j.end === 'present' ? (d.end === 'present' && j.end === 'present') : sameDate(d.end, j.end);
        if (j.start || j.end) datesNote = (s1 === false || e1 === false) ? 'differs' : (s1 === null && e1 === null ? 'cannot tell' : 'same');
        else datesNote = 'record has no dates';
        li = { title: p.title, company: p.company, dates: p.dates, description: p.description, words: nwords(p.description), hasNumber: /\d/.test(p.description || ''), titleDiffers: title && norm(p.title) !== title };
      }
      out.jobs.push({ title: str(j.title).replace(/^thin:\s*/i, ''), employer: j.employer, start: j.start, end: j.end, found: !!li, li: li, dates: datesNote, id: j.id });
    });
    positions.forEach(function (p, i) { if (!used[i]) out.extra.push({ title: p.title, company: p.company, dates: p.dates, description: p.description, words: nwords(p.description), index: i }); });
    var liSkills = (profile.skills || []), liSet = {}; liSkills.forEach(function (x) { liSet[norm(x)] = true; });
    var mine = CM.linkedin.confirmedSkills(record).map(function (x) { return x.name; });
    out.skills = { count: liSkills.length, list: liSkills, matched: mine.filter(function (n) { return liSet[norm(n)]; }), recordOnly: mine.filter(function (n) { return !liSet[norm(n)]; }) };
    return out;
  };

  // ---------------------------------------------------------------- storage
  var K_INDEX = 'cm.profiles', K_ACTIVE = 'cm.active', K_PROFILE = 'cm.profile.';
  var MAX_IMPORT = 5 * 1024 * 1024;

  CM.makeStorage = function (backend) {
    var st = {};
    var failure = { ok: false, error: CM.MSG.STORAGE_FAIL };
    function be() { return typeof backend === 'function' ? backend() : backend; }
    function rawGet(k) { try { var b = be(); return b ? b.getItem(k) : null; } catch (e) { return null; } }
    function rawSet(k, v) { be().setItem(k, v); }
    function rawDel(k) { be().removeItem(k); }
    function idOk(id) { return isStr(id) && /^p-[a-z0-9]{1,40}$/.test(id); }
    function readIndex() {
      var raw = rawGet(K_INDEX), arr;
      if (!raw) return [];
      try { arr = JSON.parse(raw); } catch (e) { return []; }
      if (!Array.isArray(arr)) return [];
      return arr.filter(function (x) { return x && idOk(x.id) && isStr(x.name); })
        .map(function (x) { return { id: x.id, name: x.name, updated: isStr(x.updated) ? x.updated : '', sample: x.sample === true }; });
    }

    st.available = function () {
      try { var b = be(); if (!b) return false; b.setItem('cm.test', '1'); b.removeItem('cm.test'); return true; } catch (e) { return false; }
    };
    st.list = function () {
      return readIndex().filter(function (x) { return rawGet(K_PROFILE + x.id) !== null; }).sort(function (a, b) {
        if (a.updated !== b.updated) return a.updated < b.updated ? 1 : -1;
        return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
      });
    };
    st.get = function (id) {
      if (!idOk(id)) return null;
      var raw = rawGet(K_PROFILE + id);
      if (!raw) return null;
      try { var v = rec.validate(JSON.parse(raw)); return v.ok && v.record.profile.id === id ? v.record : null; } catch (e) { return null; }
    };
    st.hasDemos = function () {
      return readIndex().some(function (x) { return x.sample === true && /^p-sample\d+$/.test(x.id); });
    };
    function write(record) {
      var key = K_PROFILE + record.profile.id, prev = rawGet(key), prevIdx = rawGet(K_INDEX);
      try {
        rawSet(key, JSON.stringify(record));
        var idx = readIndex().filter(function (x) { return x.id !== record.profile.id; });
        idx.push({ id: record.profile.id, name: record.profile.name, updated: record.updated, sample: record.profile.sample === true });
        rawSet(K_INDEX, JSON.stringify(idx));
        return { ok: true, record: record };
      } catch (e) {
        try { if (prev === null) rawDel(key); else rawSet(key, prev); if (prevIdx !== null) rawSet(K_INDEX, prevIdx); } catch (e2) { /* nothing more to do */ }
        return { ok: false, error: CM.MSG.STORAGE_FAIL };
      }
    }
    st.save = function (record) {
      var v = rec.validate(record);
      if (!v.ok) return { ok: false, error: v.error };
      v.record.updated = util.today();
      return write(v.record);
    };
    function checkName(name) {
      var n = cleanName(name);
      if (!n) return { error: CM.MSG.NAME_REQUIRED };
      if (n.length > 60) return { error: CM.MSG.NAME_TOO_LONG };
      return { name: n };
    }
    st.createProfile = function (name) {
      var c = checkName(name);
      if (c.error) return { ok: false, error: c.error };
      var r = rec.newRecord(c.name);
      while (rawGet(K_PROFILE + r.profile.id) !== null) r.profile.id = util.newProfileId();
      return write(r);
    };
    st.rename = function (id, name) {
      var c = checkName(name), r = st.get(id);
      if (c.error) return { ok: false, error: c.error };
      if (!r) return { ok: false, error: 'That profile could not be found.' };
      r.profile.name = c.name;
      return write(r);
    };
    st.remove = function (id) {
      if (!idOk(id)) return { ok: false, error: 'That profile could not be found.' };
      try {
        rawDel(K_PROFILE + id);
        rawSet(K_INDEX, JSON.stringify(readIndex().filter(function (x) { return x.id !== id; })));
        if (rawGet(K_ACTIVE) === id) rawDel(K_ACTIVE);
        return { ok: true };
      } catch (e) { return failure; }
    };
    st.getActive = function () { var a = rawGet(K_ACTIVE); return idOk(a) && rawGet(K_PROFILE + a) !== null ? a : null; };
    st.setActive = function (id) {
      if (!idOk(id)) return { ok: false, error: 'That profile could not be found.' };
      try { rawSet(K_ACTIVE, id); return { ok: true }; } catch (e) { return failure; }
    };
    st.clearActive = function () { try { rawDel(K_ACTIVE); } catch (e) { /* ignore */ } };
    st.exportJSON = function (record) {
      return { filename: 'career-mapper-' + util.safeFileName(record && record.profile && record.profile.name) + '-' + util.today() + '.json',
        text: JSON.stringify(record, null, 2) };
    };
    st.importJSON = function (text, choice) {
      if (!isStr(text) || text.length > MAX_IMPORT) return { ok: false, error: CM.MSG.BAD_FILE };
      var parsed;
      try { parsed = JSON.parse(text); } catch (e) { return { ok: false, error: CM.MSG.BAD_FILE }; }
      var v = rec.validate(parsed);
      if (!v.ok) return { ok: false, error: v.error };
      var r = v.record, exists = rawGet(K_PROFILE + r.profile.id) !== null;
      if (exists && choice !== 'replace' && choice !== 'keep') return { ok: false, conflict: true, id: r.profile.id, name: r.profile.name };
      if (exists && choice === 'keep') {
        do { r.profile.id = util.newProfileId(); } while (rawGet(K_PROFILE + r.profile.id) !== null);
      }
      r = rec.addActivity(r, 'File loaded');
      r.updated = util.today();
      var res = write(r);
      if (!res.ok) return res;
      return { ok: true, record: r, id: r.profile.id };
    };
    st.installDemos = function (baseUrl, fetchFn) {
      baseUrl = isStr(baseUrl) ? baseUrl : 'data/samples/';
      if (baseUrl.charAt(baseUrl.length - 1) !== '/') baseUrl += '/';
      fetchFn = fetchFn || (root.fetch ? root.fetch.bind(root) : null);
      var bad = { ok: false, installed: [], error: 'The sample profiles could not be loaded. Reload the page and try again.' };
      if (!fetchFn) return Promise.resolve(bad);
      function getJson(f) { return Promise.resolve(fetchFn(baseUrl + f)).then(function (res) { if (!res || !res.ok) throw new Error('missing'); return res.text(); }).then(JSON.parse); }
      return getJson('index.json').then(function (idx) {
        var files = (idx && Array.isArray(idx.files) ? idx.files : []).filter(function (f) { return isStr(f) && /^[A-Za-z0-9._-]+\.json$/.test(f) && f !== 'index.json'; }).slice(0, 10);
        if (!files.length) throw new Error('empty');
        return Promise.all(files.map(getJson));
      }).then(function (objs) {
        var recs = objs.map(function (o) {
          var v = rec.validate(o);
          if (!v.ok || !/^p-sample\d+$/.test(v.record.profile.id)) throw new Error('bad');
          v.record.profile.sample = true;
          return v.record;
        });
        var done = [];
        for (var i = 0; i < recs.length; i++) {
          var res = write(recs[i]);
          if (!res.ok) return { ok: false, installed: done, error: res.error };
          done.push(recs[i].profile.id);
        }
        return { ok: true, installed: done, error: '' };
      }).catch(function () { return bad; });
    };
    return st;
  };

  // ---------------------------------------------------------------- Pay tab (school build: typed entries only, math in code, before tax)
  CM.PAY_FIELDS = [
    { key: 'base', label: 'Base pay (yearly)', where: 'Pay slip or offer letter. For hourly pay: rate x weekly hours x 52.' },
    { key: 'supplemental', label: 'Supplemental pay (yearly)', where: 'Bonus, commission, overtime or stipends. Use your target if you do not know last year\'s actual.' },
    { key: 'health_employer', label: 'Employer-paid health premiums (yearly)', where: 'Benefits statement or enrollment page. Only the employer\'s share.' },
    { key: 'retirement_match', label: 'Employer retirement match or contribution (yearly)', where: 'Retirement plan summary. Dollars per year, or fill in the percent boxes below instead.' },
    { key: 'other_employer', label: 'Other employer contributions (yearly)', where: 'HSA deposits, tuition help, commuter benefits.' },
    { key: 'you_pay', label: 'What you pay for benefits (yearly)', where: 'Your own premiums, from your pay slip.' }
  ];
  CM.PAY_COMPONENTS = ['base', 'supplemental', 'health_employer', 'retirement_match', 'other_employer'];
  CM.PAY_PRESETS = [0, 5, 10, 15, 20];
  /* Verified by reading the BLS release page (image PDF): News release 26-1656-ATL, Nov 3, 2026. Private industry, 12 months ending Sept 2026, Miami-Port St. Lucie-Fort Lauderdale CSA. A cost-change index, not a pay level. */
  CM.PAY_ECI = { area: 'Miami-Port St. Lucie-Fort Lauderdale', period: '12 months ending September 2026', compensationPct: 3.5, wagesPct: 3.4, usWagesPct: 3.1, priorYearCompensationPct: 5.7,
    source: 'BLS Employment Cost Index, Southeast Information Office news release 26-1656-ATL, November 3, 2026' };
  var PAY_MAX = 100000000;
  function payNum(v, max) { var n = util.toNum(v); return n !== null && n >= 0 && n <= (max || PAY_MAX) ? Math.round(n * 100) / 100 : null; }
  function payBlock(o, withLeave) {
    o = o && typeof o === 'object' ? o : {};
    var out = {};
    CM.PAY_FIELDS.forEach(function (f) { out[f.key] = payNum(o[f.key]); });
    if (withLeave) out.leave_days = payNum(o.leave_days, 365);
    var r = o.retirement_pct && typeof o.retirement_pct === 'object' ? o.retirement_pct : {};
    out.retirement_pct = { rate: payNum(r.rate, 100), cap: payNum(r.cap, 100), contrib: payNum(r.contrib, 100) };
    return out;
  }
  function payLabel(key) { var f = CM.PAY_FIELDS.filter(function (x) { return x.key === key; })[0]; return f ? f.label.replace(/ \(yearly\)$/, '') : key; }
  CM.sanitizePay = function (v) {
    v = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    var seen = {};
    var hist = (Array.isArray(v.history) ? v.history.slice(0, 40) : []).map(function (h) {
      var y = util.toNum(h && h.year);
      if (y === null || y !== Math.floor(y) || y < 1980 || y > 2100 || seen[y]) return null;
      seen[y] = true;
      return { year: y, base: payNum(h.base), supplemental: payNum(h.supplemental) };
    }).filter(Boolean).sort(function (a, b) { return a.year - b.year; });
    var offer = payBlock(v.offer, true); offer.assume_same = v.offer && v.offer.assume_same === true;
    var inc = util.toNum(v.increase_pct);
    return { current: payBlock(v.current, true), history: hist, offer: offer,
      leaving_costs: payNum(v.leaving_costs), increase_pct: inc !== null && inc >= 0 && inc <= 100 ? inc : null };
  };
  rec.setPay = function (record, pay) {
    var r = clone(record);
    r.pay = pay;
    var v = rec.validate(r);
    if (!v.ok) return fail(v.error);
    return { ok: true, record: rec.addActivity(v.record, 'Pay entries updated') };
  };

  var pay = CM.pay = {};
  pay.get = function (record) { return CM.sanitizePay(record && record.pay); };
  pay.hasCurrent = function (p) { return p && p.current && p.current.base !== null; };
  /* Retirement match from percents people usually know: "employer matches RATE% of what you contribute, up to CAP% of pay", and you contribute CONTRIB% of pay.
     Estimate = base x min(CONTRIB, CAP)% x RATE%. Used only when all three are typed; otherwise the dollar entry is used. Vesting is not applied. */
  pay.matchFraction = function (block) {
    var r = block && block.retirement_pct;
    if (!r || r.rate === null || r.cap === null || r.contrib === null) return null;
    return Math.min(r.contrib, r.cap) / 100 * (r.rate / 100);
  };
  pay.resolve = function (block) {
    var b = Object.assign({}, block), f = pay.matchFraction(block);
    if (f !== null) b.retirement_match = block.base !== null ? Math.round(block.base * f) : null;
    return b;
  };
  pay.unknownComponents = function (block) { return CM.PAY_COMPONENTS.filter(function (k) { return block[k] === null; }); };
  /* Total = base + supplemental + employer health + retirement + other employer. Paid leave is NOT added (it is already inside base). */
  pay.total = function (block) {
    block = block ? pay.resolve(block) : block;
    if (!block || block.base === null) return { total: null, benefits: null, share: null, unknown: pay.unknownComponents(block || {}), complete: false };
    var unknown = pay.unknownComponents(block), total = 0, ben = 0;
    CM.PAY_COMPONENTS.forEach(function (k) { if (block[k] !== null) total += block[k]; });
    ['health_employer', 'retirement_match', 'other_employer'].forEach(function (k) { if (block[k] !== null) ben += block[k]; });
    return { total: total, benefits: ben, share: total > 0 ? ben / total : null, unknown: unknown, complete: unknown.length === 0 };
  };
  /* Year-on-year change in base pay from the user's own history. */
  pay.history = function (p) {
    var h = (p && p.history) || [], out = [];
    h.forEach(function (row, i) {
      var prev = i > 0 && h[i - 1].year === row.year - 1 ? h[i - 1] : null;
      out.push({ year: row.year, base: row.base, supplemental: row.supplemental,
        baseChangePct: prev && prev.base !== null && prev.base > 0 && row.base !== null ? Math.round((row.base / prev.base - 1) * 1000) / 10 : null });
    });
    return out;
  };
  pay.stayRaise = function (p) {
    var ch = pay.history(p).map(function (r) { return r.baseChangePct; }).filter(function (x) { return x !== null; });
    if (!ch.length) return null;
    return Math.round(ch.reduce(function (a, b) { return a + b; }, 0) / ch.length * 10) / 10;
  };
  /* The offer base at which (offer total - what you pay) = (current total - what you pay) x (1 + pct/100).
     pct 0 is the break-even floor. Every needed entry must be typed (0 is allowed); a blank offer entry may be filled from the current job only when the user turned on "assume the same". */
  pay.solve = function (p, pct) {
    var c = pay.resolve(p.current), o = p.offer, missing = [], assumed = [], offFrac = 0;
    var need = CM.PAY_COMPONENTS.filter(function (k) { return k !== 'base'; }).concat(['you_pay']);
    if (c.base === null) missing.push('Current base pay');
    need.forEach(function (k) { if (c[k] === null) missing.push('Current ' + payLabel(k).toLowerCase()); });
    var off = {};
    need.forEach(function (k) {
      if (k === 'retirement_match' && pay.matchFraction(o) !== null) { off[k] = 0; offFrac = pay.matchFraction(o); }
      else if (k === 'retirement_match' && o[k] === null && o.assume_same && pay.matchFraction(p.current) !== null) { off[k] = 0; offFrac = pay.matchFraction(p.current); assumed.push(payLabel(k)); }
      else if (o[k] !== null) off[k] = o[k];
      else if (o.assume_same && c[k] !== null) { off[k] = c[k]; assumed.push(payLabel(k)); }
      else missing.push('Next job ' + payLabel(k).toLowerCase());
    });
    if (missing.length) return { base: null, missing: missing, assumed: assumed };
    var curNet = c.base + c.supplemental + c.health_employer + c.retirement_match + c.other_employer - c.you_pay;
    var targetNet = curNet * (1 + (util.toNum(pct) || 0) / 100);
    var base = (targetNet + off.you_pay - (off.supplemental + off.health_employer + off.retirement_match + off.other_employer)) / (1 + offFrac);
    if (base < 0) return { base: null, missing: [], assumed: assumed, negative: true };
    base = Math.round(base);
    return { base: base, missing: [], assumed: assumed, currentNet: Math.round(curNet), targetNet: Math.round(targetNet),
      offerTotal: Math.round(base + off.supplemental + off.health_employer + off.retirement_match + base * offFrac + off.other_employer), offerRetirement: Math.round(off.retirement_match + base * offFrac) };
  };
  pay.targetTotal = function (p, pct) {
    var t = pay.total(p.current);
    return t.total !== null && t.complete ? Math.round(t.total * (1 + (util.toNum(pct) || 0) / 100)) : null;
  };
  /* National median for the chosen path, and the same median divided by price parity (the app's existing adjusted-pay rule). Reference only: not a local wage. */
  pay.reference = function (record, data) {
    var chosen = ((record && record.paths) || []).filter(function (x) { return x.chosen; })[0];
    var o = chosen && data && data.bySoc ? data.bySoc[chosen.soc] : null;
    return o ? { title: o.title, soc: o.soc, median: o.medianPay, adjusted: o.adjustedPay, local: o.local } : null;
  };
  /* Fill-in scripts. Words only; numbers come from the user's own entries. The minimum (floor) is never put in the words a user says. */
  pay.scripts = function (p, pct) {
    var m = function (n) { return n === null || n === undefined ? '[your number]' : util.formatMoney(n); };
    var up = util.toNum(pct) > 0;   // no target chosen (or 0%): never fall back to the floor or the current total
    var tt = up ? pay.targetTotal(p, pct) : null, sv = up ? pay.solve(p, pct) : { base: null };
    var tb = sv.base !== null && sv.base !== undefined ? sv.base : null;
    return [
      { id: 'raise', title: 'Asking for a raise', when: 'You want to stay and want your pay to move.',
        text: 'I would like to talk about my pay. Over the past year I have [one or two results you can point to, in your own words]. I am looking for my total compensation to move to about ' + m(tt) + ' a year. What would it take to get there, and when is that decided?' },
      { id: 'recruiter', title: 'A recruiter asks your number', when: 'Early call, before you know the role\'s range or benefits.',
        text: 'I am looking at the full package, not just base pay. Could you share the range for this role and how the retirement match and health premiums work? Once I see those I can give you a number that makes sense.' + (tb !== null ? ' If you need a starting point, with the benefits as I understand them I would be looking for a base around ' + m(tb) + '.' : '') },
      { id: 'counter', title: 'Counteroffer', when: 'You have an offer and want to negotiate before accepting.',
        text: 'Thank you for the offer. I am excited about the role. To accept, I would need the base to be ' + m(tb) + ', given the benefits as described. Could you also tell me the retirement vesting schedule and what my share of the health premium would be?' },
      { id: 'decline', title: 'Turning down a low offer', when: 'The package does not clear what you need.',
        text: 'Thank you for the offer, and for your time. The total package is below what I would need to make a move. If there is room to change it, I am open to talking; if not, I will pass, and I would be glad to stay in touch.' }
    ];
  };

  // ---------------------------------------------------------------- Full report (print view). Reads the saved record and the data files only.
  /* Builds a plain structure; the screen draws it. Nothing is added that is not in the record or the data files.
     Left out on purpose: pasted resume text, the profile id, the AI chat text, and any score of the person. */
  var report = CM.report = {};
  var JOB_FIELDS = [
    ['title_changes', 'Title, and whether it changed'], ['found_how', 'How you found it and the hiring process'], ['why_taken', 'Why you took it'], ['org', 'The organization and team size'],
    ['hired_vs_did', 'Hired to do, compared with what you did'], ['work_products', 'What you made, ran or improved'],
    ['joy', 'What you enjoyed or gave you energy'], ['drain', 'What drained you'], ['would_repeat', 'Would you take it again'], ['how_ended', 'How it ended'],
    ['first_month', 'First month'], ['team_climate', 'Manager and team'], ['learned_from', 'Who you learned from'], ['proudest', 'Proudest of'], ['undersold', 'Work nobody recognized'],
    ['lessons', 'What did not go well, and what you took from it'], ['keep_drop', 'One thing to keep and one to drop'], ['benefits', 'Benefits offered and used'], ['money_lessons', 'Pay, looking back'], ['took_with', 'What you took with you']
  ];
  var READER_FIELDS = [['points_toward', 'Where the job pointed then and now'], ['surprise', 'What would surprise someone who only saw the title'], ['resume_hides', 'What a resume would not show']];
  var SKIP_LABELS = { week: 'Normal week', ex_problem: 'Example: the problem', ex_my_part: 'Example: what you did', ex_result: 'Example: how it turned out', earnings_start: 'Starting pay', negotiated: 'Negotiated', earnings_end: 'Ending pay', earnings: 'Pay questions' };
  JOB_FIELDS.concat(READER_FIELDS).forEach(function (f) { SKIP_LABELS[f[0]] = f[1]; });
  function thinOf(t) { var s = str(t); return /^thin:\s*/i.test(s) ? { text: s.replace(/^thin:\s*/i, ''), thin: true } : { text: s, thin: false }; }
  function earnText(e) { return e ? util.formatMoney(e.amount) + (e.unit === 'hourly' ? ' an hour' : ' a year') : null; }
  function monthText(m) { return m === 'present' ? 'present' : (m || 'Not provided'); }
  var EVIDENCE_KIND = { example: 'Example', self: 'Self-reported', resume: 'Resume line' };

  report.build = function (record, data) {
    var r = record || {}, g = r.goals || {}, name = (r.profile && r.profile.name) || '';
    var out = { name: name, sample: !!(r.profile && r.profile.sample), date: util.today(), reason: str(r.reason_for_visit).trim() };

    out.goals = [['Where you want to be in two years', g.two_years], ['What matters most, in order', (g.priorities || []).join(', ')], ['What limits your choices', (g.limits || []).join(', ')],
      ['Role you could land', g.level], ['Timing', g.timing], ['Best environment', g.environment], ['Dealbreakers', g.dealbreakers], ['Pay bars', g.money],
      ['How you got into this work', g.origin_story], ['Patterns across jobs', g.patterns], ['A direction not on the list (Find a new path note)', g.new_path_note]]
      .map(function (p) { return { label: p[0], value: str(p[1]).trim() }; });

    out.jobs = (r.jobs || []).map(function (j) {
      var t = thinOf(j.title);
      var fields = [];
      JOB_FIELDS.forEach(function (f) { var v = thinOf(j[f[0]]); if (v.text.trim()) fields.push({ label: f[1], value: v.text, thin: v.thin }); });
      (j.duties || []).forEach(function (d) { var v = thinOf(d); if (v.text.trim()) fields.push({ label: 'In your words: what the work was', value: v.text, thin: v.thin }); });
      var rv = j.reader_view || {};
      READER_FIELDS.forEach(function (f) { var v = thinOf(rv[f[0]]); if (v.text.trim()) fields.push({ label: f[1], value: v.text, thin: v.thin }); });
      var pay = [];
      if (j.earnings_start) pay.push(['Starting pay', earnText(j.earnings_start)]);
      if (j.earnings_end) pay.push(['Ending pay', earnText(j.earnings_end)]);
      if (j.negotiated) pay.push(['Negotiated it', j.negotiated]);
      return { title: t.text || 'Untitled', thinTitle: t.thin, employer: str(j.employer).trim() || 'Not provided', dates: (!j.start && !j.end) ? 'Dates not provided' : monthText(j.start) + ' to ' + monthText(j.end),
        mode: j.mode === 'quick' ? 'Pass 1: the basics' : 'All passes', confirmed: j.confirmed === true, fields: fields, pay: pay,
        examples: (j.accomplishments || []).filter(function (a) { return a.problem || a.my_part || a.result || (a.tools || []).length; })
          .map(function (a) { return { problem: a.problem, my_part: a.my_part, tools: a.tools || [], result: a.result }; }),
        skipped: (j.skipped || []).map(function (k) { return SKIP_LABELS[k] || k; }) };
    });

    var LEVELS = ['Listed', 'Self-reported', 'Example', 'Example with result'];
    var jobTitle = function (id) { var j = (r.jobs || []).filter(function (x) { return x.id === id; })[0]; return j ? (thinOf(j.title).text + (j.employer ? ', ' + j.employer : '')) : ''; };
    out.skills = calc.skillsOnMap(r).map(function (s) {
      return { name: s.name, type: s.type, level: s.level, levelText: 'Level ' + s.level + ': ' + LEVELS[s.level], confirmed: s.confirmed === true, context: s.context || 'Not provided',
        independence: s.independence || 'Not provided', lastUsed: s.last_used === null || s.last_used === undefined ? 'Not provided' : String(s.last_used), energy: s.energy || 'not asked',
        examples: calc.countExamples(s),
        evidence: calc.activeEvidence(s).map(function (e) { return { kind: EVIDENCE_KIND[e.source] || e.source, quote: e.quote, job: jobTitle(e.job_id) }; }) };
    });
    out.gaps = (r.skill_checks || []).filter(function (c) { return c.answer === 'does not have'; }).map(function (c) { return c.skill; });

    var rel = calc.relevance(r, data), pos = {};
    if (rel && rel.hasSkills) rel.order.forEach(function (o, i) { pos[o.soc] = i + 1; });
    var resp = { yes: 'Good fit: yes', no: 'Good fit: no', none: 'No answer yet' };
    out.paths = (r.paths || []).filter(function (p) { return p.user_response !== 'none' || p.chosen; }).map(function (p) {
      var o = data && data.bySoc ? data.bySoc[p.soc] : null, ai = labels.aiLabel(data, p.soc), m = o ? calc.matchTop3(r, o.top3) : null;
      return { title: (o && o.title) || p.title, soc: p.soc, response: resp[p.user_response], chosen: p.chosen === true, why: p.why, tradeOffs: p.trade_offs,
        relevance: pos[p.soc] ? { n: pos[p.soc], of: (data.occupations || []).length } : null,
        ai: ai.available ? { label: ai.label, reason: ai.reason, release: ai.release } : null, exposure: o ? labels.exposure(data, p.soc) : CM.NA,
        nationalMedian: o && o.medianPay !== null ? util.formatMoney(o.medianPay) : CM.NA,
        localMedian: o && o.local ? util.formatMoney(o.local.median) : CM.NA,
        usGrowth: o && o.growthPct !== null ? o.growthPct + '%' : CM.NA,
        flGrowth: o && o.florida && o.florida.pct !== null ? o.florida.pct + '% (' + o.florida.period + ')' : CM.NA,
        match: m && m.hasSkills ? { shown: m.counts.shown, partly: m.counts.partly, gap: m.counts.gap, total: m.total, items: m.items } : null };
    });

    // Pay: only what was typed, plus numbers worked out from those entries (before tax).
    var p = pay.get(r), any = false;
    ['current', 'offer'].forEach(function (k) { CM.PAY_FIELDS.forEach(function (f) { if (p[k][f.key] !== null) any = true; }); });
    if (p.history.length || p.leaving_costs !== null) any = true;
    if (!any) out.pay = null;
    else {
      var comp = function (block) {
        var b = pay.resolve(block);
        return CM.PAY_FIELDS.map(function (f) { return { label: payLabel(f.key), value: b[f.key] === null ? null : util.formatMoney(b[f.key]) }; });
      };
      var tot = pay.total(p.current), floor = pay.solve(p, 0), target = p.increase_pct !== null && p.increase_pct > 0 ? pay.solve(p, p.increase_pct) : null;
      var offerAny = CM.PAY_FIELDS.some(function (f) { return p.offer[f.key] !== null; });
      var chosenRef = pay.reference(r, data);
      out.pay = {
        current: comp(p.current), leave: p.current.leave_days,
        total: tot.total !== null ? { total: util.formatMoney(tot.total), benefits: util.formatMoney(tot.benefits), share: tot.share === null ? null : Math.round(tot.share * 100) + '%', complete: tot.complete } : null,
        history: pay.history(p).map(function (x) { return { year: x.year, base: x.base === null ? null : util.formatMoney(x.base), supplemental: x.supplemental === null ? null : util.formatMoney(x.supplemental), change: x.baseChangePct }; }),
        offer: offerAny ? comp(p.offer) : null, offerLeave: p.offer.leave_days, assumeSame: p.offer.assume_same,
        leavingCosts: p.leaving_costs === null ? null : util.formatMoney(p.leaving_costs),
        floor: floor.base !== null ? { base: util.formatMoney(floor.base), assumed: floor.assumed } : { missing: floor.missing || [] },
        target: p.increase_pct !== null && p.increase_pct > 0 ? (target.base !== null ? { pct: p.increase_pct, base: util.formatMoney(target.base), assumed: target.assumed } : { pct: p.increase_pct, missing: target.missing || [] }) : null,
        reference: chosenRef ? { title: chosenRef.title, median: chosenRef.median === null ? CM.NA : util.formatMoney(chosenRef.median), adjusted: chosenRef.adjusted === null ? CM.NA : util.formatMoney(chosenRef.adjusted) } : null,
        eci: CM.PAY_ECI
      };
    }

    var sum = CM.linkedin.summary(r), fr = CM.linkedin.fromRecord(r, data);
    out.linkedin = { summary: sum, path: fr.path, headline: fr.headlineDraft,
      cards: CM.LINKEDIN_CARDS.map(function (c) {
        var lv = CM.LINKEDIN_LEVELS.filter(function (x) { return x.id === c.level; })[0];
        return { title: c.title, level: lv ? lv.title : c.level, status: { todo: 'To do', done: 'Done', skip: 'Skipped' }[CM.linkedin.status(r, c.id)] };
      }) };
    out.linkedin.drafts = (r.linkedin_drafts || []).map(function (d) {
      return { label: d.label || 'Draft', source: d.job_id === 'li' ? 'From your LinkedIn PDF' : 'From an example in your record', original: d.original, text: d.text, date: d.date };
    });
    out.parking = (r.parking_lot || []).map(function (x) { return str(x && x.text !== undefined ? x.text : x); }).filter(function (x) { return x.trim(); });
    out.activity = (r.activity || []).map(function (a) { return { date: a.date, action: a.action }; });
    return out;
  };

  function defaultBackend() { try { return root.localStorage || null; } catch (e) { return null; } }
  CM.storage = CM.makeStorage(defaultBackend);

  if (typeof module !== 'undefined' && module.exports) module.exports = CM;
  else root.CM = CM;
})(typeof window !== 'undefined' ? window : globalThis);
