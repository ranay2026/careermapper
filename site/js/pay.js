/* Career Mapper Pay tab: value my current job, minimum acceptance, target, and talking-about-pay scripts.
   All numbers are typed by the user or come from the data files; the math is in CM.pay (core.js). Before tax only. */
(function () {
  "use strict";
  var A = window.App, h = A.h, tag = A.tag, btn = A.btn, note = A.note, S = A.screens, money = A.money;

  function pct(n, d) { return n === null || n === undefined ? CM.NA : (Math.round(n * (d === 0 ? 1 : 10)) / (d === 0 ? 1 : 10)) + "%"; }
  function save(p, msg) { if (A.apply(CM.record.setPay(A.rec, p))) { if (msg) A.toast(msg); A.render(); } }
  function copyBtn(text) {
    return btn("Copy", "quiet sm", function () {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { A.toast("Copied."); }, function () { A.toast("Could not copy. Select the text and copy it yourself."); });
      else A.toast("Could not copy. Select the text and copy it yourself.");
    });
  }
  function numInput(id, val, extra) { return h("input", Object.assign({ type: "number", id: id, min: "0", step: "any", inputmode: "decimal", value: val === null || val === undefined ? "" : String(val) }, extra || {})); }
  function field(id, label, hint, val) {
    return h("div", {}, h("label", { for: id, text: label }), numInput(id, val, hint ? { "aria-describedby": id + "-h" } : {}), hint ? h("div", { id: id + "-h", class: "small muted", text: hint }) : null);
  }
  /* Retirement match entered as percents, which is what most people know. The code turns it into dollars. */
  function matchBox(prefix, block, who) {
    var r = block.retirement_pct || {}, f = CM.pay.matchFraction(block);
    var box = h("div", { class: "optcard", style: "margin-top:10px" },
      h("h3", { text: who + " retirement match, if you know it as a percent" }),
      h("p", { class: "small muted", text: "Example: \"we match 100% of what you put in, up to 5% of your pay\" is match rate 100, up to 5. If you fill in all three boxes, they are used and the dollar box above is ignored." }),
      h("div", { class: "fields" },
        field(prefix + "m-rate", "Employer matches this % of what you contribute", "Often 50 or 100.", r.rate),
        field(prefix + "m-cap", "...up to this % of your pay", "The match limit in your plan summary.", r.cap),
        field(prefix + "m-contrib", "You contribute this % of your pay", "Your own contribution rate.", r.contrib)));
    if (f !== null) {
      box.appendChild(h("p", { class: "small", style: "margin:6px 0 0" }, "Estimated employer match: ", h("strong", { text: pct(f * 100, 1) + " of base pay" }),
        block.base !== null ? h("span", {}, " = ", h("strong", { text: money(Math.round(block.base * f)) }), " a year at your base") : " (dollars once a base is known)",
        ". It counts your contribution only up to the match limit. This is an estimate; vesting is not applied."));
    }
    return box;
  }
  function readMatch(prefix) {
    var g = function (k) { var el = document.getElementById(prefix + "m-" + k); return el ? el.value : ""; };
    return { rate: g("rate"), cap: g("cap"), contrib: g("contrib") };
  }
  function read(prefix, keys) { var o = {}; keys.forEach(function (k) { var el = document.getElementById(prefix + k); o[k] = el ? el.value : ""; }); return o; }

  /* ---- education tiles ---- */
  function eduCard() {
    return h("div", { class: "card" },
      h("h2", { text: "What total compensation means" }),
      h("p", {}, h("strong", { text: "Total compensation = base pay + supplemental pay + the value of your benefits." })),
      h("ul", {},
        h("li", {}, h("strong", { text: "Base pay. " }), "Your regular salary or hourly rate."),
        h("li", {}, h("strong", { text: "Supplemental pay. " }), "Money on top of base: bonus, commission, overtime, stipends."),
        h("li", {}, h("strong", { text: "Direct benefits. " }), "Benefits with a dollar amount the employer pays for you: health premiums, a retirement match, HSA deposits, tuition help."),
        h("li", {}, h("strong", { text: "Indirect benefits. " }), "Value that is real but has no dollar line on your pay slip: paid time off, flexible schedule, training, job stability.")),
      h("p", { class: "small muted", text: "Employers draw these lines a little differently. This tool adds up only the dollar items you type in. Paid leave and the indirect items are not added to the total, because leave is already part of your base pay." }),
      h("details", {}, h("summary", { text: "FYI: health benefits, beyond the premium" }),
        h("p", {}, "Two jobs with the same salary can differ a lot in health coverage. Three things to compare:"),
        h("ul", {},
          h("li", { text: "Who pays what. How much of the monthly premium comes out of your check, and how much the employer covers. The employer's share is part of your total compensation." }),
          h("li", { text: "What you pay when you use it. Deductible, copays and the most you could pay in a year." }),
          h("li", { text: "Quality of coverage. Which doctors and hospitals are in the network, and whether your own medications and care are covered." })),
        h("p", { class: "small muted", text: "This tool only asks for the premium amounts. It does not rate plans." })),
      h("details", {}, h("summary", { text: "FYI: counting paid time off" }),
        h("p", {}, "Yes, include paid company holidays. Paid time off is easiest to compare as one number of paid days away from work in a year:"),
        h("ul", {},
          h("li", { text: "Vacation or PTO days, plus sick and personal days if they are separate." }),
          h("li", { text: "Paid company holidays the employer observes, such as New Year's Day or Thanksgiving." }),
          h("li", { text: "Not included: unpaid days, or days you could only take by using up your own PTO." })),
        h("p", { class: "small muted", text: "Two jobs can offer the same \"15 days\" and mean different things if one counts holidays and the other does not. Ask HR how many paid holidays there are, and count both jobs the same way. Also ask whether unused days roll over or are paid out when you leave, since that can be a cost of leaving." })),
      h("details", {}, h("summary", { text: "FYI: retirement contributions and vesting" }),
        h("p", {}, "An employer match is part of your pay: if you contribute and they add to it, that added money is yours to count. It is worth the most to people who contribute enough to get all of it."),
        h("p", {}, "Vesting is how much of the employer's money is yours to keep if you leave. Your own contributions are always yours. Ask HR, in writing if you can:"),
        h("ul", {},
          h("li", { text: "\"What is the vesting schedule for the employer match?\"" }),
          h("li", { text: "\"How much of it am I vested in today, in dollars?\"" }),
          h("li", { text: "\"On what date does that change?\"" })),
        h("p", { class: "small muted", text: "If you would leave before you are fully vested, the unvested part is a cost of leaving. Type it under \"one-time costs of leaving\" below so it shows next to the minimum below. This tool does not know your plan's rules; only your HR or plan summary does." })));
  }

  /* ---- 1. current job ---- */
  function currentCard(p) {
    var c = p.current, t = CM.pay.total(c);
    var card = h("div", { class: "card" }, h("h2", { text: "1. Value my current job" }),
      h("p", { class: "small muted", text: "Type what you know. Leave a box blank if you do not know it: blank means unknown, not zero. Type 0 if you know it is zero. Yearly dollars, before tax." }));
    var fields = h("div", { class: "fields" });
    CM.PAY_FIELDS.forEach(function (f) { fields.appendChild(field("cur-" + f.key, f.label, f.where, c[f.key])); });
    fields.appendChild(field("cur-leave_days", "Paid leave and holidays (days a year)", "Count vacation, sick and personal days plus paid company holidays. Shown as days; not added to the total.", c.leave_days));
    card.appendChild(fields);
    card.appendChild(matchBox("cur-", c, "Your"));
    card.appendChild(h("div", { class: "row", style: "margin-top:12px" }, btn("Save and calculate", "", function () {
      var np = JSON.parse(JSON.stringify(p));
      np.current = read("cur-", CM.PAY_FIELDS.map(function (f) { return f.key; }).concat(["leave_days"]));
      np.current.retirement_pct = readMatch("cur-");
      save(np, "Pay saved.");
    })));
    if (t.total === null) { card.appendChild(note("Enter at least your base pay to see your total.")); return card; }
    card.appendChild(h("h3", { style: "margin-top:16px", text: "Your numbers" }));
    card.appendChild(h("dl", { class: "kv" },
      h("dt", { text: "Total compensation" }), h("dd", {}, h("strong", { text: money(t.total) }), t.complete ? null : [" ", tag("incomplete", "thin")]),
      h("dt", { text: "Employer-paid benefits" }), h("dd", { text: money(t.benefits) }),
      h("dt", { text: "Benefits share of total" }), h("dd", { text: t.share === null ? CM.NA : pct(t.share * 100) }),
      h("dt", { text: "What you pay for benefits" }), h("dd", { text: c.you_pay === null ? CM.NA : money(c.you_pay) }),
      h("dt", { text: "Paid leave" }), h("dd", { text: c.leave_days === null ? CM.NA : c.leave_days + " days (not factored into total compensation number)" })));
    if (!t.complete) card.appendChild(note("Unknown, so not counted: " + t.unknown.map(function (k) { return CM.PAY_FIELDS.filter(function (f) { return f.key === k; })[0].label.replace(/ \(yearly\)$/, "").toLowerCase(); }).join(", ") + ". Filling them in could raise your total and benefits share.", true));
    card.appendChild(note("Before tax. Employer-paid benefits and after-tax salary are not equal dollar for dollar, and this tool does not calculate anyone's taxes."));
    return card;
  }

  /* ---- pay history ---- */
  function historyCard(p) {
    var rows = CM.pay.history(p);
    var card = h("div", { class: "card" }, h("h2", { text: "Your pay history" }));
    if (!rows.length) {
      card.appendChild(note("Pay history is missing. Add the base pay for a few past years and the tool will show the raises you actually got by staying, in your own numbers.", true));
    } else {
      var tb = h("table", {}, h("thead", {}, h("tr", {}, ["Year", "Base pay", "Supplemental pay", "Base change from prior year", ""].map(function (x) { return h("th", { text: x }); }))));
      var body = h("tbody");
      rows.forEach(function (r) {
        body.appendChild(h("tr", {}, h("td", { text: String(r.year) }), h("td", { text: money(r.base) }), h("td", { text: money(r.supplemental) }),
          h("td", { text: r.baseChangePct === null ? CM.NA : r.baseChangePct + "%" }),
          h("td", {}, btn("Remove", "quiet sm", function () { var np = JSON.parse(JSON.stringify(p)); np.history = np.history.filter(function (x) { return x.year !== r.year; }); save(np); }, { "aria-label": "Remove " + r.year }))));
      });
      tb.appendChild(body); card.appendChild(h("div", { class: "scroll" }, tb));
      var avg = CM.pay.stayRaise(p);
      card.appendChild(h("p", { style: "margin-top:8px" }, "Average yearly change in your base while staying: ", h("strong", { text: avg === null ? CM.NA : avg + "%" }), avg === null ? " (needs two years in a row)" : ""));
    }
    card.appendChild(h("h3", { style: "margin-top:12px", text: "Add a year" }));
    card.appendChild(h("div", { class: "fields" }, field("hist-year", "Year", "", null), field("hist-base", "Base pay that year", "", null), field("hist-supplemental", "Supplemental pay that year", "", null)));
    card.appendChild(h("div", { class: "row", style: "margin-top:8px" }, btn("Add this year", "ghost", function () {
      var v = read("hist-", ["year", "base", "supplemental"]);
      var np = JSON.parse(JSON.stringify(p)); np.history.push(v);
      var clean = CM.sanitizePay(np);
      if (clean.history.length === p.history.length) return A.toast("Enter a year from 1980 to 2100 that is not already listed.");
      save(np, "Year added.");
    })));
    return card;
  }

  /* ---- 2 + 3. minimum and target ---- */
  function targetCard(p, data) {
    var c = p.current, o = p.offer, card = h("div", { class: "card" }, h("h2", { text: "2. What to look for in a next job: my minimum and my target" }));
    if (!CM.pay.hasCurrent(p)) { card.appendChild(note("Fill in section 1 first. This section compares a next job to what you have now.")); return card; }
    card.appendChild(h("p", { class: "small muted", text: "Use this when you have an offer, or before you start looking, to decide what you need to see. Describe the package of a job you are weighing, or the kind of package you would want (for example, a retirement match like the one you have now). The tool finds the base pay at which that job matches your current package after what you pay for benefits. Before tax. Anything you leave blank is unknown, not zero." }));
    var fields = h("div", { class: "fields" });
    CM.PAY_FIELDS.filter(function (f) { return f.key !== "base"; }).forEach(function (f) { fields.appendChild(field("off-" + f.key, "Next job: " + f.label.charAt(0).toLowerCase() + f.label.slice(1), "", o[f.key])); });
    fields.appendChild(field("off-leave_days", "Next job: paid leave (days a year)", "Count it the same way as your current job. Shown as days only.", o.leave_days));
    fields.appendChild(field("leaving", "One-time costs of leaving (dollars)", "Unvested retirement money, repayment of a bonus, a bonus you would miss. Shown separately, not in the base.", p.leaving_costs));
    card.appendChild(fields);
    card.appendChild(matchBox("off-", o, "The next job's"));
    var chk = h("input", { type: "checkbox", id: "off-assume", checked: o.assume_same ? "checked" : null });
    if (!o.assume_same) chk.removeAttribute("checked");
    card.appendChild(h("p", {}, h("label", { class: "inline", for: "off-assume" }, chk, "For any box above I leave blank, assume it is the same as my current job (an assumption, labeled below).")));
    card.appendChild(h("div", { class: "row" }, btn("Save and calculate", "", function () {
      var np = JSON.parse(JSON.stringify(p));
      np.offer = read("off-", CM.PAY_FIELDS.filter(function (f) { return f.key !== "base"; }).map(function (f) { return f.key; }).concat(["leave_days"]));
      np.offer.retirement_pct = readMatch("off-");
      np.offer.assume_same = document.getElementById("off-assume").checked;
      np.leaving_costs = document.getElementById("leaving").value;
      save(np, "Saved.");
    })));

    var floor = CM.pay.solve(p, 0);
    card.appendChild(h("h3", { style: "margin-top:16px", text: "Minimum I would accept (break-even base pay)" }));
    if (floor.base === null) {
      card.appendChild(h("p", { class: "muted", text: floor.negative ? "The next job's other pay already exceeds your current package, so no base pay is needed to match it." : "Not available yet. Still needed: " + floor.missing.join("; ") + ". Type 0 for anything that is zero." }));
    } else {
      card.appendChild(h("p", { style: "font-size:22px;margin:4px 0" }, h("strong", { text: money(floor.base) }), h("span", { class: "small muted", text: " a year base" })));
      card.appendChild(h("p", { class: "small muted", text: "At this base, the next job's total minus what you would pay for benefits equals your current total minus what you pay now (" + money(floor.currentNet) + "). Below it, you take a step down." }));
      if (floor.assumed.length) card.appendChild(note("Assumption: you left these blank, so the math uses your current job's figures: " + floor.assumed.join(", ").toLowerCase() + ". Enter the real values to replace them.", true));
      if (p.leaving_costs !== null) card.appendChild(h("p", { class: "small" }, "One-time cost of leaving you entered: ", h("strong", { text: money(p.leaving_costs) }), ". It is not included in the base above. Decide how much of it you need the offer to make up for."));
    }

    card.appendChild(h("h3", { style: "margin-top:16px", text: "Worth-leaving target: how much more?" }));
    card.appendChild(h("p", { class: "small muted", text: "You set the increase. Pick a preset or type your own. It is applied to your current total compensation." }));
    var cur = p.increase_pct;
    var chips = h("div", { class: "row", role: "group", "aria-label": "Increase over current total compensation" });
    CM.PAY_PRESETS.filter(function (x) { return x > 0; }).forEach(function (x) {
      chips.appendChild(btn("+" + x + "%", "chip", function () { var np = JSON.parse(JSON.stringify(p)); np.increase_pct = np.increase_pct === x ? null : x; save(np); }, { "aria-pressed": String(cur === x) }));
    });
    var custom = numInput("inc-custom", cur !== null && CM.PAY_PRESETS.indexOf(cur) < 0 ? cur : null, { style: "width:90px", "aria-label": "Custom increase percent" });
    chips.appendChild(custom);
    chips.appendChild(btn("Use custom %", "quiet sm", function () { var np = JSON.parse(JSON.stringify(p)); np.increase_pct = document.getElementById("inc-custom").value; save(np); }));
    card.appendChild(chips);
    card.appendChild(note("Rule of thumb, not market data: staying in your job may bring a modest yearly raise, so a move that adds 5 to 10% or more to your total compensation is a real gain. Your own history above shows what staying actually gave you."));
    var avg = CM.pay.stayRaise(p);
    if (avg !== null) card.appendChild(h("p", { class: "small" }, "From your history, staying gave you an average base change of ", h("strong", { text: avg + "% a year" }), "."));
    if (cur === null) card.appendChild(h("p", { class: "muted", text: "Pick an increase to see your target." }));
    else {
      var tt = CM.pay.targetTotal(p, cur), tb = CM.pay.solve(p, cur);
      card.appendChild(h("dl", { class: "kv" },
        h("dt", { text: "Increase you chose" }), h("dd", { text: "+" + cur + "% on total compensation" }),
        h("dt", { text: "Target total compensation" }), h("dd", {}, h("strong", { text: tt === null ? CM.NA : money(tt) }), tt === null ? " (fill in every item in section 1, or 0 where it is zero)" : ""),
        h("dt", { text: "Target base pay for this package" }), h("dd", {}, h("strong", { text: tb.base === null ? CM.NA : money(tb.base) }), tb.base === null && tb.missing.length ? " (still needed: " + tb.missing.join("; ") + ")" : "")));
    }
    var ref = CM.pay.reference(A.rec, data);
    card.appendChild(h("h3", { style: "margin-top:16px", text: "Reference: market data we hold" }));
    if (!ref) card.appendChild(h("p", { class: "muted", text: "Choose a path in Paths to see the BLS median pay for it here." }));
    else card.appendChild(h("dl", { class: "kv" },
      h("dt", { text: "Your chosen path" }), h("dd", { text: ref.title }),
      h("dt", { text: "BLS national median pay (2025)" }), h("dd", { text: money(ref.median) }),
      h("dt", { text: "At South Florida prices (median divided by " + (data.rpp / 100) + ")" }), h("dd", { text: money(ref.adjusted) }),
      h("dt", { text: "South Florida pay for this occupation (BLS OEWS May 2025, whole metro)" }),
      h("dd", { text: ref.local ? money(ref.local.median) + " median; 25th to 75th percentile " + (ref.local.p25 !== null && ref.local.p75 !== null ? money(ref.local.p25) + " to " + money(ref.local.p75) : CM.NA) : CM.NA })));
    var eci = CM.PAY_ECI;
    card.appendChild(h("dl", { class: "kv", style: "margin-top:8px" },
      h("dt", { text: "Pay growth in your metro" }), h("dd", { text: "Wages and salaries +" + eci.wagesPct + "%, total compensation +" + eci.compensationPct + "% (" + eci.period + ", private industry, " + eci.area + " area; U.S. wages +" + eci.usWagesPct + "%)" })));
    card.appendChild(h("p", { class: "small muted", text: "Source: " + eci.source + ". It measures how employers' labor costs changed over the year across the whole metro. It is not a pay level and not a raise guarantee. The year before it was +" + eci.priorYearCompensationPct + "% for compensation, so it moves." }));
    card.appendChild(note("The South Florida figure is BLS survey data for the whole Miami-Fort Lauderdale-West Palm Beach metro and every employer type, so it is not what your employer would pay you. It also says nothing about your own pay. Use it to sense-check, not as your target."));
    return card;
  }

  /* ---- 4. scripts ---- */
  function scriptsCard(p) {
    var card = h("div", { class: "card" }, h("h2", { text: "3. Help me talk about pay" }),
      h("p", { class: "small muted", text: "Short starting scripts. Numbers come from your own entries above, and show as [your number] until you have entered them. Edit them into your own voice. These are not legal advice, and they make no claims about pay laws." }));
    CM.pay.scripts(p, p.increase_pct).forEach(function (s) {
      card.appendChild(h("details", {}, h("summary", { text: s.title }),
        h("p", { class: "small muted", text: s.when }),
        h("p", { class: "quote", style: "font-size:14px" }, s.text),
        h("div", { class: "row" }, copyBtn(s.text))));
    });
    card.appendChild(note("Your minimum is for you. None of these scripts says it out loud, because naming your lowest number tends to become the offer you get."));
    return card;
  }

  S.pay = function (app) {
    var p = CM.pay.get(A.rec);
    app.appendChild(h("h1", { text: "Pay" }));
    app.appendChild(h("p", { class: "sub", text: "Value your current job, find the least you should accept to leave it, pick a salary to aim for, and get words for the conversation." }));
    app.appendChild(note("School project: use made-up numbers, not your real pay. Everything stays in this browser. Totals add up only what you type, are before tax, and are not tax, legal or financial advice. Nothing here estimates what a benefit is worth to you.", true));
    app.appendChild(eduCard());
    app.appendChild(currentCard(p));
    app.appendChild(historyCard(p));
    app.appendChild(targetCard(p, A.data));
    app.appendChild(scriptsCard(p));
    app.appendChild(A.nextCard("Next: the LinkedIn guide", "Turn your record into a stronger LinkedIn profile, one card at a time.", "Open the LinkedIn guide", "linkedin", ["Back to Home", "home"]));
  };

  /* Home tile */
  A.payTile = function () {
    var p = CM.pay.get(A.rec), t = CM.pay.total(p.current), hist = CM.pay.history(p);
    var kids = [];
    if (t.total === null) kids.push(h("p", { class: "muted", text: "No pay entered yet. Add your current pay to see your total compensation and benefits share." }));
    else {
      kids.push(h("dl", { class: "kv" }, h("dt", { text: "Total compensation" }), h("dd", {}, h("strong", { text: money(t.total) }), t.complete ? null : [" ", tag("incomplete", "thin")]),
        h("dt", { text: "Benefits share" }), h("dd", { text: t.share === null ? CM.NA : pct(t.share * 100) })));
      if (!hist.length) kids.push(note("Pay history is missing. Add it to see the raises you actually got by staying.", true));
    }
    return h("div", {}, kids, h("p", { style: "margin-top:8px" }, btn(t.total === null ? "Add your pay" : "Open Pay", "ghost sm", function () { A.go("pay"); })));
  };
})();
