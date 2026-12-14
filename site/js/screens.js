/* Career Mapper screens: My Record, Skills Map, Paths. Calls CM for all logic. */
(function () {
  "use strict";
  var A = window.App, h = A.h, tag = A.tag, na = A.na, btn = A.btn, note = A.note, S = A.screens;
  var LEVELS = A.LEVELS;

  function thinText(t) { return typeof t === "string" && /^thin:\s*/i.test(t) ? { text: t.replace(/^thin:\s*/i, ""), thin: true } : { text: t || "", thin: false }; }
  function jobTitle(rec, id) { var j = (rec.jobs || []).filter(function (x) { return x.id === id; })[0]; return j ? j.title : ""; }
  function kindOf(e) { return e.source === "resume" ? "resume line" : e.source === "self" ? "self-reported" : "example"; }
  function jobDates(j) { return (j.start || "Not provided") + " to " + (j.end || "Not provided"); }
  function levelText(n) { return "Level " + n + ": " + LEVELS[n]; }

  /* ===================== My Record ===================== */
  var showAddJob = false;
  S.record = function (app) {
    var rec = A.rec, jobs = rec.jobs || [];
    if (S.openAddJob) { showAddJob = true; S.openAddJob = false; }
    app.appendChild(h("h1", { text: "My Record" }));
    app.appendChild(h("p", { class: "sub", text: "Everything you told us, in your words. Come back any time to expand an answer, add a job, or add a project." }));
    app.appendChild(h("div", { class: "row", style: "margin-bottom:14px" },
      btn("Add a job or project", "ghost", function () { showAddJob = !showAddJob; A.render(); }),
      A.resumeButton("Upload a resume (PDF or Word)", "ghost"),
      btn("Print or save as PDF", "quiet", function () { A.go("report"); }),
      btn("Download record (JSON)", "quiet", function () { A.download(CM.storage.exportJSON(A.rec)); }),
      A.fileButton("Load a saved record (.json)", "quiet", function (f) {
        A.loadFile(f, function (r) { if (!r.ok) return A.toast(r.error); CM.storage.setActive(r.id || r.record.profile.id); A.rec = CM.storage.get(r.id || r.record.profile.id); A.toast("File loaded."); A.render(); });
      })));
    if (showAddJob) {
      var c = h("div", { class: "card" }, h("h2", { text: "Add a job or project" }),
        h("p", { class: "small muted", text: "The Coach then asks the Pass 1 questions (parts A to C), and any examples. Skills only enter the record from your answers." }));
      A.iv.mode = "quick";
      A.jobForm(c, function () { showAddJob = false; A.iv.stage = null; A.go("interview"); }, function () { showAddJob = false; A.render(); });
      app.appendChild(c);
    }
    if (!jobs.length && !(rec.skills || []).length) {
      app.appendChild(h("div", { class: "card" }, h("p", { text: "Nothing here yet. Your record fills in as you answer the interview." }), btn("Go to the interview", "", function () { A.go("interview"); })));
    }
    jobs.forEach(function (j) { app.appendChild(jobCard(j)); });
    app.appendChild(skillsCard());
    app.appendChild(goalsCard());
    app.appendChild((rec.skills || []).length
      ? A.nextCard("Next: see your Skills Map", "Your answers and goals save as you go. The Skills Map shows each skill with your own words behind it.", "Open the Skills Map", "map", ["Compare paths", "paths"])
      : A.nextCard("Next: finish the interview", "Skills appear here once you describe an example in the interview.", "Go to the interview", "interview"));
    var acts = rec.activity || [];
    app.appendChild(h("div", { class: "card" }, h("h2", { text: "Activity" }),
      acts.length ? h("ul", { style: "margin:0;padding-left:18px" }, acts.map(function (a) { return h("li", {}, h("span", { class: "muted small", text: a.date + " " }), a.action); })) : h("p", { text: "Nothing yet." })));
  };

  function deleteJobAsk(j) {
    var im = CM.record.deleteJobImpact(A.rec, j.id), body = h("div", {});
    body.appendChild(h("p", { text: "Delete " + (j.title || "this job") + (j.employer ? " at " + j.employer : "") + " from your record? This cannot be undone. Download your record first if you want a copy." }));
    if (im.evidence || im.drafts) {
      var parts = [];
      if (im.evidence) parts.push(im.evidence + " skill example" + (im.evidence === 1 ? "" : "s") + " taken from this job (" + im.skills.join(", ") + ")");
      if (im.drafts) parts.push(im.drafts + " saved LinkedIn draft" + (im.drafts === 1 ? "" : "s"));
      body.appendChild(h("p", { style: "font-weight:600", text: "This also removes: " + parts.join(" and ") + "." }));
      if (im.removedSkills.length) body.appendChild(h("p", { text: "These skills have no other example, so they leave your Skills Map: " + im.removedSkills.join(", ") + "." }));
      else if (im.evidence) body.appendChild(h("p", { text: "Every one of those skills has another example, so they stay on your map." }));
    } else body.appendChild(h("p", { class: "muted", text: "No skills are tied to this job." }));
    A.dialog("Delete this job?", body, [{ label: "Delete job", fn: function () { if (A.apply(CM.record.deleteJob(A.rec, j.id))) { A.toast("Job deleted."); A.render(); } } }, { label: "Keep it", cls: "quiet" }]);
  }

  function jobCard(j) {
    var rec = A.rec, card = h("div", { class: "card" });
    var tt = thinText(j.title);
    card.appendChild(h("div", { class: "row between" },
      h("div", {}, h("h2", {}, tt.text || "Untitled", " ", tt.thin ? tag("thin", "thin") : null, " ", j.confirmed ? tag("Confirmed", "shown") : null, " ", j.deferred ? tag("Skipped for now", "") : null),
        h("div", { class: "muted small", text: (j.employer || "Not provided") + " · " + jobDates(j) + " · " + (j.mode === "quick" ? "Pass 1: the basics" : "All passes") })),
      h("div", { class: "row" }, j.deferred ? btn("Do this job", "", function () { A.doJobNow(j.id); }) : null, j.mode === "quick" && j.confirmed ? btn("Come back to add more", "ghost sm", function () { A.comeBack(j.id); }) : null, btn("Add more", "ghost sm", function () { S.openAddMore = S.openAddMore === j.id ? null : j.id; A.render(); }),
        btn("Suggest skills", "ghost sm", function () { S.openSkills = S.openSkills === j.id ? null : j.id; A.render(); }),
        btn("Edit", "quiet sm", function () { editJob(j); }),
        btn("Delete", "quiet sm", function () { deleteJobAsk(j); }))));
    var any = false;
    function item(kind, text) {
      var t = thinText(text); if (!t.text) return; any = true;
      card.appendChild(h("div", { class: "quote" }, tag(kind), " ", t.text, t.thin ? [" ", tag("thin", "thin")] : null));
    }
    [["first month", "first_month"], ["team and manager", "team_climate"], ["learned from", "learned_from"], ["proudest of", "proudest"], ["went unrecognized", "undersold"], ["what went wrong", "lessons"], ["keep and drop", "keep_drop"], ["benefits", "benefits"], ["pay, looking back", "money_lessons"], ["took with me", "took_with"], ["what pushed you to grow", "growth"]].forEach(function (p) { item(p[0], j[p[1]]); });
    item("organization", j.org); item("hired for vs. did", j.hired_vs_did); item("made, ran or improved", j.work_products);
    (j.duties || []).forEach(function (d) { item("in your words", d); });
    (j.accomplishments || []).forEach(function (a) { item("example", [a.problem, a.my_part, a.result].filter(Boolean).join(" ")); });
    if (j.joy || j.drain) { any = true; card.appendChild(h("p", { class: "small", text: (j.joy ? "Joy: " + thinText(j.joy).text + "  " : "") + (j.drain ? "Drain: " + thinText(j.drain).text : "") })); }
    var rv = j.reader_view || {};
    item("where it pointed", rv.points_toward); item("would surprise a reader", rv.surprise); item("a resume would not show", rv.resume_hides);
    if ((j.skipped || []).length) card.appendChild(h("p", { class: "small muted" }, "Skipped: " + j.skipped.join(", ") + " ", tag("thin", "thin")));
    if (!any) card.appendChild(h("p", { class: "muted", text: "Listed on the resume. Not expanded yet." }));
    if (S.openSkills === j.id) {
      var sk = h("div", { class: "note" }), items = A.jobSkillItems(j);
      if (!items.length) sk.appendChild(h("p", { text: "Nothing has been described for this job yet, so there is nothing to suggest from. Use Add more first." }));
      else A.skillsCheck(sk, items, function () { S.openSkills = null; A.render(); });
      card.appendChild(sk);
    }
    if (S.openAddMore === j.id) card.appendChild(addMore(j));
    return card;
  }

  function addMore(j) {
    var box = h("div", { class: "note" });
    box.appendChild(h("p", { text: "Add more to this job. Describe a specific time and your own part." }));
    var ta = h("textarea", { id: "am" + j.id }), out = h("div");
    A.Draft.bind(ta, "am_" + j.id);
    box.appendChild(h("label", { for: "am" + j.id, text: "What did you do, and how did it turn out?" }));
    box.appendChild(ta);
    box.appendChild(h("div", { class: "row", style: "margin-top:8px" },
      btn("Suggest skills from this text", "", function () { suggest(); }), btn("Cancel", "quiet", function () { A.Draft.clear("am_" + j.id); S.openAddMore = null; A.render(); })));
    box.appendChild(out);
    function suggest() {
      out.textContent = "";
      var text = ta.value.trim();
      if (!text) {
        out.appendChild(h("p", { class: "err", role: "status", text: "Write a few words about what you did first, then press this button. Or check what you already told us for this job:" }));
        out.appendChild(btn("Suggest skills from my earlier answers", "ghost", function () { S.openAddMore = null; S.openSkills = j.id; A.render(); }));
        ta.focus(); return;
      }
      var rejected = [];
      (A.rec.skills || []).forEach(function (s) { if ((s.evidence || []).some(function (e) { return e.rejected; })) rejected.push(s.name); });
      var sg = CM.suggestSkills(text, { rejected: rejected });
      if (!sg.length) { out.appendChild(h("p", { text: "No keyword matches. Nothing is added." })); return; }
      out.appendChild(h("p", { text: "Suggested by keyword. You decide." }));
      var rows = sg.map(function (s, i) {
        var cb = h("input", { type: "checkbox", id: "amc" + i }), sel = h("select", { "aria-label": "Level for " + s.skill },
          h("option", { value: "1", text: "Level 1: I did this" }), h("option", { value: "2", text: "Level 2: I can describe a specific time", selected: true }));
        out.appendChild(h("div", { class: "row" }, cb, h("label", { class: "inline", for: "amc" + i, text: s.skill }), sel));
        return { s: s, cb: cb, sel: sel };
      });
      out.appendChild(h("div", { class: "row", style: "margin-top:8px" }, btn("Save to my record", "", function () {
        var ticked = rows.filter(function (r) { return r.cb.checked; });
        if (!ticked.length) return A.toast("Nothing ticked, so nothing was added.");
        var ex = CM.record.addExample(A.rec, j.id, { problem: "", my_part: text, tools: [], result: "" });
        if (!A.apply(ex)) return;
        ticked.forEach(function (r) {
          A.apply(CM.record.addSkillEvidence(A.rec, { name: r.s.skill, type: "skill", source: "example", jobId: j.id, exampleId: ex.id, quote: text, context: "workplace", level: Number(r.sel.value), confirmed: true }));
        });
        A.Draft.clear("am_" + j.id);
        A.toast("Saved. The Skills Map and Paths match counts have updated.");
        S.gapAfterAddMore = true; A.render();
      })));
    }
    if (S.gapAfterAddMore) {
      var g = h("div", { class: "card" });
      A.gapPanel(g, function (what) {
        if (what === "again") return A.render();
        S.gapAfterAddMore = false; if (what === "describe") S.openAddMore = j.id; A.render();
      }, j.id);
      if (g.childNodes.length) box.appendChild(g); else S.gapAfterAddMore = false;
    }
    return box;
  }

  function editJob(j) {
    var f = {};
    function fld(k, lab, val, multi) { f[k] = h(multi ? "textarea" : "input", multi ? { id: "ej" + k } : { type: "text", id: "ej" + k }); f[k].value = val || ""; return h("div", {}, h("label", { for: "ej" + k, text: lab }), f[k]); }
    var body = h("div", {}, fld("title", "Title", j.title), fld("employer", "Organization", j.employer), fld("start", "Start (YYYY-MM)", j.start), fld("end", "End (YYYY-MM or present)", j.end));
    (j.accomplishments || []).forEach(function (a, i) {
      body.appendChild(fld("p" + i, "Example " + (i + 1) + ": the problem", a.problem, true));
      body.appendChild(fld("m" + i, "Example " + (i + 1) + ": what you did", a.my_part, true));
      body.appendChild(fld("r" + i, "Example " + (i + 1) + ": how it turned out", a.result, true));
    });
    body.appendChild(fld("joy", "Joy", j.joy, true)); body.appendChild(fld("drain", "Drain", j.drain, true));
    A.dialog("Edit job", body, [{ label: "Save", fn: function () {
      A.editRec(function (r) {
        var x = r.jobs.filter(function (q) { return q.id === j.id; })[0];
        x.title = f.title.value.trim() || x.title; x.employer = f.employer.value.trim();
        x.start = f.start.value.trim() || null; x.end = f.end.value.trim() || null;
        x.joy = f.joy.value; x.drain = f.drain.value;
        (x.accomplishments || []).forEach(function (a, i) { a.problem = f["p" + i].value; a.my_part = f["m" + i].value; a.result = f["r" + i].value; });
      });
      setTimeout(A.render, 0);
    } }, { label: "Cancel", cls: "quiet" }]);
  }

  function skillsCard() {
    var rec = A.rec, skills = CM.calc.skillsOnMap(rec);
    var card = h("div", { class: "card" }, h("h2", { text: "Skills (BLS skill list)" }),
      h("p", { class: "small muted", style: "margin:0 0 8px", text: "BLS is the U.S. Bureau of Labor Statistics, the government agency that publishes jobs data. It rates every occupation on the same list of 17 skills, so your skills use those names and can be compared with real jobs." }));
    if (!skills.length) card.appendChild(h("p", { text: "No skills yet. A skill appears only when you have described an example, or listed it on your resume." }));
    else {
      var t = h("table", {}, h("caption", { class: "sr", text: "Skills with evidence in your record" }),
        h("thead", {}, h("tr", {}, ["Skill", "Evidence level", "Context", "Independence", "Energy", "Examples (separate)"].map(function (x) { return h("th", { scope: "col", text: x }); }))));
      var tb = h("tbody");
      skills.forEach(function (s) {
        var sel = h("select", { "aria-label": "Evidence level for " + s.name, onchange: function () { A.apply(CM.record.setSkillLevel(A.rec, s.name, Number(sel.value))); A.render(); } });
        var maxL = CM.record.maxLevel ? CM.record.maxLevel(s, A.rec) : CM.calc.suggestLevel(s, A.rec);
        [0, 1, 2, 3].filter(function (l) { return l <= Math.max(maxL, s.level); }).forEach(function (l) { sel.appendChild(h("option", { value: String(l), text: levelText(l), selected: s.level === l })); });
        tb.appendChild(h("tr", {}, h("th", { scope: "row", text: s.name }), h("td", {}, sel), h("td", { text: s.context || "Not provided" }),
          h("td", { text: s.independence || "Not provided" }), h("td", { text: s.energy || "not asked" }), h("td", { text: String(CM.calc.countExamples(s)) })));
      });
      t.appendChild(tb); card.appendChild(h("div", { class: "scroll" }, t));
    }
    var gaps = (rec.skill_checks || []).filter(function (c) { return c.answer === "does not have"; });
    if (gaps.length) {
      card.appendChild(h("h3", { style: "margin-top:12px", text: "Skills you said you do not have" }));
      gaps.forEach(function (g) {
        card.appendChild(h("div", { class: "row" }, tag("Gap", "gap"), g.skill, btn("Undo gap", "quiet sm", function () { A.apply(CM.record.undoGap(A.rec, g.skill)); A.render(); })));
      });
    }
    card.appendChild(note("Each skill needs at least one example or resume line behind it. Training alone never counts as workplace evidence."));
    return card;
  }

  function goalsCard() {
    var rec = A.rec, g = rec.goals || {};
    var two = h("textarea", { id: "g2" }); two.value = g.two_years || "";
    var pri = h("input", { type: "text", id: "gp" }); pri.value = (g.priorities || []).join(", ");
    var lim = h("input", { type: "text", id: "gl" }); lim.value = (g.limits || []).join(", ");
    var paid = (rec.jobs || []).some(function (j) { return j.earnings_start || j.earnings_end; });
    return h("div", { class: "card" }, h("h2", { text: "Goals" }),
      h("label", { for: "g2", text: "Where do you want to be in two years?" }), two,
      h("label", { for: "gp", text: "What matters most, in order (separate with commas)" }), pri,
      h("label", { for: "gl", text: "What limits your choices (separate with commas)" }), lim,
      h("p", {}, "Pay history: ", paid ? "given in the jobs above" : tag("Not provided", "thin")),
      [["Role you could land", "level"], ["Timing", "timing"], ["Best environment", "environment"], ["Dealbreakers", "dealbreakers"], ["Pay bars", "money"], ["How you got into this work", "origin_story"], ["Patterns across jobs", "patterns"]]
        .filter(function (p) { return g[p[1]]; }).map(function (p) { return h("div", { class: "quote" }, tag(p[0]), " ", g[p[1]]); }),
      h("div", { class: "row" }, btn("Save goals", "", function () {
        var split = function (s) { return s.split(",").map(function (x) { return x.trim(); }).filter(Boolean); };
        if (A.editRec(function (r) { r.goals = r.goals || {}; r.goals.two_years = two.value.trim(); r.goals.priorities = split(pri.value); r.goals.limits = split(lim.value); })) A.toast("Goals saved. Next: open the Skills Map below.");
      })));
  }

  /* A "what next" card for the end of a screen, so no tab is a dead end. Order: Interview, My Record, Skills Map, Paths, Pay, LinkedIn, Home. */
  A.nextCard = function (title, text, label, route, second) {
    return h("div", { class: "card next-step" }, h("h2", { text: title }), h("p", { text: text }),
      h("div", { class: "row" }, btn(label, "", function () { A.go(route); }),
        second ? btn(second[0], "ghost", function () { A.go(second[1]); }) : null));
  };

  /* ===================== Skills Map ===================== */
  var view = null;
  S.map = function (app) {
    var rec = A.rec, data = A.data;
    if (!view) view = window.matchMedia("(max-width:600px)").matches ? "table" : "map";
    var skills = CM.calc.skillsOnMap(rec);
    app.appendChild(h("h1", { text: "Skills Map" }));
    app.appendChild(h("p", { class: "sub", text: "Built only from what you said or listed. Bubble size grows with how many times you mentioned a skill (examples and self-reported); shade is the evidence level. Click a bubble for your own words." }));
    app.appendChild(h("p", { class: "small muted", style: "margin:0 0 10px", text: "Skill names come from the BLS list. BLS is the U.S. Bureau of Labor Statistics, the government agency that publishes jobs data. It rates every occupation on the same 17 skills, so your skills can be compared with real jobs." }));
    if (!skills.length && !rejectedSkills().length) {
      app.appendChild(h("div", { class: "card" }, h("p", { text: "No skills yet. A skill appears only when you have described an example, or listed it on your resume." }), btn("Go to the interview", "", function () { A.go("interview"); })));
      return;
    }
    var sel = S.mapSel && skills.some(function (s) { return s.name === S.mapSel; }) ? S.mapSel : (rejectedSkills().some(function (s) { return s.name === S.mapSel; }) ? S.mapSel : null);
    app.appendChild(h("div", { class: "row", style: "margin-bottom:12px" },
      btn("Map", "chip", function () { view = "map"; A.render(); }, { "aria-pressed": String(view === "map") }),
      btn("Table", "chip", function () { view = "table"; A.render(); }, { "aria-pressed": String(view === "table") })));
    var nSelf = skills.filter(function (x) { return x.level === 1; }).length, nList = skills.filter(function (x) { return x.level === 0; }).length;
    if (nSelf || nList) app.appendChild(h("p", { class: "small", style: "margin:0 0 10px" }, h("strong", { text: [nSelf ? nSelf + (nSelf === 1 ? " skill is" : " skills are") + " self-reported only" : "", nList ? nList + " listed without an example" : ""].filter(Boolean).join("; ") + ". " }), "An example of a time you used it makes a skill stronger. Pick a skill to add one."));
    var left = h("div", { class: "card" });
    if (view === "map") left.appendChild(bubbleMap(skills, sel)); else left.appendChild(skillTable(skills, sel));
    var missing = CM.calc.notOnMap(rec, data);
    left.appendChild(h("details", {}, h("summary", { text: "Not on the map (no example or listing yet): " + missing.length + " of " + data.skillNames.length + " BLS skills" }),
      h("p", { text: missing.join(", ") }), h("p", { class: "small muted", text: "These show as Skill Not On Record in Paths." })));
    var rej = rejectedSkills();
    if (rej.length) left.appendChild(h("details", {}, h("summary", { text: "Rejected tags (" + rej.length + ")" }),
      rej.map(function (s) { return h("div", { class: "row" }, s.name, btn("Open", "quiet sm", function () { S.mapSel = s.name; A.render(); })); })));
    var panel = h("aside", { class: "card panel" + (sel ? " has-sel" : ""), "aria-live": "polite" });
    skillPanel(panel, sel);
    var ideas = h("div", { class: "card", style: "margin-top:16px" }, h("h2", { text: "Skills ideation" }),
      newPathBody({ intro: "Not sure where your skills could go? Write what you want to explore, then ask the AI where your confirmed skills could transfer. It only suggests ideas; nothing is saved except your note." }),
      h("div", { class: "row", style: "margin-top:12px" }, btn("See how your skills line up to paths", "", function () { location.hash = "#/paths"; })));
    app.appendChild(h("div", { class: "gridmap" }, left, h("div", {}, panel, ideas)));
    if (sel) document.addEventListener("keydown", escClose);
  };
  function escClose(e) { if (e.key === "Escape" && S.mapSel) { document.removeEventListener("keydown", escClose); S.mapSel = null; A.render(); } }
  function rejectedSkills() {
    return (A.rec.skills || []).filter(function (s) { return (s.evidence || []).length && !CM.calc.activeEvidence(s).length; });
  }

  /* Fixed slots on a 760x400 canvas, same spread as the approved mockup (extra slots for up to 17 skills). */
  var SLOTS = [[120,120],[270,190],[170,320],[480,120],[630,215],[480,310],[360,55],[650,70],[330,345],[60,235],[580,345],[250,55],[50,60],[720,150],[430,215],[100,380],[700,330]];
  var SUB = ["listed only", "self-reported", "example", "example with result"];
  function labelLines(k) {
    if (k.length <= 20) return [k];
    var w = k.split(" "), i = Math.ceil(w.length / 2);
    return [w.slice(0, i).join(" "), w.slice(i).join(" ")];
  }
  function bubbleMap(skills, sel, plain) { /* plain: static drawing for the printed report (no buttons, no click) */
    var W = 760, H = 430;
    var info = skills.map(function (s, i) {
      var n = CM.calc.countExamples(s), m = CM.calc.countMentions(s), sl = SLOTS[i % SLOTS.length];
      return { s: s, n: n, m: m, cx: sl[0], cy: sl[1], r: m === 0 ? 24 : 22 + 14 * Math.min(m, 4) }; /* size = mentions (examples + self-reported) */
    });
    var NS = "http://www.w3.org/2000/svg";
    function s(name, attrs, kids) { var e = document.createElementNS(NS, name); Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); }); (kids || []).forEach(function (c) { e.appendChild(c); }); return e; }
    var svg = s("svg", { viewBox: "0 0 " + W + " " + H, width: "100%", role: "img", "aria-label": plain ? "Bubble map of skills. The skills table below has the same information." : "Bubble map of skills. A table with the same information is under the Table button." });
    var byName = {}; info.forEach(function (b) { byName[b.s.name] = b; });
    var related = sel ? CM.calc.relatedSkills(A.rec, sel) : [];
    info.forEach(function (b) {
      CM.calc.relatedSkills(A.rec, b.s.name).forEach(function (o) {
        if (o > b.s.name && byName[o]) {
          var on = sel && (b.s.name === sel || o === sel);
          var o2 = byName[o], dx = o2.cx - b.cx, dy = o2.cy - b.cy, len = Math.sqrt(dx * dx + dy * dy) || 1; /* start and end at the bubble edges, not the centres */
          svg.appendChild(s("line", { x1: b.cx + dx / len * (b.r + 2), y1: b.cy + dy / len * (b.r + 2), x2: o2.cx - dx / len * (o2.r + 2), y2: o2.cy - dy / len * (o2.r + 2), stroke: "#8b93a1", "stroke-width": on ? 2 : 1, "stroke-linecap": "round", opacity: on ? .55 : (sel ? .12 : .3) }));
        }
      });
    });
    /* Suggested satellites: only around the selected bubble, dashed, never counted. Numbers match the panel list. */
    if (sel && byName[sel]) {
      var sb = byName[sel], sugg = CM.calc.suggestionsFor(A.rec, A.data, sel).filter(function (x) { return x.status === "new"; });
      sugg.forEach(function (x, i) {
        var ang = (sb.cy < 120 ? (sb.cx < W / 2 ? -0.55 : Math.PI + 0.55) : -Math.PI / 2) + (i - (sugg.length - 1) / 2) * 0.8; /* near the top edge, fan sideways so they miss the label under the bubble */
        var d = sb.r + 34, sx = Math.max(16, Math.min(W - 16, sb.cx + d * Math.cos(ang))), sy = Math.max(16, Math.min(H - 16, sb.cy + d * Math.sin(ang)));
        var tc = false;
        svg.appendChild(s("line", { x1: sb.cx, y1: sb.cy, x2: sx, y2: sy, stroke: "#c28a00", "stroke-width": 1.5, "stroke-dasharray": "3 3" }));
        var t = s("text", { x: sx, y: sy + 4, "text-anchor": "middle", "font-size": 12, fill: "#6b4c00", "font-weight": 700 }); t.textContent = String(i + 1);
        var tt = s("title", {}); tt.textContent = "Suggested, not yet yours: " + x.task;
        svg.appendChild(s("g", { "data-suggested": String(i + 1) }, [s("circle", { cx: sx, cy: sy, r: 14, fill: tc ? "#fff4d2" : "#fff", stroke: "#c28a00", "stroke-width": 2, "stroke-dasharray": "4 3" }), t, tt]));
      });
    }
    var fills = ["#fff", "#d5deb9", "#8a9e63", "#55683A"];
    info.forEach(function (b) {
      var dim = sel && b.s.name !== sel && related.indexOf(b.s.name) < 0;
      var open = function () { S.mapSel = b.s.name; A.render(); setTimeout(function () { var q = document.querySelector("[data-skill=\"" + b.s.name.replace(/"/g, "") + "\"]"); if (q) q.focus(); }, 0); };
      var g = s("g", Object.assign({ class: "bub" }, plain ? {} : { tabindex: "0", role: "button", "data-skill": b.s.name }, { "aria-label": b.s.name + ", " + LEVELS[b.s.level] + ", " + b.m + " mention" + (b.m === 1 ? "" : "s"), opacity: dim ? .6 : 1 }), [
        s("circle", { class: "main", cx: b.cx, cy: b.cy, r: b.r, fill: fills[b.s.level], stroke: b.s.level === 0 ? "#55683A" : "#fff", "stroke-width": 2, "stroke-dasharray": b.s.level === 0 ? "6 4" : "none" }),
        (function () {
          var ls = labelLines(b.s.name), t = s("text", { x: b.cx, y: b.cy + b.r + 16, "text-anchor": "middle", "font-size": 12.5, fill: "#1a1d23", stroke: "#fffefb", "stroke-width": 4, "paint-order": "stroke", "stroke-linejoin": "round" });
          ls.forEach(function (l, i) { var ts = s("tspan", { x: b.cx }); if (i) ts.setAttribute("dy", "14"); ts.textContent = l; t.appendChild(ts); });
          var sub = s("tspan", { x: b.cx, dy: "14", "font-size": 11, fill: "#555" }); sub.textContent = SUB[b.s.level]; t.appendChild(sub);
          return t;
        })(),
        (function () { var t = s("title", {}); t.textContent = b.s.name + ": " + LEVELS[b.s.level] + ", " + b.n + " example" + (b.n === 1 ? "" : "s") + ", " + (b.m - b.n) + " self-reported"; return t; })()
      ]);
      if (!plain) {
        g.addEventListener("click", open);
        g.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
      }
      svg.appendChild(g);
    });
    return h("div", {}, svg,
      h("div", { class: "legend", style: "margin-top:8px" },
        h("span", {}, h("span", { class: "sw d" }), "Listed only (no example)"),
        h("span", {}, h("span", { class: "sw", style: "background:#d5deb9" }), "Self-reported"),
        h("span", {}, h("span", { class: "sw", style: "background:#8a9e63" }), "Example"),
        h("span", {}, h("span", { class: "sw", style: "background:#55683A" }), "Example with result")),
      h("p", { class: "small muted", text: "Size of bubble is not indicative of strength or proficiency level. Lines join skills that share an example." }));
  }

  A.bubbleMapPlain = function (skills) { return bubbleMap(skills, null, true); };

  function skillTable(skills, sel) {
    var t = h("table", {}, h("caption", { text: "Skills with evidence in your record" }),
      h("thead", {}, h("tr", {}, ["Skill", "Examples", "Evidence level", "Related skills"].map(function (x) { return h("th", { scope: "col", text: x }); }))));
    var tb = h("tbody");
    skills.forEach(function (s) {
      var rel = CM.calc.relatedSkills(A.rec, s.name);
      tb.appendChild(h("tr", { class: s.name === sel ? "chosen" : "" },
        h("th", { scope: "row" }, h("button", { type: "button", class: "linkbtn", text: s.name, onclick: function () { S.mapSel = s.name; A.render(); } })),
        h("td", { text: String(CM.calc.countExamples(s)) }), h("td", { text: s.level + " " + LEVELS[s.level] }), h("td", { text: rel.length ? rel.join(", ") : "none" })));
    });
    t.appendChild(tb);
    return h("div", { class: "scroll" }, t);
  }

  /* Suggested related tasks. Source named on screen. Saying where you did it confirms it: one Self-reported line is added to the skill. */
  var sugOpen = {};
  function suggestionSection(p, name) {
    var list = CM.calc.suggestionsFor(A.rec, A.data, name);
    var box = h("div", { class: "card", style: "border-style:dashed;border-color:#c28a00;margin-top:12px" });
    box.appendChild(h("h3", { style: "margin-top:0", text: "Suggested, not yet yours" }));
    if (!list.length) { box.appendChild(h("p", { class: "small muted", text: "No suggestions: this skill is not a top-3 BLS skill for any occupation with task data." })); p.appendChild(box); return; }
    box.appendChild(h("p", { class: "small muted", text: "Tasks from O*NET for occupations where this is a top-3 BLS skill. They may or may not be true for you. Nothing here is on your map until you say where you did it. Then it is added as Self-reported, which is the lowest evidence level." }));
    list.forEach(function (x, i) {
      var key = name + "|" + x.task_id, row = h("div", { class: "quote" + (x.status === "dropped" ? " rej" : "") });
      row.appendChild(h("div", {}, tag(String(i + 1)), " Did you ever do this? ", h("span", { class: "qt", text: x.task }),
        h("div", { class: "small muted", text: "Seen in: " + x.occupation })));
      var act = h("div", { class: "row", style: "margin-top:6px" });
      function setS(status, where, okMsg) { if (A.apply(CM.record.setSuggestion(A.rec, name, x.task_id, status, where, x.task))) { delete sugOpen[key]; if (okMsg) A.toast(okMsg); A.render(); } }
      if (x.status === "dropped") {
        act.appendChild(tag("Dropped")); act.appendChild(btn("Undo", "quiet sm", function () { setS("new", null); }));
      } else if (x.status === "confirmed") {
        var jobs = (A.rec.jobs || []), j = jobs.filter(function (q) { return q.id === x.where.job_id; })[0];
        act.appendChild(tag("Added as Self-reported", "shown"));
        act.appendChild(h("span", { class: "small", text: "Where: " + x.where.kind + (j ? " (" + (j.title || "job") + (j.employer ? ", " + j.employer : "") + ")" : "") + (x.where.note ? ", " + x.where.note : "") }));
        act.appendChild(btn("Remove", "quiet sm", function () { setS("new", null, "Removed from your record."); }));
      } else if (!sugOpen[key]) {
        act.appendChild(btn("Yes, I did this", "sm", function () { sugOpen[key] = true; A.render(); }));
        act.appendChild(btn("No, drop it", "quiet sm", function () { setS("dropped", null); }));
      } else {
        row.appendChild(h("label", { class: "small", style: "display:block;margin-top:8px", text: "Where did you do this?" }));
        var kind = h("select", { "aria-label": "Where did you do this?" }, [h("option", { value: "", text: "Choose one" }), h("option", { value: "job", text: "In a job" }), h("option", { value: "school project", text: "In a school project" }), h("option", { value: "personal project", text: "In a personal project" })]);
        var jobSel = h("select", { "aria-label": "Which job?", hidden: true }, (A.rec.jobs || []).map(function (q) { return h("option", { value: q.id, text: (q.title || "Job") + (q.employer ? ", " + q.employer : "") }); }));
        var noteIn = h("input", { type: "text", placeholder: "Optional: a few words on what it was", "aria-label": "A few words on what it was", maxlength: "300" });
        kind.addEventListener("change", function () { jobSel.hidden = !(kind.value === "job" && jobSel.options.length); });
        row.appendChild(h("div", { class: "row" }, kind, jobSel, noteIn));
        act.appendChild(btn("Save and add", "sm", function () {
          if (!kind.value) { A.toast("Choose where you did it first."); return; }
          setS("confirmed", { kind: kind.value, job_id: kind.value === "job" && jobSel.value ? jobSel.value : "", note: noteIn.value.trim() }, "Added to your map as Self-reported.");
        }));
        act.appendChild(btn("Cancel", "quiet sm", function () { delete sugOpen[key]; A.render(); }));
      }
      row.appendChild(act); box.appendChild(row);
    });
    p.appendChild(box);
  }

  var STRENGTHEN = ["Can you give a specific time you used this? What was your part?", "Can you describe one specific time, and what you did personally?", "How did it turn out? Say what was different afterward. A number helps if you have one, but it is not required.", "Is this still current?"];
  function skillPanel(p, name) {
    var rec = A.rec, data = A.data;
    if (!name) {
      p.appendChild(h("h2", { text: "Pick a skill" }));
      p.appendChild(h("p", { text: "Click or tap a bubble to see where it came from, which skills share its examples, and where it is used across all occupations." }));
      return;
    }
    var s = (rec.skills || []).filter(function (x) { return x.name === name; })[0];
    if (!s) { S.mapSel = null; return skillPanel(p, null); }
    p.appendChild(h("div", { class: "row between" }, h("h2", { text: s.name }), btn("Close", "quiet only-phone", function () { S.mapSel = null; A.render(); })));
    p.appendChild(h("div", {}, tag(levelText(s.level)), tag("energy: " + (s.energy || "not asked"))));
    if (s.level <= 1) p.appendChild(h("div", { class: "card", style: "background:#eef2e2;border-color:#c9d4a8;margin-top:12px" }, h("p", { style: "margin:0 0 8px", text: "Next step: describe one time you used " + s.name + "." }),
      btn("Add an example", "sm", function () { var js = A.rec.jobs || []; S.openAddMore = js.length ? js[js.length - 1].id : null; A.go(js.length ? "record" : "interview"); })));
    p.appendChild(h("h3", { style: "margin-top:12px", text: "Your words" }));
    (s.evidence || []).forEach(function (e, i) {
      p.appendChild(h("div", { class: "quote" + (e.rejected ? " rej" : "") },
        tag(kindOf(e)), " ", h("span", { class: "qt", text: "“" + e.quote + "”" }), e.job_id ? h("span", { class: "muted", text: " (" + jobTitle(rec, e.job_id) + ") " }) : " ", e.rejected ? [tag("Rejected", "gap"), " "] : null,
        e.rejected ? btn("Undo", "quiet sm", function () { A.apply(CM.record.restoreEvidence(A.rec, s.name, i)); A.render(); })
          : btn("That's not right", "quiet sm", function () {
            var res = CM.record.rejectEvidence(A.rec, s.name, i);
            if (!A.apply(res)) return;
            var still = (A.rec.skills.filter(function (x) { return x.name === s.name; })[0] || { evidence: [] }).evidence.some(function (x) { return !x.rejected; });
            if (!still) A.toast("Removed from the map. Undo is in the skill's panel under Rejected.");
            A.render();
          })));
    });
    var rel = CM.calc.relatedSkills(rec, s.name);
    p.appendChild(h("h3", { text: "Related skills" }));
    p.appendChild(h("p", {}, rel.length ? rel.map(function (r) { return h("button", { type: "button", class: "linkbtn", style: "margin-right:10px", text: r, onclick: function () { S.mapSel = r; A.render(); } }); }) : "none"));
    suggestionSection(p, s.name);
    p.appendChild(h("h3", { text: "To strengthen" }));
    p.appendChild(h("p", { text: STRENGTHEN[s.level] }));
    var w = CM.calc.whereUsed(s.name, data);
    p.appendChild(h("h3", { text: "Where this skill is used" }));
    if (!w.count) p.appendChild(h("p", { text: "Not in the top 3 of any of the " + data.occupations.length + " occupations." }));
    else {
      var lc = Object.keys(w.labelCounts).map(function (k) { return w.labelCounts[k] + " " + k; }).join(", ");
      p.appendChild(h("p", { text: "Listed among the top 3 BLS skills of " + w.count + " of the " + data.occupations.length + " occupations; " + w.growingCount + " are Growing (above the " + data.baseline + "% all-occupations rate). AI use labels: " + lc + "." }));
      /* Long lists: the 10 closest to your record first (relevance order), the rest behind a button. */
      var relW = CM.calc.relevance(A.rec, data), rank = {};
      if (relW) relW.order.forEach(function (o, i) { rank[o.soc] = i; });
      var items = w.socs.map(function (soc, i) { return { soc: soc, title: w.titles[i], i: i }; });
      if (relW) items.sort(function (a, b) { return rank[a.soc] - rank[b.soc]; });
      var showN = S.whereAll === s.name ? items.length : 10;
      p.appendChild(h("ul", {}, items.slice(0, showN).map(function (x) {
        return h("li", {}, h("button", { type: "button", class: "linkbtn", text: x.title, onclick: function () { occPanel(x.soc); } }));
      })));
      if (items.length > 10) p.appendChild(S.whereAll === s.name
        ? btn("Show fewer", "quiet sm", function () { S.whereAll = null; A.render(); })
        : btn("Show all " + items.length, "quiet sm", function () { S.whereAll = s.name; A.render(); }));
    }
    p.appendChild(h("p", {}, "BLS AI exposure: ", w.exposure === CM.NA ? na() : w.exposure));
    p.appendChild(note(CM.NOTES.BLS_EXPOSURE));
    p.appendChild(note(CM.NOTES.AI_LABEL));
  }

  /* ===================== Paths ===================== */
  /* Plain one-line meanings for the AI label names. The labels themselves come from the data and are not changed. */
  CM.AI_GLOSS = {
    "Augment": "AI mostly helps a person do these tasks.",
    "Replace-leaning": "AI is mostly used to do these tasks itself.",
    "Insulated (so far)": "Little AI use seen on these tasks so far.",
    "Not enough data": "Too few tasks seen to label."
  };
  var sortBy = "relevance", pathQuery = "", pathLimit = 20;
  S.paths = function (app) {
    var rec = A.rec, data = A.data, match = CM.calc.matchAll(rec, data);
    app.appendChild(h("h1", { text: "Paths" }));
    app.appendChild(h("p", { class: "sub", text: "Compare " + data.occupations.length + " occupations. Mark each one Yes or No, then choose one. The app shows trade-offs and never tells you what to pick." }));
    var diff = data.rpp === null ? null : Math.round((data.rpp - 100) * 10) / 10;
    var bar = h("div", { class: "card" }, h("div", { class: "row" },
      h("strong", { text: "Area: " + CM.METRO.name + " (" + CM.METRO.full.replace(", FL", "") + " metro)" }),
      diff === null ? na() : tag("Prices " + Math.abs(diff) + "% " + (diff >= 0 ? "above" : "below") + " the US average (BEA 2025 price parity " + data.rpp + ", whole metro)", "wrap")));
    var sel = h("select", { id: "sort", onchange: function () { sortBy = sel.value; A.render(); } },
      [["relevance", "Most relevant to you"], ["default", "Listed order"], ["pay", "Median pay"], ["growth", "Growth"]].map(function (o) { return h("option", { value: o[0], text: o[1], selected: sortBy === o[0] }); }));
    bar.appendChild(h("div", { style: "max-width:220px;margin-top:8px" }, h("label", { for: "sort", text: "Sort" }), sel));
    app.appendChild(bar);
    function tile(title, body) { return h("div", { class: "card", style: "margin:0" }, h("h3", { style: "margin-top:0", text: title }), body); }
    var guide = h("details", { class: "card guide-fold" }, h("summary", { text: "How to read this table" }),
      h("p", { class: "small muted", text: "Each row is one occupation. Compare them, then answer Good fit? for the ones you have an opinion on. The table describes the work and your recorded evidence. It does not tell you what to pick." }));
    var tiles = h("div", { class: "grid2" },
      tile("AI exposure (BLS)", h("p", { class: "small", style: "margin:0", text: "From the Bureau of Labor Statistics. It shows how much of an occupation's work AI could touch, compared with the other occupations. BLS says it does not mean job loss or automation." })),
      tile("AI use label (Anthropic Economic Index)", h("div", { class: "small" },
        h("p", { style: "margin:0 0 6px", text: "How people actually used Claude on this occupation's tasks in early 2025. It shows how AI is used today, not a prediction about jobs. Click a label to see the tasks behind it." }),
        h("ul", { style: "margin:0;padding-left:18px" },
          h("li", { text: "Augment: AI mostly helps a person do the task." }),
          h("li", { text: "Replace-leaning: AI is mostly used to do the task itself, without a person doing it." }),
          h("li", { text: "Insulated (so far): little AI use seen on these tasks. That does not mean AI cannot do the work." }),
          h("li", { text: "Not enough data: too few tasks were seen to give a label, or a newer occupation with no task data in the Index." }),
          h("li", { text: "* after a label: an earlier match of the data. See Project details." })))),
      tile("Skills match (top 3 BLS skills)", h("p", { class: "small", style: "margin:0", text: "Each occupation has 3 top skills (BLS). \"2 of 3 skills match\" means 2 are on your record with an example. \"+1 unverified\" means you listed a skill but have not given an example yet. A skill you have not added is not counted, and it is not a gap. A Gap shows only if you said you lack that skill. The sort order uses these counts." })),
      tile("Good fit?", h("p", { class: "small", style: "margin:0", text: "Your own answer. Yes means you want to consider it. No sets it aside. Leave it blank if unsure. After a Yes, a Choose button appears so you can pick one path. You can change any answer at any time." })));
    guide.appendChild(tiles);
    app.appendChild(guide);
    function pastJobsNote(rec, data) {
      var jobs = (rec.jobs || []).filter(function (j) { return j.title; }), anchors = CM.calc.pastJobAnchors(rec, data), by = {};
      anchors.forEach(function (a) { by[a.job] = a.socs; });
      if (!jobs.length) return null;
      return h("div", { class: "small", style: "margin:6px 0 0" }, h("div", { text: "Your past jobs, read from the titles you typed:" }),
        h("ul", { style: "margin:2px 0 0;padding-left:18px" }, jobs.map(function (j) {
          var t = String(j.title).trim(), socs = by[t];
          return h("li", { text: t + ": " + (socs ? "fits " + socs.map(function (s) { return data.bySoc[s].title; }).join("; ") : "no match in O*NET's job titles, so nothing is assumed") });
        })));
    }
    var occ = data.occupations.slice(), rel = CM.calc.relevance(rec, data);
    if (sortBy === "relevance" && rel) occ = rel.order.slice();
    if (sortBy === "relevance" && !rel) occ.sort(function (a, b) { return a.title < b.title ? -1 : a.title > b.title ? 1 : 0; });
    if (sortBy === "relevance") app.appendChild(rel
      ? h("details", { class: "small muted", style: "margin:0 0 8px" }, h("summary", { style: "font-weight:400", text: (rel.hasSkills ? "Sorted by your confirmed skills, best matches first." : "You have no confirmed skills yet, so this is sorted only by your past jobs and goals.") + " This is an order, not a recommendation. How the order works" }),
        h("p", { style: "margin:4px 0 0", text: "BLS rates every occupation on all 17 skills from 0 to 100 (its percentile among occupations). For each occupation the ratings are added up, then the share of that total your skills cover is counted: a Shown skill counts in full, a Partly shown skill counts half, and a skill that is a Gap or not on your map counts nothing. That share, out of 100, is the base score (0 until you have skills on your map). Occupations O*NET links to one of your past jobs get up to 15 more (full for that job or a Primary link, half for a Supplemental link, shared out if your job title fits several occupations). Each word an occupation title shares with your job titles or goals adds 3, up to 9. Ties go to the occupation with more of its top 3 BLS skills on your map. Skills you have not confirmed add nothing. The Skills match column still shows just the top 3." }),
        pastJobsNote(rec, data))
      : h("p", { class: "small muted", style: "margin:0 0 8px", text: "Add a job title or goal, or skills, to your record to sort by relevance. Until then the list is in alphabetical order." }));
    if (sortBy === "pay") occ.sort(function (a, b) { return (b.medianPay === null) - (a.medianPay === null) || b.medianPay - a.medianPay; });
    if (sortBy === "growth") occ.sort(function (a, b) { return (b.growthPct === null) - (a.growthPct === null) || b.growthPct - a.growthPct; });
    function pathOf(soc) { return (rec.paths || []).filter(function (p) { return p.soc === soc; })[0] || {}; }
    /* Only a window of the list is drawn: the paths you answered Yes to or chose stay on top, then the first pathLimit. */
    var q = pathQuery.trim().toLowerCase();
    var pool = q ? occ.filter(function (o) { return o.title.toLowerCase().indexOf(q) >= 0 || o.soc.indexOf(q) >= 0 || o.group.toLowerCase().indexOf(q) >= 0; }) : occ;
    var pinned = pool.filter(function (o) { var p = pathOf(o.soc); return p.user_response === "yes" || p.chosen; });
    var rest = pool.filter(function (o) { return pinned.indexOf(o) < 0; });
    var shown = pinned.concat(rest.slice(0, pathLimit));
    var hidden = rest.length - (shown.length - pinned.length);
    var find = h("div", { class: "card" }, h("div", { class: "row" },
      h("div", { style: "flex:1;min-width:200px" }, h("label", { for: "pathq", text: "Search occupations (title, group or code)" }),
        h("input", { id: "pathq", type: "search", value: pathQuery, oninput: function (e) { pathQuery = e.target.value; pathLimit = 20; var pos = e.target.selectionStart; A.render(); var n = document.getElementById("pathq"); if (n) { n.focus(); n.setSelectionRange(pos, pos); } } })),
      h("p", { class: "small muted", style: "margin:0", text: "Showing " + shown.length + " of " + pool.length + (q ? " matches" : " occupations") + (pinned.length ? " (includes " + pinned.length + " you answered Yes to or chose)." : ".") })));
    app.appendChild(find);
    var relYes = CM.calc.relatedToYes(rec, data);
    if (relYes.length) {
      var rl = h("details", { class: "card guide-fold" }, h("summary", { text: "Related to paths you said Yes to (" + Math.min(relYes.length, 20) + ")" }),
        h("p", { class: "small muted", text: "From the O*NET 31.0 Related Occupations list: Primary links first, then Supplemental. It shows what O*NET links to the paths you marked Yes. It does not rank them for you." }));
      var ul = h("ul", { style: "margin:0;padding-left:18px" });
      relYes.slice(0, 20).forEach(function (r) {
        ul.appendChild(h("li", {}, h("button", { type: "button", class: "linkbtn", text: r.occ.title, onclick: function () { occPanel(r.occ.soc); } }),
          h("span", { class: "small muted", text: " · " + r.tier + " · linked from " + r.from.join(", ") })));
      });
      rl.appendChild(ul); app.appendChild(rl);
    }
    function matchTags(o) {
      var m = match[o.soc];
      if (!m || !m.hasSkills) return h("span", { class: "muted", text: "No skills yet" });
      var c = m.counts, out = [h("div", { text: c.shown + " of " + m.total + " skills match" })];
      if (c.partly > 0) out.push(h("div", { class: "muted", text: "+" + c.partly + " unverified" }));
      if (c.gap > 0) out.push(h("div", { text: c.gap + " Gap" }));
      return out;
    }
    function callCell(o) {
      var p = pathOf(o.soc), yes = p.user_response === "yes", no = p.user_response === "no";
      return h("div", { class: "row" },
        btn("Yes", "chip", function () { A.apply(CM.record.setPathResponse(A.rec, o.soc, o.title, yes ? "none" : "yes")); A.render(); }, { "aria-pressed": String(yes), "aria-label": "Yes, " + o.title }),
        btn("No", "chip", function () { A.apply(CM.record.setPathResponse(A.rec, o.soc, o.title, no ? "none" : "no")); A.render(); }, { "aria-pressed": String(no), "aria-label": "No, " + o.title }),
        yes && !p.chosen ? btn("Choose", "ghost sm", function () { A.apply(CM.record.choosePath(A.rec, o.soc)); A.render(); }, { "aria-label": "Choose " + o.title }) : null,
        p.chosen ? tag("Chosen", "shown") : null);
    }
    function growth(o) {
      return o.growthPct === null ? na() : h("span", {}, o.growthPct + "%", " ", o.growing ? tag("Growing", "grow") : null);
    }
    function localPay(o) {
      var l = o.local;
      return l ? h("span", {}, A.money(l.median), h("div", { class: "small muted", text: l.p25 !== null && l.p75 !== null ? "middle half: " + A.money(l.p25) + " to " + A.money(l.p75) : "" })) : na();
    }
    function flGrowth(o) {
      var f = o.florida;
      return f && f.pct !== null ? h("span", {}, f.pct + "%", f.openings !== null ? h("div", { class: "small muted", text: f.openings.toLocaleString("en-US") + " openings a year" }) : null) : na();
    }
    function aiLabel(o, withGloss) {
      var l = CM.labels.aiLabel(data, o.soc);
      if (!l.available) return na();
      var g = CM.AI_GLOSS[l.label] || "";
      var b = h("button", { type: "button", class: "linkbtn", style: "white-space:nowrap", title: g + " Click for the tasks behind it.", text: l.label + (l.kept ? "*" : ""), onclick: function () { occPanel(o.soc); } });
      return withGloss && g ? h("span", {}, b, h("div", { class: "small muted", text: g })) : b;
    }
    function linkLine(o) {
      var l = rel && rel.score[o.soc] && rel.score[o.soc].link;
      if (!l) return null;
      return h("div", { class: "small muted", style: "text-transform:none;font-weight:400;letter-spacing:0", text: (l.kind === "own" ? "Matches your past job: " : "O*NET links this to your past job: ") + l.from.join(", ") + (l.kind === "Supplemental" ? " (looser link)" : "") });
    }
    var t = h("table", { class: "tbl-wide" }, h("caption", { class: "sr", text: "Occupations, BLS 2025 national figures, US growth 2025 to 2035, Florida growth 2024 to 2034" }),
      h("thead", {}, h("tr", {}, ["Occupation", "National median pay (BLS 2025)", "South Florida median pay (OEWS May 2025)", "US growth 2025-35", "Florida growth 2024-34 (openings a year)", "AI exposure (BLS)", "AI use label", "Skills match (top 3 BLS skills)", "Good fit?"].map(function (x) { return h("th", { scope: "col", text: x }); }))));
    var tb = h("tbody");
    shown.forEach(function (o) {
      tb.appendChild(h("tr", { class: pathOf(o.soc).chosen ? "chosen" : "" },
        h("th", { scope: "row" }, h("button", { type: "button", class: "linkbtn", text: o.title, onclick: function () { occPanel(o.soc); } }), h("div", { class: "small muted", text: o.group + " · " + o.soc }), linkLine(o)),
        h("td", { text: A.money(o.medianPay) }), h("td", {}, localPay(o)), h("td", {}, growth(o)), h("td", {}, flGrowth(o)), h("td", { text: CM.labels.exposure(data, o.soc) }), h("td", {}, aiLabel(o)), h("td", {}, matchTags(o)), h("td", {}, callCell(o))));
    });
    t.appendChild(tb);
    app.appendChild(h("div", { class: "card scroll tbl-wide" }, t));
    var list = h("div", { class: "cards-list" });
    shown.forEach(function (o) {
      list.appendChild(h("div", { class: "card" }, h("h3", {}, h("button", { type: "button", class: "linkbtn", text: o.title, onclick: function () { occPanel(o.soc); } })), linkLine(o),
        h("dl", { class: "kv" }, h("dt", { text: "National median pay" }), h("dd", { text: A.money(o.medianPay) }),
          h("dt", { text: "South Florida median pay (OEWS)" }), h("dd", {}, localPay(o)),
          h("dt", { text: "US growth 2025-35" }), h("dd", {}, growth(o)),
          h("dt", { text: "Florida growth 2024-34" }), h("dd", {}, flGrowth(o)),
          h("dt", { text: "AI exposure (BLS)" }), h("dd", { text: CM.labels.exposure(data, o.soc) }),
          h("dt", { text: "AI use label" }), h("dd", {}, aiLabel(o, true)),
          h("dt", { text: "Match" }), h("dd", {}, matchTags(o))),
        h("div", { style: "margin-top:10px" }, callCell(o))));
    });
    app.appendChild(list);
    if (hidden > 0) app.appendChild(h("div", { class: "row", style: "margin:12px 0" },
      btn("Show 20 more (" + hidden + " not shown)", "ghost", function () { pathLimit += 20; A.render(); }, {}),
      btn("Show all", "ghost", function () { pathLimit = 100000; A.render(); }, {})));
    app.appendChild(newPathCard());
    app.appendChild(A.nextCard("Next: look at Pay", "Pay helps you value your current job, set a minimum and a target for a next one, and find words for the conversation. Home keeps your chosen path.", "Open Pay", "pay", ["Back to Home", "home"]));
    app.appendChild(note(CM.NOTES.BLS_EXPOSURE));
    app.appendChild(note(CM.NOTES.STATE_OUTLOOK));
    app.appendChild(h("p", { class: "small muted", text: "Growing = US 2025-35 growth above the " + data.baseline + "% all-occupations rate (BLS). Match counts use each occupation's top 3 BLS skills against your confirmed record. They describe recorded evidence and do not predict hiring. Click an occupation or its AI label for details." }));
  };

  /* None of these fit yet: a note for the person's own direction, plus an optional AI idea button.
     The AI button sends only confirmed skill names, one short quote each and the note; the result is shown, never saved. */
  /* Body shared by the Paths card and the Home tile; ids are unique because only one screen shows at a time. */
  function newPathBody(opts) {
    opts = opts || {};
    var rec = A.rec, g = rec.goals || {};
    var ta = h("textarea", { id: "newpath", maxlength: "2000" }); ta.value = g.new_path_note || "";
    var out = h("div", { class: "note", hidden: true, "aria-live": "polite" });
    var confirmed = CM.calc.skillsOnMap(rec).filter(function (s) { return s.confirmed === true; });
    var body = h("div", {},
      h("p", { class: "muted", text: opts.intro || "Write down any job or direction you want to explore, even if it is not in this app's library of " + (A.data && A.data.occupations ? A.data.occupations.length : "") + " jobs. Your note is saved with your record. Pay and job-outlook numbers only show for jobs in the library, so a job outside it shows none." }),
      h("label", { for: "newpath", text: "What do you want to explore?" }), ta,
      h("div", { class: "row" }, btn("Save note", "", function () {
        if (A.apply(CM.record.setNewPathNote(A.rec, ta.value))) A.toast("Saved.");
      })));
    {
      var row = h("div", { class: "row", style: "margin-top:8px" });
      var b = btn("Suggest where my skills could transfer", "ghost", function () {
        var list = confirmed.slice(0, 12).map(function (s) {
          var e = CM.calc.activeEvidence(s)[0];
          return { name: s.name, quote: e && e.quote ? String(e.quote).slice(0, 160) : "" };
        });
        b.disabled = true; out.hidden = false; out.textContent = "Thinking...";
        var ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, 15000);
        fetch("/.netlify/functions/transfer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ skills: list, note: ta.value.trim().slice(0, 600) }), signal: ctl.signal })
          .then(function (r) { if (!r.ok) { var e = new Error("status"); e.status = r.status; throw e; } return r.json(); })
          .then(function (d) {
            clearTimeout(timer);
            if (!d || d.ok !== true || typeof d.text !== "string" || !d.text.trim()) throw new Error("bad");
            out.textContent = ""; out.appendChild(h("strong", { text: "AI suggestions (not saved; check them yourself)" }));
            out.appendChild(h("div", { style: "white-space:pre-wrap;margin-top:6px", text: d.text.trim() }));
            b.disabled = false;
          })
          .catch(function (err) {
            clearTimeout(timer); b.disabled = false; out.hidden = false;
            var off = err && (err.status === 503 || err.status === 404);
            out.textContent = off ? "AI suggestions are not turned on for this copy of the app (no AI key is set here). Nothing was sent."
              : "Could not get suggestions just now. Please try again in a minute. Nothing was saved or changed.";
          });
      });
      if (!confirmed.length) b.disabled = true;
      row.appendChild(b);
      row.appendChild(h("span", { class: "small muted", text: confirmed.length ? "Sends only your confirmed skill names, one of your own quotes for each, and this note to an AI service. It uses only those skills." : "Confirm at least one skill in My Record first." }));
      body.appendChild(row); body.appendChild(out);
    }
    return body;
  }
  A.newPathBody = newPathBody;
  function newPathCard() { return h("div", { class: "card" }, h("h2", { text: "None of these fit yet? Find a new path" }), newPathBody()); }


  /* ===================== LinkedIn profile guide ===================== */
  /* Static how-to cards plus, where the record has it, the user's own confirmed entries. Nothing is sent anywhere and nothing is read from LinkedIn. */
  S.linkedin = function (app) {
    var rec = A.rec, data = A.data, fr = CM.linkedin.fromRecord(rec, data), sum = CM.linkedin.summary(rec);
    app.appendChild(h("h1", { text: "LinkedIn profile guide" }));
    app.appendChild(h("p", { class: "sub", text: "Cards for parts of a LinkedIn profile you may not know about. Each says what it is, why it matters for your path, and how to do it. You do the editing on LinkedIn. Career Mapper cannot see your profile, so the To do / Done / Skip marks are a self-check: you mark them yourself." }));
    app.appendChild(liCheckCard());
    app.appendChild(h("div", { class: "card" },
      h("div", { class: "progress", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(Math.round(100 * sum.done / sum.total)), "aria-valuetext": sum.done + " of " + sum.total + " done" }, h("div", { style: "width:" + Math.round(100 * sum.done / sum.total) + "%" })),
      h("p", { style: "margin:4px 0 0" }, h("strong", { text: sum.done + " of " + sum.total + " done" }), ", " + sum.todo + " to do, " + sum.skip + " skipped. Your marks save with your record, so they come back when you download and load the file."),
      h("p", { class: "small muted", style: "margin:6px 0 0", text: fr.path ? "Your chosen path: " + fr.path + "." : "You have not chosen a path yet. Cards use the words 'your path' until you do (see Paths)." })));
    app.appendChild(note("This guide does not connect to LinkedIn or read your profile. Nothing leaves your browser unless you press an AI button (the PDF check or Reword). Cards only draw on what you confirmed in your own record, and never add skills or experience you did not give. LinkedIn changes its menus often, so names here may differ a little from what you see."));
    CM.LINKEDIN_LEVELS.forEach(function (lv) {
      app.appendChild(h("h2", { style: "margin-top:20px", text: lv.title + " (" + sum.levels[lv.id].done + " of " + sum.levels[lv.id].total + " done)" }));
      app.appendChild(h("p", { class: "sub", style: "margin-bottom:10px", text: lv.blurb }));
      var grid = h("div", { class: "li-grid" });
      CM.LINKEDIN_CARDS.filter(function (c) { return c.level === lv.id; }).forEach(function (c) { grid.appendChild(liCard(c, fr)); });
      app.appendChild(grid);
    });
    app.appendChild(A.nextCard("Last step: keep a copy", "Home has the buttons to print a PDF report or download your record, so you can open it again later.", "Back to Home", "home"));
  };

  function liSetStatus(c, status) { if (A.apply(CM.record.setLinkedInStatus(A.rec, c.id, status))) A.render(); }

  function liCard(c, fr) {
    var st = CM.linkedin.status(A.rec, c.id);
    var card = h("section", { class: "card li-card li-" + st, "aria-label": c.title });
    card.appendChild(h("div", { class: "row between" }, h("h3", { text: c.title }),
      h("div", { class: "row", role: "group", "aria-label": "Status for " + c.title },
        [["todo", "To do"], ["done", "Done"], ["skip", "Skip"]].map(function (p) {
          return btn(p[1], "chip", function () { liSetStatus(c, p[0]); }, { "aria-pressed": String(st === p[0]), "aria-label": p[1] + ": " + c.title });
        }))));
    card.appendChild(h("p", {}, h("strong", { text: "What it is. " }), c.what));
    card.appendChild(h("p", {}, h("strong", { text: "Why it matters" + (fr.path ? " for " + fr.path : " for your path") + ". " }), c.why));
    card.appendChild(h("details", {}, h("summary", { text: "How to do it" }), h("ol", {}, c.how.map(function (t) { return h("li", { text: t }); }))));
    var rf = liFromRecord(c, fr);
    if (rf) card.appendChild(rf);
    return card;
  }

  function liBox(title, kids) { return h("div", { class: "li-rec" }, h("div", { class: "small muted", text: title }), kids); }
  function liEmpty(text, label, tab) { return h("div", { class: "li-rec" }, h("div", { class: "small muted", text: "From your record" }), h("p", { class: "muted", style: "margin:4px 0", text: text }), label ? btn(label, "ghost sm", function () { A.go(tab); }) : null); }
  function liNotThin(t) { return String(t || "").replace(/^thin:\s*/i, ""); }
  function liCopy(text) {
    return btn("Copy", "quiet sm", function () {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { A.toast("Copied."); }, function () { A.toast("Could not copy. Select the text and copy it yourself."); });
      else A.toast("Could not copy. Select the text and copy it yourself.");
    });
  }

  /* Optional AI redraft of text the user already wrote (a recorded example, or text from their own LinkedIn PDF).
     Sends only that text. Saves only what the user clicks Save on. */
  function liShort(t, n) { if (t.length <= n) return t; var c = t.slice(0, n), i = c.lastIndexOf(" "); return (i > 30 ? c.slice(0, i) : c) + "..."; }
  function liExamples() {
    var out = [];
    ((A.rec && A.rec.jobs) || []).filter(function (j) { return j.confirmed === true; }).forEach(function (j) {
      (j.accomplishments || []).forEach(function (a) {
        var parts = [];
        if (liNotThin(a.problem).trim()) parts.push("Situation: " + liNotThin(a.problem).trim());
        if (liNotThin(a.my_part).trim()) parts.push("What I did: " + liNotThin(a.my_part).trim());
        if (liNotThin(a.result).trim()) parts.push("Result: " + liNotThin(a.result).trim());
        if (liNotThin(a.my_part).trim() || liNotThin(a.result).trim()) out.push({ jobId: j.id, exId: a.id, role: liNotThin(j.title), kind: "example", text: parts.join("\n"), label: liNotThin(j.title) + ": " + liShort((liNotThin(a.my_part) || liNotThin(a.result)).trim(), 70) });
      });
    });
    return out;
  }
  /* o: {jobId, exId, label, text, role, kind}. One row: saved draft (if any) plus a panel to draft a new one. */
  function liRewordRow(o) {
    var mine = (A.rec.linkedin_drafts || []).filter(function (d) { return d.job_id === o.jobId && d.example_id === o.exId; })[0];
    var row = h("div", { class: "li-rw" }), panel = h("div", { hidden: "" });
    var wish = h("input", { type: "text", "aria-label": "Optional: what you want from the redraft", placeholder: "Optional: shorter, more direct, bullet points...", maxlength: "300" });
    row.appendChild(h("div", { class: "row between" }, h("span", { class: "small", text: o.label }),
      btn(mine ? "Reword again" : "Reword this", "ghost sm", function () { panel.hidden = !panel.hidden; if (!panel.hidden) wish.focus(); })));
    if (mine) row.appendChild(h("div", { class: "li-saved" }, h("div", { class: "small muted", text: "Your saved draft (" + (mine.date || "no date") + ")" }), h("p", { style: "margin:2px 0;white-space:pre-wrap", text: mine.text }),
      h("div", { class: "row" }, liCopy(mine.text), btn("Delete draft", "quiet sm", function () { if (A.apply(CM.record.deleteLinkedInDraft(A.rec, mine.id))) A.render(); }))));
    panel.appendChild(h("div", { class: "small muted", text: "Your words" }));
    panel.appendChild(h("p", { class: "quote", style: "white-space:pre-wrap;margin:2px 0 8px", text: o.text }));
    var status = h("div", { class: "small muted", role: "status" }), out = h("div", { hidden: "" });
    var draft = h("textarea", { "aria-label": "Reworded draft, you can edit it", style: "min-height:90px" }), noteEl = h("p", { class: "small muted" });
    var gen = btn("Draft it", "", function () {
      gen.disabled = true; status.textContent = "Drafting...";
      var ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, 15000);
      fetch("/.netlify/functions/reword", { method: "POST", headers: { "Content-Type": "application/json" }, signal: ctl.signal,
        body: JSON.stringify({ role: o.role || "", kind: o.kind, example: o.text, wish: wish.value, draft: out.hidden ? "" : draft.value }) })
        .then(function (r) { if (r.status === 503) throw new Error("nokey"); if (r.status === 429) throw new Error("slow"); if (!r.ok) throw new Error("status"); return r.json(); })
        .then(function (d) {
          clearTimeout(timer); gen.disabled = false;
          if (!d || d.ok !== true) throw new Error("bad");
          if (d.blocked) { status.textContent = "That draft added a number you did not give, so it was thrown away. Try again, or write it yourself."; return; }
          if (typeof d.draft !== "string" || !d.draft.trim()) throw new Error("bad");
          draft.value = d.draft; noteEl.textContent = d.note ? "What changed: " + d.note : ""; out.hidden = false; status.textContent = "Edit it until it sounds like you. Check every fact against what you did.";
        })
        .catch(function (e) {
          clearTimeout(timer); gen.disabled = false;
          status.textContent = e.message === "nokey" ? "The AI helper is not switched on right now. You can still reword it yourself using your words above."
            : e.message === "slow" ? "Too many requests in a minute. Wait a moment and try again." : "Could not reach the AI helper. Try again, or reword it yourself.";
        });
    });
    panel.appendChild(h("div", { class: "row" }, wish, gen)); panel.appendChild(status);
    out.appendChild(draft); out.appendChild(noteEl);
    out.appendChild(h("div", { class: "row" },
      btn("Save this draft", "", function () {
        if (A.apply(CM.record.saveLinkedInDraft(A.rec, { job_id: o.jobId, example_id: o.exId, label: o.label, original: o.text, text: draft.value }))) { A.toast("Draft saved to your record."); A.render(); }
      }),
      btn("Copy", "quiet sm", function () {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(draft.value).then(function () { A.toast("Copied."); }, function () { A.toast("Could not copy. Select the text and copy it yourself."); });
        else A.toast("Could not copy. Select the text and copy it yourself.");
      })));
    panel.appendChild(out); row.appendChild(panel);
    return row;
  }
  function liRewordBox() {
    var items = liExamples();
    var box = h("details", { class: "li-reword" }, h("summary", { text: "Reword an example for LinkedIn (AI, optional)" }));
    if (!items.length) { box.appendChild(h("p", { class: "small muted", text: "No example with what you did or a result yet. Add one in My Record first." })); return box; }
    box.appendChild(h("p", { class: "small muted", text: "Pick one of your own examples and the AI will redraft it in LinkedIn style. It may only use facts you already gave: it cannot add skills, tools or numbers, and a draft with a new number is thrown away. Only that one example is sent to an AI service. Nothing is saved unless you press Save, and your original stays as it is." }));
    items.forEach(function (it) { box.appendChild(liRewordRow(it)); });
    return box;
  }

  /* ---- Check my LinkedIn profile: upload the PDF LinkedIn makes ("Save to PDF"). The text is read in this browser,
     emails, phone numbers and web links are removed, and only that text goes to the AI service, which copies out the
     headline, About, jobs and skills. The checks below are plain matching against your own record. Not saved. ---- */
  var liReview = null; /* { recId, fileName, profile } */
  A.readPdfText = function (file) { return liReadPdf(file); };
  function liReadPdf(file) {
    return import("/vendor/pdfjs/pdf.min.mjs").then(function (pdfjs) {
      pdfjs.GlobalWorkerOptions.workerSrc = "/vendor/pdfjs/pdf.worker.min.mjs";
      return file.arrayBuffer().then(function (buf) {
        return pdfjs.getDocument({ data: buf, isEvalSupported: false, useSystemFonts: false }).promise;
      });
    }).then(function (pdf) {
      var pages = [], n = Math.min(pdf.numPages, 8), chain = Promise.resolve();
      for (var i = 1; i <= n; i++) (function (k) {
        chain = chain.then(function () { return pdf.getPage(k); }).then(function (pg) { return pg.getTextContent(); }).then(function (tc) {
          var line = "", lastY = null, out = [];
          tc.items.forEach(function (it) {
            if (typeof it.str !== "string") return;
            var y = it.transform ? Math.round(it.transform[5]) : null;
            if (lastY !== null && y !== null && Math.abs(y - lastY) > 2 && line) { out.push(line); line = ""; }
            line += (line && !/\s$/.test(line) && it.str && !/^\s/.test(it.str) ? " " : "") + it.str;
            if (it.hasEOL && line) { out.push(line); line = ""; }
            lastY = y;
          });
          if (line) out.push(line);
          pages.push(out.join("\n"));
        });
      })(i);
      return chain.then(function () { return pages.join("\n"); });
    });
  }
  function liStrip(t) {
    return String(t).replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, "").replace(/(?:https?:\/\/|www\.)\S+/gi, "").replace(/\(?\+?\d[\d\s().-]{6,}\d/g, function (m) { return /^\s*(?:19|20)\d\d\s*[-–]\s*(?:19|20)\d\d\s*$/.test(m) ? m : ""; });
  }
  function liCheckCard() {
    if (liReview && liReview.recId !== A.rec.profile.id) liReview = null;
    var card = h("div", { class: "card" }, h("h2", { text: "Check my LinkedIn profile" }));
    var status = h("div", { class: "small muted", role: "status" });
    card.appendChild(h("p", { class: "sub", text: "Upload the PDF LinkedIn makes for you (on your profile: More, then Save to PDF). It reads your headline, About, jobs and skills and lines them up with your record. It only copies what is there. It does not score you and it never adds anything." }));
    card.appendChild(h("p", { class: "small muted", text: "Privacy: the PDF is read in your browser. Emails, phone numbers and web links are removed, then the remaining text is sent to an AI service to copy the sections out. Your PDF is not stored, and this check is not saved in your record (saved rewrites are)." }));
    var inp = h("input", { type: "file", accept: "application/pdf,.pdf", hidden: "", "aria-label": "Choose your LinkedIn PDF",
      onchange: function () { var f = inp.files[0]; inp.value = ""; if (f) run(f); } });
    var pick = btn(liReview ? "Check a different PDF" : "Choose my LinkedIn PDF", "", function () { inp.click(); });
    card.appendChild(h("div", { class: "row" }, pick, inp, status));
    function run(f) {
      if (f.size > 4 * 1024 * 1024) { status.textContent = "That file is over 4 MB. A LinkedIn profile PDF is usually well under 1 MB."; return; }
      pick.disabled = true; status.textContent = "Reading the PDF in your browser...";
      liReadPdf(f).then(function (text) {
        text = liStrip(text).replace(/[ \t]+/g, " ").trim();
        if (text.length < 80) throw new Error("empty");
        status.textContent = "Copying out your headline, About, jobs and skills...";
        var ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, 30000);
        return fetch("/.netlify/functions/linkedin-extract", { method: "POST", headers: { "Content-Type": "application/json" }, signal: ctl.signal, body: JSON.stringify({ text: text.slice(0, 24000) }) })
          .then(function (r) { clearTimeout(timer); if (r.status === 503) throw new Error("nokey"); if (r.status === 429) throw new Error("slow"); if (!r.ok) throw new Error("status"); return r.json(); });
      }).then(function (d) {
        if (!d || d.ok !== true || !d.profile) throw new Error("bad");
        liReview = { recId: A.rec.profile.id, fileName: f.name, profile: d.profile }; A.render();
      }).catch(function (e) {
        pick.disabled = false;
        status.textContent = e.message === "nokey" ? "The AI helper is not switched on right now, so the PDF cannot be read here. The guide cards below still work."
          : e.message === "slow" ? "Too many requests in a minute. Wait a moment and try again."
          : e.message === "empty" ? "I could not find text in that PDF. Is it the one LinkedIn made with Save to PDF? A screenshot or scan will not work."
          : "Could not read that file. Try again, or use the guide cards below.";
      });
    }
    if (liReview) card.appendChild(liReviewBody(liReview.profile));
    return card;
  }
  function liReviewBody(profile) {
    var r = CM.linkedin.review(profile, A.rec), body = h("div", { class: "li-review" });
    var sec = function (t) { body.appendChild(h("h3", { style: "margin:16px 0 4px", text: t })); };
    var line = function (kids) { return h("p", { style: "margin:4px 0" }, kids); };
    body.appendChild(note("What follows is what your PDF shows, lined up with your own record. A mismatch is not an error: your record or LinkedIn may be the one to update. Nothing here is a score."));
    sec("Headline");
    if (!r.headline.text) body.appendChild(line([A.na(), " No headline found in the PDF."]));
    else {
      body.appendChild(h("p", { class: "quote", style: "margin:4px 0", text: r.headline.text }));
      body.appendChild(h("p", { class: "small muted", style: "margin:2px 0", text: r.headline.chars + " characters (LinkedIn allows 220)." + (r.headline.hasLatestTitle === null ? "" : r.headline.hasLatestTitle ? " It includes your latest confirmed job title (" + r.headline.latestTitle + ")." : " It does not include your latest confirmed job title (" + r.headline.latestTitle + ").") }));
      body.appendChild(liRewordRow({ jobId: "li", exId: "headline", label: "Reword my headline", text: r.headline.text, role: "", kind: "headline" }));
    }
    sec("About");
    if (!r.about.present) body.appendChild(line([A.na(), " No About section found in the PDF. The About card below says how to add one."]));
    else {
      body.appendChild(h("p", { class: "quote", style: "margin:4px 0;white-space:pre-wrap", text: r.about.text }));
      body.appendChild(h("p", { class: "small muted", style: "margin:2px 0", text: r.about.words + " words." }));
      body.appendChild(liRewordRow({ jobId: "li", exId: "about", label: "Reword my About", text: r.about.text, role: "", kind: "about" }));
    }
    sec("Experience: your confirmed jobs on LinkedIn");
    if (!r.jobs.length) body.appendChild(line(["No confirmed jobs in your record yet."]));
    r.jobs.forEach(function (j) {
      var box = h("div", { class: "li-job" });
      box.appendChild(h("div", {}, h("strong", { text: j.title }), " · " + (j.employer || CM.NA), " ", tag(j.found ? "On LinkedIn" : "Not found on LinkedIn", j.found ? "shown" : "gap")));
      if (j.found) {
        var li = j.li, bits = [];
        bits.push("LinkedIn says: " + (li.title || CM.NA) + " at " + (li.company || CM.NA) + ", " + (li.dates || "no dates"));
        if (j.dates === "differs") bits.push("The dates differ from your record (" + (j.start || CM.NA) + " to " + (j.end || CM.NA) + "). Check which is right.");
        if (li.titleDiffers) bits.push("The job title differs from your record.");
        box.appendChild(h("div", { class: "small muted", text: bits.join(" ") }));
        if (!li.words) box.appendChild(h("div", { class: "small", text: "No description on LinkedIn for this job. Your record has " + (A.rec.jobs.filter(function (x) { return x.id === j.id; })[0].accomplishments || []).length + " example(s) you could use: see the reword box below." }));
        else {
          box.appendChild(h("div", { class: "small muted", text: "Description: " + li.words + " words. " + (li.hasNumber ? "It includes at least one number." : "It has no numbers or results.") }));
          box.appendChild(liRewordRow({ jobId: "li", exId: "job_" + j.id, label: "Reword the LinkedIn description for " + j.title, text: li.description, role: j.title, kind: "description" }));
        }
      } else box.appendChild(h("div", { class: "small muted", text: "I did not find this employer or title in the PDF. If it is on LinkedIn under another name, that is fine." }));
      body.appendChild(box);
    });
    if (r.extra.length) {
      sec("On LinkedIn but not in your record");
      body.appendChild(h("p", { class: "small muted", text: "These are in your PDF but not among your confirmed jobs. Add them in the interview if you want them on your record." }));
      r.extra.forEach(function (p) { body.appendChild(h("div", { class: "li-job" }, h("strong", { text: p.title || CM.NA }), " · " + (p.company || CM.NA) + " · " + (p.dates || "no dates"))); });
    }
    sec("Skills");
    body.appendChild(line([r.skills.count + " skill(s) listed in the PDF" + (r.skills.list.length ? ": " + r.skills.list.join(", ") : "") + ". (Your PDF may show only your top skills.)"]));
    body.appendChild(line(["Confirmed in your record and also on LinkedIn: ", r.skills.matched.length ? r.skills.matched.join(", ") : A.na()]));
    body.appendChild(h("p", { class: "small muted", style: "margin:4px 0", text: "Confirmed in your record, not found by that exact name on LinkedIn: " + (r.skills.recordOnly.length ? r.skills.recordOnly.join(", ") : "none") + ". Record skill names come from the BLS list, so LinkedIn may use different words. Add one only if it is true for you." }));
    sec("What a PDF cannot show");
    body.appendChild(h("p", { class: "small muted", text: "Your photo, banner, custom URL, recommendations, connections and who sees your profile are not in the PDF. The guide cards below cover them." }));
    return body;
  }

  function liFromRecord(c, fr) {
    switch (c.use) {
      case "headline":
        if (!fr.latest && !fr.topSkills.length) return liEmpty("Nothing to draw on yet. Confirm a job and a skill in My Record.", "Open My Record", "record");
        return liBox("From your record: building blocks, not a finished headline", h("div", {},
          h("p", { style: "margin:4px 0" }, "Latest confirmed job title: ", fr.latest ? h("strong", { text: liNotThin(fr.latest.title) }) : A.na()),
          h("p", { style: "margin:4px 0" }, "Top confirmed skills: ", fr.topSkills.length ? fr.topSkills.join(", ") : A.na()),
          fr.path ? h("p", { style: "margin:4px 0" }, "Chosen path: ", fr.path) : null,
          fr.headlineDraft ? h("div", { class: "row", style: "margin-top:6px" }, h("span", { class: "li-draft", text: fr.headlineDraft }), liCopy(fr.headlineDraft)) : null,
          h("p", { class: "small muted", style: "margin:6px 0 0", text: "A starting point only. Skill names come from the BLS list, so reword them the way you would say them." })));
      case "about":
        if (!fr.origin && !fr.patterns) return liEmpty("No origin story or work patterns in your record yet. They come from the goals questions in the interview.", "Open My Record", "record");
        return liBox("From your record: your own words", h("div", {},
          fr.origin ? h("p", { class: "quote", style: "margin:4px 0" }, tag("how you started"), " ", fr.origin) : null,
          fr.patterns ? h("p", { class: "quote", style: "margin:4px 0" }, tag("what you notice"), " ", fr.patterns) : null));
      case "experience":
        if (!fr.jobs.length) return liEmpty("No confirmed jobs yet.", "Open the interview", "interview");
        return liBox("From your record: confirmed jobs and the results you gave", h("div", {}, h("ul", { class: "plain" }, fr.jobs.map(function (j) {
          return h("li", {}, h("strong", { text: liNotThin(j.title) }), " · " + (j.employer || CM.NA) + " · " + ((j.start || j.end) ? (j.start || CM.NA) + " to " + (j.end || CM.NA) : "dates not provided"),
            j.results.length ? h("div", { class: "small muted", text: "Your result: " + j.results[0] }) : null);
        })), liRewordBox()));
      case "featured":
        if (!fr.example) return liEmpty("No example with a result behind a confirmed skill yet. Add one in My Record and confirm the skill.", "Open My Record", "record");
        return liBox("From your record: your strongest example with a result", h("div", {},
          h("p", { style: "margin:4px 0" }, h("strong", { text: liNotThin(fr.example.job_title) }), " · " + (fr.example.employer || CM.NA)),
          fr.example.problem ? h("p", { class: "quote", style: "margin:2px 0" }, tag("the situation"), " ", fr.example.problem) : null,
          h("p", { class: "quote", style: "margin:2px 0" }, tag("what you did"), " ", fr.example.my_part),
          h("p", { class: "quote", style: "margin:2px 0" }, tag("the result"), " ", fr.example.result),
          h("p", { class: "small muted", style: "margin:6px 0 0", text: "Backs your confirmed skills: " + fr.example.skills.join(", ") + ". Check it has nothing confidential before sharing." })));
      case "skills":
        if (!fr.allSkills.length) return liEmpty("No confirmed skills yet. Confirm skills in My Record.", "Open My Record", "record");
        return liBox("From your record: skills you confirmed", h("div", {}, fr.allSkills.map(function (n) { return tag(n, "shown"); })));
      case "opento":
        return fr.path ? liBox("From your record", h("p", { style: "margin:4px 0" }, "Chosen path: ", h("strong", { text: fr.path }), ". LinkedIn may not use this exact title, so search for the closest titles it offers."))
          : liEmpty("No chosen path yet.", "Compare paths", "paths");
      case "network":
        return fr.path ? liBox("From your record", h("p", { style: "margin:4px 0" }, "Search for: ", h("strong", { text: fr.path }), fr.topSkills.length ? " and, where useful, " + fr.topSkills.join(", ") : ""))
          : liEmpty("No chosen path yet.", "Compare paths", "paths");
      case "change":
        if (!fr.path) return liEmpty("No chosen path yet, so there is nothing to link to.", "Compare paths", "paths");
        return liBox("From your record", h("div", {},
          h("p", { style: "margin:4px 0" }, "Latest confirmed job: ", fr.latest ? h("strong", { text: liNotThin(fr.latest.title) }) : A.na(), ". Chosen path: ", h("strong", { text: fr.path }), "."),
          h("p", { style: "margin:4px 0" }, "Skills you could point to: ", fr.topSkills.length ? fr.topSkills.join(", ") : A.na())));
      default: return null;
    }
  }

  /* Occupation panel (drawer) */
  function occPanel(soc) {
    var data = A.data, o = data.bySoc[soc];
    if (!o) return;
    var m = CM.calc.matchTop3(A.rec, o.top3), lab = CM.labels.aiLabel(data, soc), tasks = CM.labels.taskList(data, soc), aei = CM.labels.aeiContext(data, soc);
    var b = h("div", {});
    b.appendChild(h("p", { class: "muted", text: o.soc + " · " + o.group + " · Typical entry education: " + (o.education || CM.NA) }));
    b.appendChild(h("dl", { class: "kv" },
      h("dt", { text: "National median pay (2025)" }), h("dd", { text: A.money(o.medianPay) }),
      h("dt", { text: "At South Florida prices (median divided by " + (data.rpp / 100) + ")" }), h("dd", { text: A.money(o.adjustedPay) }),
      h("dt", { text: "South Florida median pay (BLS OEWS May 2025, metro)" }), h("dd", { text: o.local ? A.money(o.local.median) + (o.local.p10 !== null && o.local.p90 !== null ? " (10th to 90th percentile: " + A.money(o.local.p10) + " to " + A.money(o.local.p90) + ")" : "") : CM.NA }),
      h("dt", { text: "US growth 2025-35" }), h("dd", {}, o.growthPct === null ? na() : h("span", {}, o.growthPct + "% ", o.growing ? tag("Growing", "grow") : "(not above " + data.baseline + "%)")),
      h("dt", { text: "Employment 2025" }), h("dd", {}, o.employment2025 === null ? na() : (o.employment2025 * 1000).toLocaleString("en-US") + " jobs"),
      h("dt", { text: "Openings per year" }), h("dd", {}, o.openings === null ? na() : (o.openings * 1000).toLocaleString("en-US"))));
    b.appendChild(h("h3", { style: "margin-top:14px", text: "Top 3 BLS skills vs. your record" }));
    m.items.forEach(function (i) { b.appendChild(h("div", {}, i.skill + " ", tag(i.label, i.label === "Shown" ? "shown" : i.label === "Partly shown" ? "partly" : i.label === "Gap" ? "gap" : "na"))); });
    b.appendChild(h("p", {}, "BLS AI exposure: ", CM.labels.exposure(data, o.soc)));
    b.appendChild(note(CM.NOTES.BLS_EXPOSURE));
    b.appendChild(h("h3", { text: "How AI is used in this work" }));
    b.appendChild(h("p", {}, lab.available ? tag(lab.label) : na(), " ", lab.reason || ""));
    if (lab.kept) b.appendChild(h("p", { class: "small" }, "* ", lab.keptNote, " See Project details."));
    ["Mostly automation", "Mostly augmentation", "Seen but unclassified", "Not seen"].forEach(function (k) {
      var l = tasks[k] || [];
      b.appendChild(h("details", {}, h("summary", { text: k + " (" + l.length + ")" }), h("ul", {}, l.map(function (t) { return h("li", { text: t }); }))));
    });
    b.appendChild(note(CM.NOTES.AI_LABEL + (lab.release ? " Release " + lab.release + "." : "")));
    b.appendChild(h("h3", { text: "Newer data, shown for context (global)" }));
    if (!aei) b.appendChild(h("p", {}, na()));
    else {
      var v = function (x, suf) { return x === null || x === undefined ? na() : String(x) + (suf || ""); };
      b.appendChild(h("dl", { class: "kv" },
        h("dt", { text: "Share of conversations" }), h("dd", {}, v(aei.sharePct, "%")),
        h("dt", { text: "Used for work" }), h("dd", {}, v(aei.workUsePct, "%")),
        h("dt", { text: "Time alone (estimated)" }), h("dd", {}, v(aei.humanOnlyHours, " hours")),
        h("dt", { text: "Time with AI (estimated)" }), h("dd", {}, v(aei.withAiMinutes, " minutes")),
        h("dt", { text: "AI autonomy (1 to 5, estimated)" }), h("dd", {}, v(aei.autonomy)),
        h("dt", { text: "Automation / augmentation split" }), h("dd", {}, v(aei.automationPct, "%"), " / ", v(aei.augmentationPct, "%"))));
    }
    b.appendChild(note(CM.NOTES.AEI_2026));
    A.drawer(o.title, b);
  }
  S.occPanel = occPanel;
})();
