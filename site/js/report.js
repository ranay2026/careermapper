/* Career Mapper full report: a print-styled view of the saved record. "Print or save as PDF" uses the browser's own print dialog; no libraries.
   All content comes from CM.report.build (record and data files only). */
(function () {
  "use strict";
  var A = window.App, h = A.h, S = A.screens;
  var NP = "Not provided";

  function dl(rows) {
    var d = h("dl", { class: "rp-kv" });
    rows.forEach(function (r) { d.appendChild(h("dt", { text: r[0] })); d.appendChild(h("dd", { text: r[1] || NP, class: r[1] ? "" : "rp-np" })); });
    return d;
  }
  function sec(title, kids) { return h("section", { class: "rp-sec" }, h("h2", { text: title }), kids); }
  function np(text) { return h("p", { class: "rp-np", text: text || NP }); }

  function jobBlock(j) {
    var b = h("div", { class: "rp-job" },
      h("h3", {}, j.title, j.thinTitle ? h("span", { class: "rp-flag", text: " (short answer)" }) : null),
      h("p", { class: "rp-meta", text: j.employer + " · " + j.dates + " · " + j.mode + " interview · " + (j.confirmed ? "Confirmed by you" : "Not yet confirmed") }));
    if (j.fields.length) {
      var d = h("dl", { class: "rp-kv" });
      j.fields.forEach(function (f) { d.appendChild(h("dt", { text: f.label })); d.appendChild(h("dd", {}, f.value, f.thin ? h("span", { class: "rp-flag", text: " (short answer)" }) : null)); });
      b.appendChild(d);
    }
    j.examples.forEach(function (e, i) {
      b.appendChild(h("div", { class: "rp-ex" }, h("strong", { text: "Example " + (i + 1) }),
        dl([["The problem", e.problem], ["What you did", e.my_part], ["Tools", (e.tools || []).join(", ")], ["How it turned out", e.result]])));
    });
    if (j.pay.length) b.appendChild(dl(j.pay));
    if (!j.fields.length && !j.examples.length) b.appendChild(np("Listed, not expanded yet."));
    if (j.skipped.length) b.appendChild(h("p", { class: "rp-meta", text: "Skipped (" + NP.toLowerCase() + "): " + j.skipped.join("; ") }));
    return b;
  }

  function skillsTable(list) {
    var t = h("table", { class: "rp-tbl" }, h("thead", {}, h("tr", {}, ["Skill", "Evidence level", "Confirmed", "Details"].map(function (x) { return h("th", { scope: "col", text: x }); }))));
    var tb = h("tbody");
    list.forEach(function (s) {
      tb.appendChild(h("tr", {}, h("th", { scope: "row", text: s.name }), h("td", { text: s.levelText }), h("td", { text: s.confirmed ? "Yes" : "Not yet" }),
        h("td", { text: "Where: " + s.context + " · Independence: " + s.independence + " · Last used: " + s.lastUsed + " · Energy: " + s.energy })));
      var ul = h("ul", { class: "rp-ev" });
      s.evidence.forEach(function (e) { ul.appendChild(h("li", {}, h("span", { class: "rp-kind", text: e.kind + ": " }), "“" + e.quote + "”", e.job ? h("span", { class: "rp-meta", text: " (" + e.job + ")" }) : null)); });
      tb.appendChild(h("tr", { class: "rp-evrow" }, h("td", { colspan: "4" }, ul)));
    });
    t.appendChild(tb);
    return t;
  }

  function pathBlock(p) {
    var b = h("div", { class: "rp-job" }, h("h3", {}, p.title, p.chosen ? h("span", { class: "rp-chosen", text: "  Chosen" }) : null),
      h("p", { class: "rp-meta", text: p.response + " · " + p.soc }));
    var rows = [["Why it came up", p.why], ["Trade-offs", p.tradeOffs],
      ["Order by your skills", p.relevance ? "Number " + p.relevance.n + " of " + p.relevance.of + " (an order from your confirmed skills, not a recommendation)" : "Not available until skills are on your record"],
      ["Skills match (top 3 BLS skills)", p.match ? p.match.shown + " of " + p.match.total + " match" + (p.match.partly ? ", +" + p.match.partly + " unverified" : "") + (p.match.gap ? ", " + p.match.gap + " Gap" : "") : "No skills yet"],
      ["AI use label", p.ai ? p.ai.label + (p.ai.reason ? ". " + p.ai.reason.replace(/\.$/, "") : "") + (p.ai.release ? ". Source: " + p.ai.release : "") : CM.NA],
      ["AI exposure (BLS)", p.exposure], ["National median pay (BLS 2025)", p.nationalMedian], ["South Florida median pay (OEWS May 2025)", p.localMedian],
      ["US growth 2025-35", p.usGrowth], ["Florida growth", p.flGrowth]];
    b.appendChild(dl(rows));
    return b;
  }

  function payBlock(p) {
    var box = h("div", {});
    box.appendChild(h("h3", { text: "Current job, yearly, before tax" }));
    box.appendChild(dl(p.current.map(function (c) { return [c.label, c.value]; }).concat(p.leave !== null ? [["Paid leave (days, not added to the total)", String(p.leave)]] : [])));
    if (p.total) box.appendChild(h("p", {}, h("strong", { text: "Total compensation " + p.total.total }), " (benefits " + p.total.benefits + (p.total.share ? ", " + p.total.share + " of the total" : "") + ")" + (p.total.complete ? "" : ". Some lines were left blank, so this total is incomplete.")));
    if (p.history.length) {
      var t = h("table", { class: "rp-tbl" }, h("thead", {}, h("tr", {}, ["Year", "Base pay", "Supplemental pay", "Base change"].map(function (x) { return h("th", { scope: "col", text: x }); }))));
      var tb = h("tbody");
      p.history.forEach(function (r) { tb.appendChild(h("tr", {}, h("th", { scope: "row", text: String(r.year) }), h("td", { text: r.base || NP }), h("td", { text: r.supplemental || NP }), h("td", { text: r.change === null ? NP : r.change + "%" }))); });
      t.appendChild(tb); box.appendChild(h("h3", { text: "Your pay history" })); box.appendChild(t);
    }
    if (p.offer) {
      box.appendChild(h("h3", { text: "Next job or offer, as you entered it" }));
      box.appendChild(dl(p.offer.map(function (c) { return [c.label, c.value]; }).concat(p.offerLeave !== null ? [["Paid leave (days)", String(p.offerLeave)]] : [])));
      if (p.assumeSame) box.appendChild(h("p", { class: "rp-meta", text: "Assumption you turned on: blank offer lines are treated as the same as your current job." }));
    }
    if (p.leavingCosts) box.appendChild(h("p", { text: "One-time costs of leaving, as you entered them: " + p.leavingCosts }));
    box.appendChild(h("h3", { text: "Worked out from your entries" }));
    var fl = p.floor.base ? p.floor.base + " a year base (break-even with your current package)" : "Not available yet. Still needed: " + (p.floor.missing || []).join("; ");
    var rows = [["Minimum base you would accept", fl]];
    if (p.target) rows.push(["Target base at +" + p.target.pct + "%", p.target.base ? p.target.base + " a year base" : "Not available yet. Still needed: " + (p.target.missing || []).join("; ")]);
    box.appendChild(dl(rows));
    var asm = (p.floor.assumed || []).concat((p.target && p.target.assumed) || []);
    if (asm.length) box.appendChild(h("p", { class: "rp-meta", text: "Assumption: these offer lines were blank, so your current job's figures were used: " + asm.filter(function (x, i, a) { return a.indexOf(x) === i; }).join(", ").toLowerCase() + "." }));
    box.appendChild(h("h3", { text: "Reference only, not your pay" }));
    var ref = [["Employment Cost Index, " + p.eci.area + ", " + p.eci.period, "Compensation +" + p.eci.compensationPct + "%, wages +" + p.eci.wagesPct + "% (" + p.eci.source + ")"]];
    if (p.reference) ref.push(["Chosen path: " + p.reference.title, "National median " + p.reference.median + "; same pay at South Florida prices " + p.reference.adjusted]);
    box.appendChild(dl(ref));
    return box;
  }

  S.report = function (app) {
    var R = CM.report.build(A.rec, A.data);
    var bar = h("div", { class: "rp-bar card" },
      h("div", {}, h("h1", { style: "margin:0 0 4px", text: "Your full report" }),
        h("p", { class: "small muted", style: "margin:0", text: "This is a print view of your record. Press the button, then in the print window pick “Save as PDF” as the destination, or choose a printer. Nothing is sent anywhere." })),
      h("div", { class: "row" }, A.btn("Print or save as PDF", "", function () { window.print(); }), A.btn("Back to Home", "ghost", function () { A.go("home"); })));
    app.appendChild(bar);

    var a = h("article", { class: "report", "aria-label": "Career Mapper report for " + R.name });
    a.appendChild(h("header", { class: "rp-cover" }, h("p", { class: "rp-brand", text: "careermapper" }), h("h1", { text: "Career report: " + R.name }),
      h("p", { class: "rp-meta", text: "Prepared " + R.date + (R.sample ? " · Sample profile with made-up details" : "") }),
      h("p", { text: R.reason ? "Reason for the visit: " + R.reason : "Reason for the visit: " + NP }),
      h("p", { class: "rp-meta", text: "This is your own record. The app assumed no skills or experience you did not give it. Anything you skipped shows as “Not provided”." })));

    a.appendChild(sec("1. Goals", dl(R.goals.map(function (g) { return [g.label, g.value]; }))));
    a.appendChild(sec("2. Your jobs and projects", R.jobs.length ? R.jobs.map(jobBlock) : np("No jobs on your record yet.")));
    var sk = h("div", {});
    if (R.skills.length) {
      sk.appendChild(h("div", { class: "rp-map" }, A.bubbleMapPlain(CM.calc.skillsOnMap(A.rec))));
      sk.appendChild(skillsTable(R.skills));
    } else sk.appendChild(np("No skills on your record yet. A skill appears only from your own answers or resume lines."));
    if (R.gaps.length) sk.appendChild(h("p", { text: "Skills you said you do not have (Gap): " + R.gaps.join(", ") }));
    sk.appendChild(h("p", { class: "rp-meta", text: "Levels: Listed (resume line only), Self-reported, Example, Example with result. Each skill keeps the words you gave as evidence. Rejected tags are left out." }));
    a.appendChild(sec("3. Skills Map: skills and their evidence", sk));
    a.appendChild(sec("4. Paths you answered", R.paths.length ? R.paths.map(pathBlock) : np("You have not marked any path yes or no yet.")));
    a.appendChild(sec("5. Pay (numbers you entered)", R.pay ? payBlock(R.pay) : np("No pay entries yet.")));
    var li = h("div", {});
    li.appendChild(h("p", { text: R.linkedin.summary.done + " of " + R.linkedin.summary.total + " cards done, " + R.linkedin.summary.todo + " to do, " + R.linkedin.summary.skip + " skipped." + (R.linkedin.path ? " Chosen path: " + R.linkedin.path + "." : "") }));
    var lt = h("table", { class: "rp-tbl" }, h("thead", {}, h("tr", {}, ["Card", "Group", "Status"].map(function (x) { return h("th", { scope: "col", text: x }); }))));
    var lb = h("tbody");
    R.linkedin.cards.forEach(function (c) { lb.appendChild(h("tr", {}, h("th", { scope: "row", text: c.title }), h("td", { text: c.level }), h("td", { text: c.status }))); });
    lt.appendChild(lb); li.appendChild(lt);
    if (R.linkedin.headline) li.appendChild(dl([["Headline starting point, built from your confirmed entries", R.linkedin.headline]]));
    if (R.linkedin.drafts.length) {
      li.appendChild(h("h3", { text: "Your saved rewrites" }));
      li.appendChild(h("p", { class: "rp-meta", text: "Drafts you accepted and saved. The original is your own text; the app adds nothing you did not give it." }));
      R.linkedin.drafts.forEach(function (d) {
        li.appendChild(h("div", { class: "rp-job" }, h("p", { style: "margin:0" }, h("strong", { text: d.label }), h("span", { class: "rp-meta", text: " · " + d.source + (d.date ? " · " + d.date : "") })),
          dl([["Your original", d.original], ["Saved draft", d.text]])));
      });
    }
    a.appendChild(sec("6. LinkedIn guide", li));
    if (R.parking.length) a.appendChild(sec("7. Parked for later", h("ul", {}, R.parking.map(function (t) { return h("li", { text: t }); }))));
    a.appendChild(sec((R.parking.length ? "8" : "7") + ". Activity", R.activity.length ? h("ul", { class: "rp-act" }, R.activity.map(function (x) { return h("li", { text: (x.date ? x.date + ": " : "") + x.action }); })) : np("Nothing yet.")));
    a.appendChild(h("footer", { class: "rp-foot" }, h("h2", { text: "What this report is and is not" }), h("ul", {},
      h("li", { text: "AI use labels describe how people used Claude on an occupation's tasks (Anthropic Economic Index). They are patterns of use, not a prediction about any job or your job security. BLS exposure is a separate measure and says it does not mean job loss." }),
      h("li", { text: "Pay figures are before tax and come from what you typed. National and South Florida figures are reference data, not your pay." }),
      h("li", { text: "Paths show trade-offs and your own answers. The app does not recommend a path." }),
      h("li", { text: "Pasted resume text is not included." }))));
    app.appendChild(a);
  };

  /* Name the saved PDF after the profile and the date. */
  var oldTitle = null;
  window.addEventListener("beforeprint", function () {
    if (!A.rec || !document.querySelector(".report")) return;
    oldTitle = document.title; document.title = "Career Mapper report " + CM.util.safeFileName(A.rec.profile.name) + " " + CM.util.today();
  });
  window.addEventListener("afterprint", function () { if (oldTitle !== null) { document.title = oldTitle; oldTitle = null; } });
})();
