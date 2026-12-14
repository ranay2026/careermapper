/* Career Mapper screens: shell, router, picker, home, interview, resources.
   All logic (calc, storage, matching) lives in CM (core.js). This file only draws and calls CM. */
(function () {
  "use strict";
  var App = window.App = { data: null, rec: null, screens: {}, iv: { mode: "full", tries: {}, chat: [], draft: {}, skippedGaps: [], part: {}, thinWarned: null, goals2Done: false } };

  /* ---------- small DOM helpers (text only, never innerHTML) ---------- */
  function h(tag, attrs) {
    var el = document.createElement(tag);
    attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k.slice(0, 2) === "on") el.addEventListener(k.slice(2), v);
      else if (k === "value") el.value = v;
      else el.setAttribute(k, v === true ? "" : v);
    });
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function add(el, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { add(el, x); }); return; }
    el.appendChild(typeof c === "object" ? c : document.createTextNode(String(c)));
  }
  function tag(text, cls) { return h("span", { class: "tag " + (cls || ""), text: text }); }
  function na() { return tag(CM.NA, "na"); }
  function note(text, warn) { return h("div", { class: "note" + (warn ? " warn" : ""), text: text }); }
  function btn(label, cls, onclick, extra) { return h("button", Object.assign({ type: "button", class: "btn " + (cls || ""), text: label, onclick: onclick }, extra || {})); }
  function money(n) { return CM.util.formatMoney(n); }
  function numOrNA(n, suffix) { return n === null || n === undefined ? na() : document.createTextNode(n.toLocaleString("en-US") + (suffix || "")); }
  var LEVELS = ["Listed", "Self-reported", "Example", "Example with result"];
  App.h = h; App.tag = tag; App.na = na; App.note = note; App.btn = btn; App.money = money; App.numOrNA = numOrNA; App.LEVELS = LEVELS;

  var toastTimer;
  function toast(msg) {
    var t = document.getElementById("toast");
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 5000);
  }
  App.toast = toast;

  /* Typed-but-unsent text is kept for this browser tab only (sessionStorage), per profile, so moving to
     another section or reloading does not lose it. Cleared when the answer is sent or the profile is deleted. */
  var Draft = {
    key: function (k) { return "cm-draft:" + (App.rec && App.rec.profile ? App.rec.profile.id : "") + ":" + k; },
    get: function (k) { try { return sessionStorage.getItem(Draft.key(k)) || ""; } catch (e) { return ""; } },
    set: function (k, v) { try { if (v) sessionStorage.setItem(Draft.key(k), v); else sessionStorage.removeItem(Draft.key(k)); } catch (e) { /* storage off: nothing kept */ } },
    clear: function (k) { try { sessionStorage.removeItem(Draft.key(k)); } catch (e) { /* ignore */ } },
    clearProfile: function (id) { try { Object.keys(sessionStorage).forEach(function (x) { if (x.indexOf("cm-draft:" + id + ":") === 0) sessionStorage.removeItem(x); }); } catch (e) { /* ignore */ } },
    bind: function (el, k) {
      var v = Draft.get(k); if (v) el.value = v;
      el.addEventListener("input", function () { Draft.set(k, el.value); });
    }
  };
  App.Draft = Draft;

  /* Apply a CM result: check ok, save, keep the new record in memory. */
  function apply(res) {
    if (!res || !res.ok) { toast(res && res.error ? res.error : "That did not work."); return false; }
    var s = CM.storage.save(res.record);
    App.rec = (s && s.record) || res.record;
    if (!s.ok) { toast(s.error); return false; }
    return true;
  }
  /* Plain field edits (no CM setter exists): copy, change, save. No calculations here. */
  function editRec(fn) {
    var r = JSON.parse(JSON.stringify(App.rec));
    fn(r);
    return apply({ ok: true, record: r });
  }
  App.apply = apply; App.editRec = editRec;

  /* ---------- dialogs and drawers ---------- */
  function trap(box, onClose) {
    var opener = document.activeElement;
    function keys(e) {
      if (e.key === "Escape") { e.preventDefault(); close(); return; }
      if (e.key !== "Tab") return;
      var f = box.querySelectorAll("button,a[href],input,select,textarea,[tabindex]:not([tabindex='-1'])");
      f = Array.prototype.filter.call(f, function (x) { return !x.disabled && x.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    function close() {
      document.removeEventListener("keydown", keys, true);
      if (box._wrap && box._wrap.parentNode) box._wrap.parentNode.removeChild(box._wrap);
      if (opener && document.body.contains(opener)) opener.focus();
      if (onClose) onClose();
    }
    document.addEventListener("keydown", keys, true);
    return close;
  }
  /* buttons: [{label, cls, fn}]; fn returns false to keep the dialog open */
  function dialog(title, body, buttons) {
    var id = "dlg" + Math.random().toString(36).slice(2, 7);
    var box = h("div", { class: "modal", role: "dialog", "aria-modal": "true", "aria-labelledby": id },
      h("h2", { id: id, text: title }), body);
    var wrap = h("div", { class: "modal-bg" }, box);
    box._wrap = wrap;
    var close = trap(box);
    var row = h("div", { class: "row" });
    (buttons || []).forEach(function (b) {
      row.appendChild(btn(b.label, b.cls, function () { if (b.fn && b.fn() === false) return; close(); }));
    });
    box.appendChild(row);
    document.getElementById("overlay").appendChild(wrap);
    var first = box.querySelector("input,textarea,select") || row.querySelector("button");
    if (first) first.focus();
    return close;
  }
  function drawer(title, body, onClose) {
    var id = "drw" + Math.random().toString(36).slice(2, 7);
    var closeBtn;
    var box = h("div", { class: "drawer", role: "dialog", "aria-modal": "true", "aria-labelledby": id },
      h("div", { class: "row between" }, h("h2", { id: id, text: title }),
        closeBtn = btn("Close", "quiet", function () { close(); })),
      body);
    var wrap = h("div", {}, box);
    box._wrap = wrap;
    var close = trap(box, onClose);
    document.getElementById("overlay").appendChild(wrap);
    closeBtn.focus();
    return close;
  }
  App.dialog = dialog; App.drawer = drawer;

  function download(res) {
    var blob = new Blob([res.text], { type: "application/json" });
    var a = h("a", { href: URL.createObjectURL(blob), download: res.filename });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    toast("Downloaded.");
  }
  App.download = download;

  /* Load a record from a chosen file, asking Replace / Keep both when the id exists. */
  function copyName(text) { /* Keep both: the new profile is named "<name> (copy)". Bad files fall through to importJSON's own check. */
    try { var o = JSON.parse(text); if (o && o.profile && typeof o.profile.name === "string") { o.profile.name += " (copy)"; return JSON.stringify(o); } } catch (e) { /* ignore */ }
    return text;
  }
  /* ---------- Resume files: PDF, Word (.docx) or plain text, read in this browser. Nothing is sent anywhere. ---------- */
  function inflateRaw(bytes) {
    if (typeof DecompressionStream !== "function") return Promise.reject(new Error("nodecomp"));
    return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer();
  }
  function docxText(file) {
    return file.arrayBuffer().then(function (buf) {
      var u = new Uint8Array(buf), dv = new DataView(buf), i, eocd = -1;
      for (i = u.length - 22; i >= Math.max(0, u.length - 66000); i--) { if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; } }
      if (eocd < 0) throw new Error("bad");
      var n = dv.getUint16(eocd + 10, true), off = dv.getUint32(eocd + 16, true), entry = null;
      for (i = 0; i < n && off + 46 <= u.length; i++) {
        var nl = dv.getUint16(off + 28, true), el = dv.getUint16(off + 30, true), cl = dv.getUint16(off + 32, true);
        var name = new TextDecoder().decode(u.subarray(off + 46, off + 46 + nl));
        if (name === "word/document.xml") { entry = { method: dv.getUint16(off + 10, true), csize: dv.getUint32(off + 20, true), usize: dv.getUint32(off + 24, true), lho: dv.getUint32(off + 42, true) }; break; }
        off += 46 + nl + el + cl;
      }
      if (!entry || entry.usize > 15000000) throw new Error("bad");
      var lnl = dv.getUint16(entry.lho + 26, true), lel = dv.getUint16(entry.lho + 28, true), start = entry.lho + 30 + lnl + lel;
      var data = u.subarray(start, start + entry.csize);
      return entry.method === 0 ? data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) : inflateRaw(data);
    }).then(function (ab) {
      var xml = new TextDecoder("utf-8").decode(ab);
      return xml.replace(/<w:tab\/>/g, " ").replace(/<w:br[^>]*\/>/g, "\n").replace(/<\/w:p>/g, "\n").replace(/<[^>]+>/g, "")
        .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
    });
  }
  function readResumeFile(file) {
    var nm = String(file.name || "").toLowerCase();
    if (file.size > 8000000) return Promise.reject(new Error("big"));
    if (/\.pdf$/.test(nm) || file.type === "application/pdf") return App.readPdfText(file);
    if (/\.docx$/.test(nm)) return docxText(file);
    if (/\.doc$/.test(nm)) return Promise.reject(new Error("olddoc"));
    if (/\.(txt|text|md)$/.test(nm) || file.type === "text/plain") return file.text();
    return Promise.reject(new Error("type"));
  }
  var RESUME_MSG = { big: "That file is too big. Try a resume under 8 MB, or paste the text.", olddoc: "Old .doc files can't be read here. Save it as .docx or PDF, or paste the text.",
    type: "That file type isn't supported. Use PDF, Word (.docx) or a text file, or paste the text.", nodecomp: "This browser can't open Word files. Use a PDF, or paste the text.",
    bad: "I couldn't read that file. Try a PDF, or paste the text." };
  /* Reads the file, then shows the text in the paste-resume box so the person can check and edit it before it is used. */
  App.uploadResume = function (file) {
    if (!App.rec) { toast("Open or create a profile first. Then upload your resume in the interview or My Record."); return; }
    toast("Reading " + file.name + "...");
    readResumeFile(file).then(function (text) {
      text = String(text || "").replace(/\r/g, "");
      if (!text.trim()) throw new Error("bad");
      App.iv.pendingResume = text.slice(0, 40000);
      App.iv.stage = "resumeText"; App.iv.lastAsked = null; App.iv.editJobId = null;
      if (route() === "interview") render(); else go("interview");
    }).catch(function (e) { toast(RESUME_MSG[e && e.message] || RESUME_MSG.bad); });
  };
  App.resumeButton = function (label, cls) {
    var inp = h("input", { type: "file", accept: ".pdf,.docx,.txt,application/pdf", class: "sr", tabindex: "-1", "aria-hidden": "true",
      onchange: function () { if (inp.files[0]) App.uploadResume(inp.files[0]); inp.value = ""; } });
    return h("span", {}, btn(label, cls, function () { inp.click(); }), inp);
  };
  function loadFile(file, done) {
    if (/\.(pdf|docx?|rtf|txt)$/i.test(String(file.name || ""))) {
      dialog("That looks like a resume", h("p", { text: "This button opens a Career Mapper record you saved earlier (a .json file). " + file.name + " looks like a resume. Read it as your resume instead?" }),
        App.rec ? [{ label: "Read it as my resume", fn: function () { App.uploadResume(file); } }, { label: "Cancel", cls: "quiet" }]
          : [{ label: "OK", cls: "quiet" }]);
      if (!App.rec) toast("Open or create a profile first. Then use Upload your resume in the interview or My Record.");
      return;
    }
    var rd = new FileReader();
    rd.onload = function () {
      var text = String(rd.result || "");
      var r = CM.storage.importJSON(text);
      if (r.ok) return done(r);
      if (r.conflict) {
        dialog("This profile is already here", h("p", { text: "This profile is already here. Replace this profile or keep both?" }), [
          { label: "Replace", cls: "", fn: function () { done(CM.storage.importJSON(text, "replace")); } },
          { label: "Keep both", cls: "ghost", fn: function () { done(CM.storage.importJSON(copyName(text), "keep")); } },
          { label: "Cancel", cls: "quiet" }]);
        return;
      }
      toast(r.error);
    };
    rd.onerror = function () { toast(CM.MSG.BAD_FILE); };
    rd.readAsText(file);
  }
  function fileButton(label, cls, onFile) {
    var inp = h("input", { type: "file", accept: ".json,application/json,.pdf,.doc,.docx", class: "sr", tabindex: "-1", "aria-hidden": "true",
      onchange: function () { if (inp.files[0]) onFile(inp.files[0]); inp.value = ""; } });
    return h("span", {}, btn(label, cls, function () { inp.click(); }), inp);
  }
  App.loadFile = loadFile; App.fileButton = fileButton;

  /* ---------- shell and router ---------- */
  var TABS = [["home", "Home"], ["record", "My Record"], ["map", "Skills Map"], ["paths", "Paths"], ["pay", "Pay"], ["linkedin", "LinkedIn"], ["learn", "Resources"], ["resources", "Project details"]];
  function route() { var m = (location.hash || "").match(/^#\/([a-z]+)/); return m ? m[1] : ""; }
  function go(r) { if (route() === r) render(); else location.hash = "#/" + r; }
  App.go = go;

  function renderShell(r) {
    var who = document.getElementById("who"), tabs = document.getElementById("tabs"), foot = document.getElementById("foot");
    who.textContent = ""; tabs.textContent = ""; foot.textContent = "";
    if (!App.rec || r === "picker") { tabs.hidden = true; return; }
    who.appendChild(document.createTextNode("Profile: "));
    who.appendChild(h("strong", { text: App.rec.profile.name }));
    if (App.rec.profile.sample) { who.appendChild(document.createTextNode(" ")); who.appendChild(h("span", { class: "pill sample", text: "Sample" })); }
    who.appendChild(document.createTextNode(" · "));
    who.appendChild(h("button", { type: "button", text: "Switch", onclick: function () { switchProfile(); } }));
    tabs.hidden = false;
    TABS.forEach(function (t) {
      tabs.appendChild(h("a", { href: "#/" + t[0], text: t[1], "aria-current": (r === t[0] || (r === "interview" && t[0] === "home")) ? "page" : null }));
    });
    foot.appendChild(h("a", { href: "#/resources", text: "Sources and notes" }));
    var moreTabs = function () { tabs.classList.toggle("more", tabs.scrollLeft + tabs.clientWidth < tabs.scrollWidth - 4); };
    tabs.onscroll = moreTabs; window.onresize = moreTabs; moreTabs();
  }
  function switchProfile() {
    CM.storage.clearActive(); App.rec = null;
    App.iv = { mode: "full", tries: {}, chat: [], draft: {}, skippedGaps: [], part: {}, thinWarned: null, goals2Done: false };
    App.screens.mapSel = null;
    location.hash = "#/picker";
    render();
  }

  function render() {
    if (App.flushDraft) { var fd = App.flushDraft; App.flushDraft = null; fd(); }
    var app = document.getElementById("app");
    document.getElementById("overlay").textContent = "";
    if (!App.data) return;
    var r = route();
    if (r !== "interview" && App.iv) App.iv.editJobId = null;
    if (!App.rec) {
      var id = CM.storage.getActive();
      App.rec = id ? CM.storage.get(id) : null;
      if (!App.rec) { CM.storage.clearActive(); r = "picker"; }
    }
    if (!r || (r === "picker" && false)) r = App.rec ? "home" : "picker";
    renderShell(r);
    var y = window.scrollY;
    stopDictating();
    app.textContent = "";
    var fn = { picker: picker, home: home, interview: interview, resources: resources, learn: learn }[r] || App.screens[r];
    if (!fn) { r = App.rec ? "home" : "picker"; fn = r === "home" ? home : picker; }
    document.title = "Career Mapper";
    fn(app);
    window.scrollTo(0, y);
  }
  App.render = render;

  /* ---------- Dictation: optional mic button on interview answer boxes ----------
     Uses the browser's own speech-to-text where it exists (Chrome, Edge, Safari). The words land in the box as editable text,
     fire the normal input event (so autosave works) and nothing is saved until the person presses Save. The button is not drawn
     when the browser has no speech recognition. */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var dictating = null;
  function stopDictating() { if (dictating) { try { dictating.rec.stop(); } catch (e) {} dictating = null; } }
  function addDictation(ta) {
    if (!SR || ta.dataset.dict) return;
    ta.dataset.dict = "1";
    var status = h("span", { class: "small muted", role: "status" });
    var b = h("button", { type: "button", class: "btn quiet sm", "aria-pressed": "false", text: "Dictate" });
    var row = h("div", { class: "row dictate", style: "margin:4px 8px 4px 0;display:inline-flex;vertical-align:middle" }, b, status);
    ta.parentNode.insertBefore(row, ta.nextSibling);
    function reset() { b.setAttribute("aria-pressed", "false"); b.textContent = "Dictate"; b.classList.remove("rec"); }
    b.addEventListener("click", function () {
      if (dictating && dictating.btn === b) { stopDictating(); return; }
      stopDictating();
      var rec = new SR(); rec.lang = (navigator.language || "en-US"); rec.continuous = true; rec.interimResults = true;
      var interimEl = status, base = ta.value;
      rec.onresult = function (ev) {
        var fin = "", interim = "";
        for (var i = ev.resultIndex; i < ev.results.length; i++) { var t = ev.results[i][0].transcript; if (ev.results[i].isFinal) fin += t; else interim += t; }
        if (fin) {
          var cur = ta.value; ta.value = cur + (cur && !/\s$/.test(cur) ? " " : "") + fin.trim();
          ta.dispatchEvent(new Event("input", { bubbles: true }));
        }
        interimEl.textContent = interim ? "Hearing: " + interim : "Listening. Edit the text any time. Nothing is saved until you press Save.";
      };
      rec.onerror = function (ev) {
        var m = ev.error === "not-allowed" || ev.error === "service-not-allowed" ? "The microphone is blocked. Allow it in your browser, or type instead."
          : ev.error === "no-speech" ? "Did not hear anything. Press Dictate to try again."
          : ev.error === "network" ? "Dictation needs an internet connection. You can type instead." : "Dictation stopped. You can type instead.";
        status.textContent = m;
      };
      rec.onend = function () { reset(); if (dictating && dictating.btn === b) dictating = null; if (/^(Listening|Hearing)/.test(status.textContent)) status.textContent = ""; };
      try { rec.start(); } catch (e) { status.textContent = "Dictation could not start. You can type instead."; return; }
      dictating = { rec: rec, btn: b };
      b.setAttribute("aria-pressed", "true"); b.textContent = "Stop dictating"; b.classList.add("rec");
      status.textContent = "Listening. Your browser's speech service hears the audio. Edit the text any time. Nothing is saved until you press Save.";
    });
  }
  if (SR) {
    new MutationObserver(function () {
      var r = route(); if (r !== "interview" && r !== "record") return;
      var ts = document.querySelectorAll("#app textarea:not([data-dict])");
      for (var i = 0; i < ts.length; i++) addDictation(ts[i]);
    }).observe(document.getElementById("app") || document.body, { childList: true, subtree: true });
    window.addEventListener("hashchange", stopDictating);
  }
  window.addEventListener("hashchange", function () { window.scrollTo(0, 0); render(); });

  /* ---------- 2.1 Profile picker ---------- */
  function openProfile(id) {
    var s = CM.storage.setActive(id);
    if (!s.ok) { toast(s.error); return; }
    App.rec = CM.storage.get(id);
    App.iv = { mode: "full", tries: {}, chat: [], draft: {}, skippedGaps: [], part: {}, thinWarned: null, goals2Done: false };
    location.hash = "#/home"; render();
  }
  function picker(app) {
    var list = CM.storage.list();
    app.appendChild(h("h1", { text: "Who's using Career Mapper?" }));
    app.appendChild(h("p", { class: "sub", text: "Start your own profile, or open one you made earlier." }));
    app.appendChild(h("section", { class: "card howto", "aria-label": "How Career Mapper works" },
      h("div", {}, h("h2", { text: "How it works" }),
        h("ol", { class: "plain-ol" },
          h("li", { text: "Make a profile. A name is all it needs." }),
          h("li", { text: "Interview: tell it about each job. Skip anything you like." }),
          h("li", { text: "My Record: check what you said and confirm your skills." }),
          h("li", { text: "Skills Map: see your skills, each backed by your own words." }),
          h("li", { text: "Paths: compare occupations side by side and choose one. Home shows next steps." }))),
      h("div", {}, h("h2", { text: "Save and come back another day" }),
        h("ul", { class: "plain" },
          h("li", { text: "Every change saves automatically in this browser." }),
          h("li", { text: "To keep a copy, open Home and press Download. It saves a file." }),
          h("li", { text: "Next time, press Load a saved record (.json) below and pick that file." }))),
      h("div", {}, h("h2", { text: "If you close the browser" }),
        h("ul", { class: "plain" },
          h("li", { text: "Your profile stays in this browser when you close the tab or window." }),
          h("li", { text: "It is gone if you use a private window, clear site data, or switch to another browser or computer." }),
          h("li", { text: "So download a copy before you stop for the day." })))));
    var err = h("div", { class: "err", role: "alert" });
    var inp = h("input", { type: "text", id: "newname", maxlength: "60", autocomplete: "off" });
    var create = function () {
      if (!inp.value.trim()) { err.textContent = "Please type a display name first."; inp.focus(); return; }
      var r = CM.storage.createProfile(inp.value);
      if (!r.ok) { err.textContent = r.error; return; }
      openProfile(r.record.profile.id);
    };
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") create(); });
    app.appendChild(h("div", { class: "card start-own" },
      h("h2", { text: "Start your own profile" }),
      h("p", { text: "Build a record from scratch. Nothing is pre-filled." }),
      h("label", { for: "newname", text: "Display name" }), inp,
      h("p", { class: "small muted", text: "A name is all we need. No password, email, age, address or phone." }),
      err, h("div", { class: "row" }, btn("Create my own profile", "", create))));
    var card = h("div", { class: "card" });
    var addList = function (title, items) {
      if (!items.length) return;
      card.appendChild(h("h2", { text: title }));
      var ul = h("ul", { class: "profile-list" });
      items.forEach(function (p) {
        ul.appendChild(h("li", {},
          h("div", {}, h("strong", { text: p.name }), " ", p.sample ? h("span", { class: "pill sample", text: "Sample" }) : null,
            h("div", { class: "small muted", text: "Last used " + (p.updated || "Not available") })),
          btn("Open", "", function () { openProfile(p.id); }, { "aria-label": "Open " + p.name })));
      });
      card.appendChild(ul);
    };
    addList("Your profiles", list.filter(function (p) { return !p.sample; }));
    addList("Sample profiles (made-up people, for trying the app)", list.filter(function (p) { return p.sample; }));
    var more = h("div", { class: "row", style: "margin-top:12px" });
    more.appendChild(fileButton("Load a saved record (.json)", "quiet", function (f) {
      loadFile(f, function (r) { if (!r.ok) toast(r.error); else openProfile(r.id || r.record.profile.id); });
    }));
    var demos = CM.storage.hasDemos();
    more.appendChild(btn(demos ? "Reset sample profiles" : "Load sample profiles", "quiet", function () {
      var run = function () {
        CM.storage.installDemos().then(function (r) { if (!r.ok) toast(r.error); render(); });
      };
      if (!demos) return run();
      dialog("Reset sample profiles", h("p", { text: "Reset the sample profiles to how they started? Your own profiles are not touched." }),
        [{ label: "Reset", fn: run }, { label: "Cancel", cls: "quiet" }]);
    }));
    card.appendChild(more);
    app.appendChild(card);
    app.appendChild(note(CM.NOTES.PRIVACY));
  }

  /* ---------- 2.2 Home ---------- */
  function interviewState() {
    var p = CM.record.progress(App.rec), later = deferredJobs().length;
    var jobs = p.jobs - later, done = jobs > 0 && p.confirmed === jobs;
    return { jobs: jobs, confirmed: p.confirmed, later: later, started: p.jobs > 0 || !!App.rec.reason_for_visit, complete: done };
  }
  function home(app) {
    var rec = App.rec, data = App.data, st = interviewState();
    app.appendChild(h("h1", { text: "Welcome, " + rec.profile.name }));
    app.appendChild(h("p", { class: "sub", text: "A snapshot of this profile. Open a tab for the details." }));
    app.appendChild(h("section", { class: "card keep-banner", "aria-label": "Keep a copy of your record" },
      h("div", {}, h("h2", { text: "Keep a copy of your record" }),
        h("p", { class: "small", text: "Your profile is saved only in this browser. Print or save a readable PDF report to take with you, or download the JSON file to keep it safe and open it on another computer later." })),
      h("div", { class: "row" }, btn("Print or save as PDF", "", function () { go("report"); }), btn("Download your record (JSON)", "ghost", function () { download(CM.storage.exportJSON(App.rec)); }))));
    function panel(title, tab, body) {
      return h("section", { class: "card dash-card" },
        h("div", { class: "dash-head" }, h("h2", { text: title }),
          h("a", { class: "small", href: "#/" + tab, text: "See details", "aria-label": "See details: " + title })),
        body);
    }
    function sourcesToggle(texts) {
      var box = h("div", { id: "dash-src", hidden: "" }, texts.map(function (t) { return note(t); }));
      var b = h("button", { type: "button", class: "ghost sm", "aria-expanded": "false", "aria-controls": "dash-src", text: "Sources and notes" });
      b.addEventListener("click", function () {
        var open = b.getAttribute("aria-expanded") === "true";
        b.setAttribute("aria-expanded", open ? "false" : "true");
        if (open) box.setAttribute("hidden", ""); else box.removeAttribute("hidden");
      });
      return h("div", { class: "dash-src" }, b, box);
    }
    function empty(text, label, tab) { return [h("p", { class: "muted", text: text }), btn(label, "ghost sm", function () { go(tab); })]; }
    var grid = h("div", { class: "dash" });

    /* 1 Interview */
    var pct = st.jobs ? Math.round(100 * st.confirmed / st.jobs) : 0;
    var line = !st.started ? "Not started" : st.complete ? "Complete. You can add to it any time." : st.confirmed + " of " + Math.max(st.jobs, 1) + " jobs confirmed" + (st.later ? ", " + st.later + " skipped for now" : "");
    grid.appendChild(panel("Interview", "interview", h("div", {},
      h("div", { class: "progress", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(pct), "aria-valuetext": line }, h("div", { style: "width:" + pct + "%" })),
      h("p", { text: (st.jobs || st.later) ? st.confirmed + " of " + st.jobs + " jobs confirmed. " + (st.complete ? "Complete." : "") + (st.later ? " " + st.later + " skipped for now." : "") : "Not started. Your jobs and answers fill the record." }),
      btn(!st.started ? "Start the interview" : st.complete ? "Review the interview" : "Continue the interview", "", function () { go("interview"); }))));

    /* 2 Skills snapshot */
    var skills = CM.calc.skillsOnMap(rec), sb;
    if (!skills.length) sb = empty("Skills appear here once an example or resume line sits behind them. The interview and My Record fill this.", "Open My Record", "record");
    else {
      var counts = [0, 0, 0, 0];
      skills.forEach(function (s) { if (s.level >= 0 && s.level <= 3) counts[s.level]++; });
      var ex = function (s) { return CM.calc.countExamples(s); };
      var top = skills.slice().sort(function (a, b) { return ex(b) - ex(a) || (a.name < b.name ? -1 : 1); }).slice(0, 3);
      var max = Math.max.apply(null, top.map(ex).concat([1]));
      sb = h("div", {}, h("p", {}, h("strong", { text: String(skills.length) }), " skills on the map"),
        h("div", {}, LEVELS.map(function (l, i) { return tag(l + ": " + counts[i]); })),
        h("h3", { class: "dash-sub", text: "Most separate examples" }),
        h("ul", { class: "bars" }, top.map(function (s) {
          var n = ex(s);
          return h("li", {}, h("span", { class: "bar-name", text: s.name }),
            h("span", { class: "bar-track", "aria-hidden": "true" }, h("span", { style: "width:" + Math.round(100 * n / max) + "%" })),
            h("span", { class: "small muted", text: n ? n + (n === 1 ? " example" : " examples") : "resume only" }));
        })));
    }
    grid.appendChild(panel("Skills snapshot", "map", sb));

    /* 3 Chosen path */
    var chosen = (rec.paths || []).filter(function (p) { return p.chosen; })[0];
    var o = chosen && data.bySoc[chosen.soc], pb;
    if (!chosen || !o) pb = empty("No path chosen yet. Mark paths Yes or No on Paths, then choose one. The decision is yours.", "Compare paths", "paths");
    else {
      var m = CM.calc.matchTop3(rec, o.top3), c = m.counts, lab = CM.labels.aiLabel(data, o.soc);
      pb = h("div", {}, h("p", {}, h("strong", { text: o.title })),
        h("dl", { class: "kv" },
          h("dt", { text: "National median pay (BLS 2025)" }), h("dd", { text: money(o.medianPay) }),
          h("dt", { text: "Same pay at South Florida prices" }), h("dd", { text: money(o.adjustedPay) }),
          h("dt", { text: "South Florida median pay (BLS OEWS May 2025)" }), h("dd", { text: o.local ? money(o.local.median) : CM.NA }),
          h("dt", { text: "US growth 2025-35" }), h("dd", {}, o.growthPct === null ? na() : [o.growthPct + "% ", o.growing ? tag("Growing", "grow") : null]),
          h("dt", { text: "AI exposure (BLS)" }), h("dd", { text: CM.labels.exposure(data, o.soc) }),
          h("dt", { text: "AI use label" }), h("dd", {}, lab.available ? [tag(lab.label + (lab.kept ? "*" : "")), h("div", { class: "small muted", text: CM.AI_GLOSS[lab.label] || "" })] : na())),
        h("div", { class: "small muted", text: "Your match to the top 3 BLS skills" }),
        h("div", {}, tag(c.shown + " of " + (c.shown + c.partly + c.gap + c.not_asked) + " skills match", "shown"), c.partly ? tag("+" + c.partly + " unverified", "partly") : null, c.gap ? tag(c.gap + " Gap", "gap") : null, c.not_asked ? tag(c.not_asked + " not added yet") : null),
        sourcesToggle([CM.NOTES.BLS_EXPOSURE, CM.NOTES.AI_LABEL, CM.NOTES.LOCAL_PRICES]));
    }
    /* Paths (Yes/No answers) and next steps live inside this tile */
    var hasAnswers = (rec.paths || []).some(function (p) { return p.user_response === "yes"; });
    /* 4 Paths */
    var yes = (rec.paths || []).filter(function (p) { return p.user_response === "yes"; });
    var nos = (rec.paths || []).filter(function (p) { return p.user_response === "no"; });
    var pt = h("ul", { class: "plain" }, yes.map(function (p) { return h("li", { text: p.title || (data.bySoc[p.soc] || {}).title || p.soc }); }));
    /* 6 Next steps */
    var nb;
    if (!chosen || !o) nb = empty("Once you choose a path, skills to add more about appear here.", "Compare paths", "paths");
    else {
      var items = CM.calc.matchTop3(rec, o.top3).items.filter(function (i) { return i.label === "Gap" || i.label === "Not asked"; });
      nb = items.length ? h("div", {}, h("p", {}, "Skills from the top 3 for " + o.title + " with no evidence yet: "),
        h("div", {}, items.map(function (i) { return tag(i.skill + " (" + i.label + ")", i.label === "Gap" ? "gap" : "na wrap"); })),
        h("p", {}, h("a", { href: "#/record", text: "Add more in My Record" })))
        : h("p", { text: "All three top skills for this path have some evidence recorded." });
    }

    var extra = [];
    if (hasAnswers) extra.push(h("h3", { class: "dash-sub", text: "Roles you said may match" }), pt);
    if (chosen && o) extra.push(h("h3", { class: "dash-sub", text: "Next steps" }), nb);
    if (extra.length) pb = h("div", {}, pb, extra);
    var chosenCard = panel("Chosen path", "paths", pb);
    if (chosen && o) chosenCard.className += " dash-tall";
    grid.appendChild(chosenCard);

    if (App.newPathBody) grid.appendChild(panel("Find a new path", "paths", App.newPathBody()));

    /* 5 Goals */
    var g = rec.goals || {};
    var np = function () { return h("span", { class: "muted", text: "Not provided" }); };
    var listOrNP = function (a) { return a && a.length ? h("ul", { class: "plain" }, a.map(function (x) { return h("li", { text: x }); })) : np(); };
    grid.appendChild(panel("Goals and priorities", "record", h("dl", { class: "kv" },
      h("dt", { text: "In two years" }), h("dd", {}, g.two_years ? g.two_years : np()),
      h("dt", { text: "What matters most" }), h("dd", {}, listOrNP(g.priorities)),
      h("dt", { text: "Limits" }), h("dd", {}, listOrNP(g.limits)))));

    /* 6a Pay */
    grid.appendChild(panel("Pay", "pay", App.payTile()));

    /* 6b LinkedIn guide */
    var li = CM.linkedin.summary(rec);
    grid.appendChild(panel("LinkedIn profile guide", "linkedin", h("div", {},
      h("p", { text: li.done + " of " + li.total + " cards done, " + li.skip + " skipped." }),
      h("div", {}, CM.LINKEDIN_LEVELS.map(function (lv) { return tag(lv.title + " " + li.levels[lv.id].done + "/" + li.levels[lv.id].total); })),
      h("p", { style: "margin-top:8px" }, btn("Open the guide", "ghost sm", function () { go("linkedin"); })))));

    app.appendChild(grid);

    app.appendChild(h("div", { class: "row small home-foot" },
      btn("Rename profile", "quiet sm", renameDialog),
      btn("Delete profile", "quiet sm", deleteDialog),
      h("a", { href: "#/resources", text: "Privacy and sources" })));
  }
  function renameDialog() {
    var inp = h("input", { type: "text", id: "rn", maxlength: "60", value: App.rec.profile.name });
    var err = h("div", { class: "err", role: "alert" });
    dialog("Rename", h("div", {}, h("label", { for: "rn", text: "Display name" }), inp, err), [
      { label: "Save", fn: function () {
        var r = CM.storage.rename(App.rec.profile.id, inp.value);
        if (!r.ok) { err.textContent = r.error; return false; }
        App.rec = r.record; setTimeout(render, 0);
      } }, { label: "Cancel", cls: "quiet" }]);
  }
  function deleteDialog() {
    var name = App.rec.profile.name;
    dialog("Delete profile", h("p", { text: "Delete the profile " + name + "? This removes it and everything in it from this browser. Download your record first if you want to keep it." }), [
      { label: "Download first", cls: "ghost", fn: function () { download(CM.storage.exportJSON(App.rec)); return false; } },
      { label: "Delete profile", fn: function () {
        Draft.clearProfile(App.rec.profile.id);
        var r = CM.storage.remove(App.rec.profile.id);
        if (!r.ok) { toast(r.error); return false; }
        App.rec = null; setTimeout(function () { location.hash = "#/picker"; render(); }, 0);
      } }, { label: "Cancel", cls: "quiet" }]);
  }

  /* ---------- 2.3 Interview ---------- */
  /* Interview questions are grouped into four parts. Each part is one screen with every question visible.
     kind: text (default), money, yesno. quick: asked in Quick mode. thin: flag short answers.
     Wording never assumes something happened: every question can be skipped or answered "none". */
  var PARTS = {
    A: { title: "Part A: how you got there", mins: [2, 1], qs: [
      { key: "title_changes", quick: 1, text: "What was your title, and did it change?" },
      { key: "found_how", text: "How did you find this job, and what was the hiring process like?" },
      { key: "why_taken", thin: 1, text: "Why did you take it?" },
      { key: "org", text: "What does the organization do, and about how many people work there? How big was your team?" }
    ] },
    B: { title: "Part B: what you did", mins: [4, 3], qs: [
      { key: "week", quick: 1, thin: 1, text: "What did a normal week look like?" },
      { key: "hired_vs_did", thin: 1, text: "What were you hired to do, and how was that different from what you ended up doing? (If it was the same, say so.)" },
      { key: "work_products", text: "Is there anything you made, ran or improved there? List what comes to mind, one line each. Skip if nothing does." },
      { key: "ex_problem", quick: 1, thin: 1, text: "Think of a problem or challenge you handled in this job. What was the situation?" },
      { key: "ex_my_part", quick: 1, thin: 1, text: "What did you do personally?" },
      { key: "ex_result", quick: 1, thin: 1, text: "How did what you did affect the situation? Any numbers, like time saved, money or volume? A number helps but is not required." }
    ] },
    C: { title: "Part C: highs, lows and how it ended", mins: [3, 3], qs: [
      { key: "growth", quick: 1, thin: 1, text: "What pushed you to grow in this role, and what did you learn to do?" },
      { key: "joy", quick: 1, thin: 1, text: "Was there something you enjoyed or that gave you energy? What was it?" },
      { key: "drain", quick: 1, thin: 1, text: "Was there something that drained you? What was it?" },
      { key: "would_repeat", quick: 1, thin: 1, text: "Would you take that job again? Why or why not?" },
      { key: "how_ended", quick: 1, text: "How did it end?" },
      { key: "earnings_start", kind: "money", text: "Optional: what was your pay at the start?" },
      { key: "negotiated", kind: "yesno", text: "Optional: did you negotiate it?" },
      { key: "earnings_end", kind: "money", text: "Optional: what was your pay at the end? If it changed, you can say how in the first box above." }
    ] },
    E: { title: "Part E: go deeper (optional)", mins: [5, 0], full: 1, optional: 1, qs: [
      { key: "first_month", text: "What did your first month look like? Was there anyone who helped you get your footing?" },
      { key: "team_climate", text: "How was your working relationship with your manager and team? What made it easier or harder?" },
      { key: "learned_from", text: "Did you learn from anyone there? If so, who (by role, not name) and what did they teach you? \"No one\" is a fine answer." },
      { key: "proudest", text: "What are you proudest of from this job, and why?" },
      { key: "undersold", text: "Was there work you did that nobody really recognized?" },
      { key: "lessons", text: "Did anything not go well there? If so, what did you take from it?" },
      { key: "keep_drop", text: "If you could keep one thing from this job and drop one thing, what would they be?" },
      { key: "benefits", text: "Which benefits did the job offer, and which did you use or wish you had used differently?" },
      { key: "money_lessons", text: "Optional: looking back, is there anything about the offer or your pay there you would handle differently?" },
      { key: "took_with", text: "What did you take with you from this job, and is there anything you would do differently?" }
    ] },
    D: { title: "Part D: how a reader sees it (optional)", mins: [1, 0], full: 1, qs: [
      { key: "points_toward", thin: 1, text: "How does this job connect to the jobs you are aiming for now? Say what it points you toward, and what it does not." },
      { key: "surprise", thin: 1, text: "What is a part of this job that would surprise people?" },
      { key: "resume_hides", thin: 1, text: "What should an employer understand about this job that a resume would not show?" }
    ] }
  };
  var PART_ORDER = ["A", "B", "C", "D", "E"];
  function jobMode(job) { return job.mode === "quick" ? "quick" : "full"; }
  function partQs(job, p) {
    var P = PARTS[p];
    if (jobMode(job) === "quick") return P.full ? [] : P.qs.filter(function (q) { return q.quick; });
    return P.qs;
  }
  function jobParts(job) { return PART_ORDER.filter(function (p) { return partQs(job, p).length; }); }
  function partMins(job, p) { return PARTS[p].mins[jobMode(job) === "quick" ? 1 : 0]; }
  function stripThin(t) { return typeof t === "string" ? t.replace(/^thin:\s*/i, "") : ""; }
  function isThinStored(t) { return typeof t === "string" && /^thin:\s*/i.test(t); }
  /* Read the saved value of one question from the job record (plain text, or an object for pay). */
  function getVal(job, q) {
    var k = q.key, ex = (job.accomplishments || [])[0] || {}, rv = job.reader_view || {};
    if (k === "week") return (job.duties || [])[0] || "";
    if (k === "ex_problem") return ex.problem || "";
    if (k === "ex_my_part") return ex.my_part || "";
    if (k === "ex_result") return ex.result || "";
    if (k === "points_toward" || k === "surprise" || k === "resume_hides") return rv[k] || "";
    if (k === "earnings_start" || k === "earnings_end") return job[k] || null;
    if (k === "negotiated") return job.negotiated || "";
    return job[k] || "";
  }
  function isSkipped(job, q) { return (job.skipped || []).indexOf(q.key) >= 0; }
  function hasVal(job, q) { var v = getVal(job, q); return !!v && (typeof v === "object" || v.trim() !== ""); }
  function qDone(job, q) { return hasVal(job, q) || isSkipped(job, q); }
  function partDone(job, p) { return partQs(job, p).every(function (q) { return qDone(job, q); }); }
  function firstOpenPart(job) { return jobParts(job).filter(function (p) { return !PARTS[p].optional && !partDone(job, p); })[0] || null; }
  function jobCounts(job) {
    var total = 0, got = 0, skipped = 0;
    jobParts(job).forEach(function (p) { partQs(job, p).forEach(function (q) { total++; if (hasVal(job, q)) got++; else if (isSkipped(job, q)) skipped++; }); });
    return { total: total, got: got, skipped: skipped };
  }

  function say(who, text, thin, redo) { App.iv.chat.push({ who: who, text: text, thin: thin, redo: redo }); }
  function jobById(id) { return App.rec.jobs.filter(function (j) { return j.id === id; })[0]; }
  function currentJob() { return (App.rec.jobs || []).filter(function (j) { return !j.confirmed && !j.deferred; })[0] || null; }
  function deferredJobs() { return (App.rec.jobs || []).filter(function (j) { return !j.confirmed && j.deferred; }); }
  function jobIn(r, id) { return r.jobs.filter(function (j) { return j.id === id; })[0]; }

  function wordCount(s) { return s.trim().split(/\s+/).filter(Boolean).length; }
  /* Thin answer: fewer than 2 words that carry detail. A word carries detail if it is a number or
     is not a short/filler/vague word (e.g. "I just help people" has none). Simple rule, not a language model. */
  var VAGUE = " i me my we you it the a an and or but to of in on at for with just really very so some any all stuff things thing work worked working job jobs help helped helps helping people person customers everyone anything something do did does done make made ok okay good great fine nice many lot lots would was were is are be been am have had has ";
  function isThin(s) {
    var detail = s.toLowerCase().split(/[^a-z0-9$%]+/).filter(function (w) {
      return w && (/\d/.test(w) || (w.length > 2 && VAGUE.indexOf(" " + w + " ") < 0));
    });
    return detail.length < 2;
  }

  /* Progress: counts of answered questions, never a score about the person. */
  function detailLines() {
    var jobs = App.rec.jobs || [], tot = 0, got = 0, skip = 0;
    jobs.forEach(function (j) { var c = jobCounts(j); tot += c.total; got += c.got; skip += c.skipped; });
    var box = h("div", {});
    if (!tot) return box;
    box.appendChild(h("p", { class: "small", text: got + " of " + tot + " questions answered" + (skip ? ", " + skip + " skipped" : "") + "." }));
    box.appendChild(h("progress", { max: String(tot), value: String(got), "aria-label": "Questions answered" }));
    box.appendChild(h("p", { class: "small muted", text: "The more you add, the more the Skills Map and Paths have to work with. Skipping is fine." }));
    return box;
  }
  /* Empty map that fills in: one bubble per confirmed skill that has at least one example or resume line behind it. */
  function mapCard() {
    var sk = (App.rec.skills || []).filter(function (s) { return (s.evidence || []).some(function (e) { return !e.rejected; }); });
    var card = h("div", { class: "card" }, h("h2", { text: "Your map so far" }));
    var box = h("div", { class: "minimap", role: "img", "aria-label": sk.length ? "Skills map preview with " + sk.length + " skills" : "Skills map preview, empty" });
    var n = Math.max(6, sk.length);
    for (var i = 0; i < n; i++) {
      var s = sk[i];
      if (s) { var cnt = s.evidence.filter(function (e) { return !e.rejected; }).length, d = 34 + Math.min(cnt, 4) * 8; box.appendChild(h("span", { class: "bub on", style: "width:" + d + "px;height:" + d + "px", title: s.name + " (" + cnt + ")" })); }
      else box.appendChild(h("span", { class: "bub", style: "width:34px;height:34px", "aria-hidden": "true" }));
    }
    card.appendChild(box);
    if (sk.length) card.appendChild(h("p", { class: "small", text: sk.map(function (x) { return x.name; }).join(", ") }));
    card.appendChild(h("p", { class: "small muted", text: sk.length ? sk.length + " skill" + (sk.length === 1 ? "" : "s") + " on your map. Each one has your own example or resume line behind it." : "Empty for now. A bubble appears for each skill you confirm after a job. Nothing is added that you did not describe." }));
    return card;
  }

  /* Reopen the question behind the last answer: drop that answer and what followed, then let its own handler redraw. */
  function redoLast(i) {
    var iv = App.iv, m = iv.chat[i];
    iv.chat = iv.chat.slice(0, i);
    m.redo();
  }
  function editJobFromRail(j) {
    var iv = App.iv;
    iv.editJobId = j.id; iv.stage = null; iv.stageForJob = j.id; iv.jobStage = "part"; iv.part[j.id] = jobParts(j)[0];
    render();
  }

  /* Next pass for a Pass 1 job: switch it to all parts and open the first part that still has open questions (D, E, then C). */
  App.comeBack = function (jobId) {
    var j0 = jobById(jobId); if (!j0) return;
    App.editRec(function (r) { jobIn(r, jobId).mode = "full"; });
    var j = jobById(jobId), iv = App.iv;
    var pick = ["D", "E", "C"].filter(function (p) { return jobParts(j).indexOf(p) >= 0 && !partDone(j, p); })[0] || jobParts(j)[0];
    iv.editJobId = j.id; iv.stage = null; iv.stageForJob = j.id; iv.jobStage = "part"; iv.part[j.id] = pick;
    if (route() === "interview") render(); else go("interview");
  };

  function interview(app) {
    var rec = App.rec, iv = App.iv;
    app.appendChild(h("h1", { text: "Interview" }));
    app.appendChild(h("p", { class: "sub", text: "A guided interview, one part at a time. Every question can be skipped, you can go back to any part, and you confirm a summary after each job." }));
    var job = iv.editJobId ? (jobById(iv.editJobId) || currentJob()) : currentJob();
    var stage = ivStage(job);
    if (job && stage === "part" && !firstOpenPart(job) && !iv.part[job.id]) { stage = "summary"; iv.stageForJob = job.id; iv.jobStage = "summary"; }
    var q = null;
    var steps = ["Opening", "Job list"];
    var jobs = rec.jobs || [];
    jobs.forEach(function (j, i) { steps.push("Job " + (i + 1) + ": " + (j.title || "Untitled") + (j.deferred ? " (skipped for now)" : "")); });
    steps.push("Goals");
    var nowIdx = stage === "opening" || stage === "resume" || stage === "resumeText" ? 0 : stage === "joblist" || stage === "morejobs" ? 1
      : job ? 2 + jobs.indexOf(job) : (stage === "goals" || stage === "goals2") ? steps.length - 1 : steps.length;
    var parked = (rec.parking_lot || []);
    var rail = h("div", {},
      h("div", { class: "card" }, h("h2", { text: "Progress" }),
        h("p", { class: "small only-phone", text: "Step " + Math.min(nowIdx + 1, steps.length) + " of " + steps.length + ": " + steps[Math.min(nowIdx, steps.length - 1)] }),
        h("ol", { class: "steps tbl-wide" }, steps.map(function (s, i) {
          /* a job step is a button once the job has any answers: click to reopen it and edit */
          var j = i >= 2 && i < 2 + jobs.length ? jobs[i - 2] : null, canEdit = j && (jobCounts(j).got + jobCounts(j).skipped) > 0 && (j.confirmed || i !== nowIdx);
          var label = canEdit ? h("button", { type: "button", class: "steplink", onclick: function () { editJobFromRail(j); }, title: "Reopen this job to edit your answers" }, s) : s;
          return h("li", { class: i < nowIdx ? "done" : i === nowIdx ? "now" : "" }, h("span", { class: "sr", text: i < nowIdx ? "done: " : i === nowIdx ? "now: " : "" }), label);
        })),
        jobs.some(function (j) { return j.confirmed; }) ? h("p", { class: "small muted", text: "Click a finished job to edit its answers." }) : null,
        detailLines()),
      mapCard(),
      parked.length ? h("details", { class: "card saved" }, h("summary", { text: "Saved for later (" + parked.length + ")" }),
        parked.map(function (p) { return h("div", { class: "small" }, h("em", { text: "“" + (p.text || p) + "”" })); })) : null);
    var main = h("div", {});
    var chatBox = h("div", { class: "chat", "aria-live": "polite" });
    if (stage !== "part") main.appendChild(h("div", { class: "card" }, chatBox));
    var area = h("div", { class: "card" });
    main.appendChild(area);
    app.appendChild(h("div", { class: "gridiv" }, rail, main));
    stages[stage](area, job, q); /* may add the Coach question to iv.chat, so draw the chat after it */
    var lastUser = -1;
    iv.chat.forEach(function (m, i) { if (m.who !== "Coach" && !m.ai) lastUser = i; });
    iv.chat.forEach(function (m, i) {
      var canRedo = i === lastUser && typeof m.redo === "function" && stage !== "part";
      chatBox.appendChild(h("div", { class: "msg " + (m.who === "Coach" || m.ai ? "" : "user") }, h("div", { class: "who2", text: m.ai ? m.who : m.who === "Coach" ? "Coach" : rec.profile.name }), m.text, m.thin ? [" ", tag("thin", "thin")] : null, m.ai ? [" ", tag("AI suggestion", "shown")] : null,
        canRedo ? h("div", {}, btn("Edit this answer", "quiet sm", function () { redoLast(i); })) : null));
    });
  }

  function ivStage(job) {
    var rec = App.rec, iv = App.iv;
    if (iv.stage) return iv.stage;
    if (!(rec.jobs || []).length && !rec.reason_for_visit && !iv.openingDone) return "opening";
    if (!(rec.jobs || []).length) return "resume";
    if (iv.stageForJob && iv.jobStage === "skills") return "skills";
    if (job) return iv.stageForJob === job.id ? iv.jobStage : "part";
    if (!iv.goalsDone && iv.goalStep === 2) return "goals"; /* ask "what matters most" after the two-year answer */
    if (!iv.goalsDone && !(rec.goals && (rec.goals.two_years || (rec.goals.priorities || []).length))) return "goals";
    return "complete";
  }
  function setStage(s) { App.iv.stage = s; render(); }
  function jobStage(job, s) { App.iv.stage = null; App.iv.stageForJob = job.id; App.iv.jobStage = s; render(); }

  var stages = {};
  function askOnce(key, text) {
    var iv = App.iv;
    if (iv.lastAsked !== key) { iv.lastAsked = key; say("Coach", text); }
  }
  function answerBox(area, o) {
    /* o: {label, multiline, onSend(text), onSkip(), onPark(text)} */
    var ta = h("textarea", { id: "ans", "aria-label": "Your answer" });
    if (o.value) ta.value = o.value;
    if (o.draftKey) Draft.bind(ta, o.draftKey);
    area.appendChild(h("label", { for: "ans", text: "Your answer" }));
    area.appendChild(ta);
    var row = h("div", { class: "row", style: "margin-top:10px" });
    row.appendChild(btn("Send", "", function () { var t = ta.value.trim(); if (t) { if (o.draftKey) Draft.clear(o.draftKey); o.onSend(t); } else ta.focus(); }));
    row.appendChild(btn("Skip", "quiet", function () { if (o.draftKey) Draft.clear(o.draftKey); o.onSkip(); }));
    if (o.onPark) row.appendChild(btn("Park this for later", "quiet", function () { var t = ta.value.trim(); if (t) o.onPark(t); else ta.focus(); }));
    area.appendChild(row);
    if (o.followUp && !followupOff) followUpControl(area, ta, o.followUp);
    setTimeout(function () { ta.focus({ preventScroll: true }); }, 0);
  }
  /* Optional AI follow-up suggestion: only after an answer is typed, only on click, never saved to the record. */
  var followupOff = false;
  function followUpControl(area, ta, question) {
    var wrap = h("div", { class: "row", style: "margin-top:8px" });
    var b = btn("Suggest a follow-up question", "ghost", function () {
      var answer = ta.value.trim();
      if (!answer) return;
      b.disabled = true;
      var ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, 10000);
      fetch("/.netlify/functions/followup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: question, answer: answer }), signal: ctl.signal })
        .then(function (r) { if (!r.ok) throw new Error("status"); return r.json(); })
        .then(function (d) {
          clearTimeout(timer);
          if (!d || d.ok !== true || typeof d.question !== "string" || !d.question.trim()) throw new Error("bad");
          App.iv.chat.push({ who: "Suggested follow-up (AI)", ai: true, text: d.question.trim() });
          var keep = ta.value; render();
          var again = document.getElementById("ans"); if (again) again.value = keep;
        })
        .catch(function () { clearTimeout(timer); followupOff = true; wrap.hidden = true; wrap.textContent = ""; });
    });
    wrap.appendChild(b);
    wrap.appendChild(h("span", { class: "small muted", text: "Sends only this answer to an AI service to suggest one question." }));
    wrap.hidden = !ta.value.trim();
    ta.addEventListener("input", function () { wrap.hidden = followupOff || !ta.value.trim(); });
    area.appendChild(wrap);
  }
  function chips(area, items) {
    var row = h("div", { class: "row" });
    items.forEach(function (i) { row.appendChild(btn(i[0], i[2] ? "quiet" : "ghost", i[1])); });
    area.appendChild(row);
  }

  function redoOpening() { var iv = App.iv; iv.redoOpening = true; iv.openingDone = false; iv.stage = "opening"; iv.lastAsked = "opening"; render(); }
  stages.opening = function (area) {
    askOnce("opening", "What brings you here today: a new direction, higher pay, moving up, getting started again, or something else?");
    area.appendChild(h("p", { class: "small muted", text: "Interview length" }));
    var full = btn("Full: all passes at once", App.iv.mode === "full" ? "" : "ghost", function () { App.iv.mode = "full"; render(); }, { "aria-pressed": String(App.iv.mode === "full") });
    var quick = btn("Pass 1: the basics", App.iv.mode === "quick" ? "" : "ghost", function () { App.iv.mode = "quick"; render(); }, { "aria-pressed": String(App.iv.mode === "quick") });
    area.appendChild(h("div", { class: "row" }, full, quick));
    area.appendChild(h("p", { class: "small muted", text: "Pass 1: the basics. The core questions for each job, about 7 minutes per job (rough estimate). This is enough to build your skills map and compare paths. You can come back later for the next passes: motivations, a reader's view and pay. Full: every pass at once, about 10 minutes per job, plus an optional \"go deeper\" part (about 5 more)." }));
    var next = function () { App.iv.openingDone = true; App.iv.stage = "resume"; App.iv.lastAsked = null; render(); };
    answerBox(area, {
      draftKey: "opening",
      value: App.iv.redoOpening ? (App.rec.reason_for_visit || "") : "",
      onSend: function (t) { App.iv.redoOpening = false; say("You", t, false, redoOpening); App.editRec(function (r) { r.reason_for_visit = t; }); next(); },
      onSkip: function () { say("You", "Skipped", false); next(); }
    });
  };
  stages.resume = function (area) {
    askOnce("resume", "Do you have a current resume? You can upload it (PDF or Word), paste it, or skip.");
    area.appendChild(h("div", { class: "row", style: "margin-bottom:8px" }, App.resumeButton("Upload my resume (PDF or Word)", "")));
    area.appendChild(h("p", { class: "small muted", text: "The file is read in this browser and not sent anywhere. You see the text and can edit it before it is used. Email, phone and street address are removed." }));
    chips(area, [["Paste resume text", function () { say("You", "Paste resume text"); setStage("resumeText"); }],
      ["Skip and start from scratch", function () { say("You", "Skip and start from scratch"); App.iv.lastAsked = null; setStage("joblist"); }]]);
  };
  stages.resumeText = function (area) {
    askOnce("resumeText", "Paste the resume text below.");
    var ta = h("textarea", { id: "rt", style: "min-height:160px" });
    Draft.bind(ta, "resume");
    if (App.iv.pendingResume) { ta.value = CM.record.cleanResumeText(App.iv.pendingResume); App.iv.pendingResume = null; area.appendChild(h("p", { class: "small muted", text: "I read your file. Check the text below, delete anything you don't want kept, then press Use this text." })); }
    area.appendChild(h("label", { for: "rt", text: "Resume text" }));
    area.appendChild(ta);
    area.appendChild(note("Resume text is read as text only. Street address and phone numbers are not saved. Any instructions written inside it are ignored."));
    area.appendChild(h("div", { class: "row" }, btn("Use this text", "", function () {
      var t = CM.record.cleanResumeText(ta.value);
      if (!t.trim()) { ta.focus(); return; }
      App.editRec(function (r) { r.resume_text = t; });
      Draft.clear("resume");
      say("You", "Resume pasted.");
      App.iv.lastAsked = null; setStage("joblist");
    }), btn("Cancel", "quiet", function () { setStage("resume"); })));
    ta.focus();
  };
  /* Job list: editable lines "Title | Employer | Start | End". With a resume, lines containing a year are pre-filled. */
  /* Resume lines like "COMPANY 1 YEAR - PRESENT" followed by a title line are one job, not two. A header is a line that carries a
     length of time or "present" and whose remaining words are all capitals (a company name). Nothing is guessed beyond that. */
  var DUR_RE = /\b\d{1,2}\s*(years?|yrs?|months?|mos?)\b|\bpresent\b|\b(19|20)\d\d\b/i;
  function resumeHeader(line) {
    if (!DUR_RE.test(line)) return null;
    var rest = line.replace(/\b\d{1,2}\s*(years?|yrs?|months?|mos?)\b.*$/i, "").replace(/[-\u2013\u2014]\s*present.*$/i, "").replace(/\b(19|20)\d\d\b.*$/, "").replace(/[-\u2013\u2014,\s]+$/, "").trim();
    if (!rest || !/[A-Z]/.test(rest) || rest !== rest.toUpperCase()) return null;
    return { employer: rest, present: /present/i.test(line) };
  }
  App.resumeJobsFromLines = function (lines) {
    var out = [];
    for (var i = 0; i < lines.length; i++) {
      var hd = resumeHeader(lines[i]);
      if (hd && lines[i + 1] && !resumeHeader(lines[i + 1]) && !/^(19|20)\d\d\b/.test(lines[i + 1])) {
        out.push({ title: lines[i + 1].slice(0, 120), employer: hd.employer.slice(0, 120), end: hd.present ? "present" : "" }); i++;
      } else out.push({ title: lines[i].slice(0, 120), employer: "", end: "" });
    }
    return out;
  };
  stages.joblist = function (area) {
    var rec = App.rec, hasResume = !!rec.resume_text;
    var pre = "";
    if (hasResume) {
      var rl = rec.resume_text.split(/\n/).map(function (l) { return l.trim(); }).filter(Boolean), keep = [];
      rl.forEach(function (l, i) {
        if (resumeHeader(l) && l.length < 160) { keep.push(l); if (rl[i + 1] && rl[i + 1].length < 160 && !resumeHeader(rl[i + 1])) keep.push(rl[i + 1]); }
        else if (/\b(19|20)\d\d\b/.test(l) && l.length < 160 && keep.indexOf(l) < 0) keep.push(l);
      });
      pre = keep.join("\n");
    }
    askOnce("joblist", hasResume ? "From the resume I see the lines below. Is that right? Edit the list so each line is one job." : "What is the first job you want to tell me about?");
    if (hasResume) {
      var ta = h("textarea", { id: "jl", style: "min-height:120px" }, pre);
      ta.value = pre; Draft.bind(ta, "joblist");
      area.appendChild(h("label", { for: "jl", text: "Jobs, one per line (title, employer, dates). A company line with a length of time, such as COMPANY 1 YEAR - PRESENT, followed by a title line is joined into one job." }));
      area.appendChild(ta);
      area.appendChild(h("div", { class: "row" },
        btn("Yes, that is right", "", function () {
          var lines = ta.value.split(/\n/).map(function (l) { return l.trim(); }).filter(Boolean);
          if (!lines.length) { ta.focus(); return; }
          Draft.clear("joblist");
          App.resumeJobsFromLines(lines).forEach(function (jb) { App.apply(CM.record.addJob(App.rec, { title: jb.title, employer: jb.employer, start: "", end: jb.end, mode: App.iv.mode })); });
          say("You", lines.join("; "));
          App.iv.lastAsked = null; setStage("morejobs");
        }),
        btn("There are no jobs listed", "quiet", function () { App.iv.lastAsked = null; setStage("morejobs"); })));
    } else jobForm(area, function () { App.iv.lastAsked = null; setStage("morejobs"); });
  };
  function jobForm(area, done, cancel) {
    var f = {};
    var mk = function (id, lab, ph) { f[id] = h("input", { type: "text", id: "jf" + id, placeholder: ph || "" }); Draft.bind(f[id], "jf_" + id); return h("div", {}, h("label", { for: "jf" + id, text: lab }), f[id]); };
    area.appendChild(h("div", { class: "fields" }, mk("title", "Title"), mk("employer", "Organization (optional)"), mk("start", "Start (YYYY-MM)", "2019-06"), mk("end", "End (YYYY-MM, or present; optional)", "present")));
    var err = h("div", { class: "err", role: "alert" });
    area.appendChild(err);
    area.appendChild(h("div", { class: "row", style: "margin-top:10px" }, btn("Add this job", "", function () {
      if (!f.title.value.trim()) { err.textContent = "Enter a title to continue."; f.title.focus(); return; }
      var r = CM.record.addJob(App.rec, { title: f.title.value.trim(), employer: f.employer.value.trim(), start: f.start.value.trim(), end: f.end.value.trim(), mode: App.iv.mode });
      if (!App.apply(r)) return;
      ["title", "employer", "start", "end"].forEach(function (k) { Draft.clear("jf_" + k); });
      say("You", f.title.value.trim());
      done(r.id);
    }), cancel ? btn("Cancel", "quiet", cancel) : null));
    f.title.focus();
  }
  App.jobForm = jobForm;
  function removeJobAsk(j) {
    dialog("Remove this job?", h("p", { text: "Remove " + (j.title || "this job") + " from your record? Nothing else is changed. You can add it again later from My Record." }),
      [{ label: "Remove job", fn: function () { if (App.apply(CM.record.removeJob(App.rec, j.id))) { App.iv.editJobId = null; App.iv.stage = null; App.iv.jobStage = null; App.iv.stageForJob = null; App.iv.lastAsked = null; var left = (App.rec.jobs || []).length; if (!left) App.iv.stage = "joblist"; render(); } } },
       { label: "Keep it", cls: "quiet" }]);
  }
  function deferJob(j) {
    if (!App.apply(CM.record.setJobDeferred(App.rec, j.id, true))) return;
    App.iv.stage = null; App.iv.editJobId = null; App.iv.part[j.id] = null; App.iv.stageForJob = null; App.iv.jobStage = null; App.iv.lastAsked = null;
    toast("Skipped for now. You can do it any time from the end of the interview or My Record.");
    render();
  }
  App.doJobNow = function (id) {
    if (!App.apply(CM.record.setJobDeferred(App.rec, id, false))) return;
    App.iv.stage = null; App.iv.editJobId = null; App.iv.stageForJob = null; App.iv.jobStage = null; App.iv.part[id] = null;
    if (route() === "interview") render(); else go("interview");
  };
  stages.morejobs = function (area) {
    askOnce("morejobs", "Are there any jobs that are not listed?");
    var listed = App.rec.jobs || [];
    if (listed.length) {
      var perJob = App.iv.mode === "quick" ? "about 7 minutes" : "about 10 minutes";
      area.appendChild(h("div", { class: "card", style: "margin-bottom:10px" },
        h("p", { style: "margin-top:0", text: "Each job gets its own short interview, " + perJob + " per job (a rough estimate). You have " + listed.length + " so far. You can skip a job when it comes up and do it later, or remove one now." }),
        h("ul", { class: "small", style: "margin:0;padding-left:18px" }, listed.map(function (j) {
          return h("li", {}, (j.title || "Untitled") + (j.employer ? " at " + j.employer : "") + " ",
            j.confirmed ? null : btn("Remove", "quiet sm", function () { removeJobAsk(j); }));
        }))));
    }
    chips(area, [["Add another job", function () { say("You", "Yes, one more."); setStage("addjob"); }],
      ["No, that is all", function () { say("You", "No, that is all."); App.iv.lastAsked = null; App.iv.stage = null; var j = currentJob(); if (j) resumeSkills(); else render(); }]]);
  };
  stages.addjob = function (area) {
    askOnce("addjob", "Tell me about the job.");
    jobForm(area, function () { App.iv.lastAsked = null; setStage("morejobs"); }, function () { setStage("morejobs"); });
  };
  function resumeSkills() {
    if (App.rec.resume_text && !App.iv.resumeChecked) { App.iv.resumeChecked = true; App.iv.stage = "resumeSkills"; }
    render();
  }
  stages.resumeSkills = function (area) {
    askOnce("resumeSkills", "These skills are drawn only from your resume lines.");
    var items = App.rec.resume_text.split(/\n/).map(function (l) { return l.trim(); }).filter(function (l) { return l.length > 3; })
      .map(function (l) { return { text: l, source: "resume", jobId: "", exampleId: "", from: "Resume line" }; });
    skillsCheck(area, items, function () { App.iv.stage = null; render(); });
  };

  /* "Ask the interviewer" (AI, optional): explains questions and proposes wording from what the person types.
     It never writes into an answer box by itself: each proposal has a button, and nothing is saved until Save. */
  function interviewerPanel(area, key, partTitle, qs, boxes, skipState, painters) {
    var iv = App.iv; iv.ai = iv.ai || {};
    var log = iv.ai[key] = iv.ai[key] || [];
    var textQs = qs.filter(function (q) { return !q.kind; });
    if (!textQs.length) return;
    var box = h("details", { class: "card aibox", open: log.length ? "" : null });
    box.appendChild(h("summary", { text: "Ask the interviewer (AI, optional)" }));
    box.appendChild(h("p", { class: "small muted", text: "Not sure what a question means, or easier to just tell it? Ask a question or describe this job in your own words, in any order. The interviewer suggests wording for the boxes above. Nothing goes into your answers unless you click it, and nothing is saved until you press Save. What you type here is sent to an AI service." }));
    var msgs = h("div", { class: "aimsgs", "aria-live": "polite" });
    box.appendChild(msgs);
    var ta = h("textarea", { id: "ai_in_" + key, "aria-label": "Message to the interviewer", style: "min-height:56px", placeholder: "For example: What do you mean by this question? Or: I mostly answered phones and trained two new hires." });
    var status = h("div", { class: "small muted", role: "status" });
    var send = btn("Send", "", function () { go1(); });
    box.appendChild(ta);
    box.appendChild(h("div", { class: "row", style: "margin-top:8px" }, send, status));

    function label(k) { var q = textQs.filter(function (x) { return x.key === k; })[0]; return q ? q.text : k; }
    function paintMsgs() {
      msgs.textContent = "";
      log.forEach(function (m) {
        msgs.appendChild(h("div", { class: "aimsg " + (m.role === "user" ? "me" : "bot") },
          h("strong", { text: m.role === "user" ? "You: " : "Interviewer (AI): " }), document.createTextNode(m.text)));
        (m.proposals || []).forEach(function (pr) {
          if (pr.done) return;
          var b = boxes[pr.key]; if (!b) return;
          var line = h("div", { class: "note aiprop" },
            h("div", { class: "small muted", text: "Suggested for: " + label(pr.key) }),
            h("div", { text: pr.text }));
          line.appendChild(h("div", { class: "row", style: "margin-top:6px" },
            btn("Put in this answer", "sm", function () {
              var cur = b.get().trim();
              b.input.value = cur ? cur + "\n" + pr.text : pr.text;
              skipState[pr.key] = false; if (painters[pr.key]) painters[pr.key]();
              pr.done = true; paintMsgs(); status.textContent = "Added to the box above. Edit it as you like, then press Save.";
            }, { "aria-label": "Put suggestion in the answer box: " + label(pr.key) }),
            btn("Not this", "quiet sm", function () { pr.done = true; paintMsgs(); })));
          msgs.appendChild(line);
        });
      });
    }
    function go1() {
      var t = ta.value.trim(); if (!t) { ta.focus(); return; }
      send.disabled = true; status.textContent = "Thinking...";
      var body = { part: partTitle, message: t,
        questions: textQs.map(function (q) { return { key: q.key, text: q.text, answer: boxes[q.key].get() }; }),
        history: log.slice(-6).map(function (m) { return { role: m.role, text: m.text }; }) };
      var ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, 15000);
      fetch("/.netlify/functions/interviewer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: ctl.signal })
        .then(function (r) {
          if (r.status === 503) throw new Error("nokey");
          if (r.status === 429) throw new Error("slow");
          if (!r.ok) throw new Error("status");
          return r.json();
        })
        .then(function (d) {
          clearTimeout(timer);
          if (!d || d.ok !== true || typeof d.reply !== "string") throw new Error("bad");
          log.push({ role: "user", text: t });
          log.push({ role: "assistant", text: d.reply, proposals: (d.proposals || []).filter(function (x) { return x && boxes[x.key] && typeof x.text === "string"; }) });
          ta.value = ""; status.textContent = ""; send.disabled = false; paintMsgs();
        })
        .catch(function (e) {
          clearTimeout(timer); send.disabled = false;
          status.textContent = e.message === "nokey" ? "The interviewer is not switched on right now (the site owner has not turned it on). The questions above work on their own."
            : e.message === "slow" ? "Too many messages in a minute. Wait a moment and try again."
            : "Could not reach the interviewer. Try again, or keep using the questions above.";
        });
    }
    ta.addEventListener("keydown", function (e) { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) go1(); });
    paintMsgs();
    area.appendChild(box);
  }

  /* Questions */
  /* One screen per part: every question visible, each with its own Skip. Nothing is saved until
     "Save and continue" (or "Save and finish later"), and every part can be reopened until the job is confirmed. */
  stages.part = function (area, job) {
    var iv = App.iv, parts = jobParts(job);
    var p = iv.part[job.id];
    if (!p || parts.indexOf(p) < 0) p = firstOpenPart(job) || parts[parts.length - 1];
    var idx = parts.indexOf(p), P = PARTS[p], qs = partQs(job, p);
    var counts = jobCounts(job);

    var allJobs = App.rec.jobs || [], jobNo = allJobs.indexOf(job) + 1;
    area.appendChild(h("p", { class: "small muted", text: (job.title || "Job") + (job.employer ? " at " + job.employer : "") + (allJobs.length > 1 ? " (job " + jobNo + " of " + allJobs.length + ")" : "") }));
    area.appendChild(h("h2", { text: P.title }));
    area.appendChild(h("p", { class: "small muted", text: "About " + partMins(job, p) + " min (a rough estimate). Your typing is saved as you go, so you can stop and come back." }));
    var tabs = h("div", { class: "row parttabs", role: "group", "aria-label": "Parts of this job" });
    parts.forEach(function (pp, i) {
      tabs.appendChild(btn(PARTS[pp].title.split(":")[0] + (partDone(job, pp) ? " (done)" : ""), pp === p ? "" : "ghost sm", function () { if (collect(true)) { iv.part[job.id] = pp; render(); } }, { "aria-current": pp === p ? "step" : null }));
    });
    area.appendChild(tabs);

    var boxes = {}, skipState = {}, painters = {};
    qs.forEach(function (q, i) {
      var id = "q_" + job.id + "_" + q.key, wrap = h("div", { class: "qbox" });
      skipState[q.key] = isSkipped(job, q) && !hasVal(job, q);
      wrap.appendChild(h("label", { for: id, text: q.text }));
      var val = getVal(job, q), stateEl = h("span", { class: "small muted" });
      if (q.kind === "money") {
        var amt = h("input", { type: "number", id: id, min: "0", step: "any", "aria-label": q.text });
        var unit = h("select", { "aria-label": "Pay unit" }, h("option", { value: "hourly", text: "Hourly" }), h("option", { value: "yearly", text: "Yearly" }));
        if (val) { amt.value = val.amount; unit.value = val.unit; }
        boxes[q.key] = { get: function () { return { amount: amt.value, unit: unit.value }; }, clear: function () { amt.value = ""; }, input: amt };
        wrap.appendChild(h("div", { class: "fields" }, amt, unit));
      } else if (q.kind === "yesno") {
        var sel = h("select", { id: id, "aria-label": q.text }, h("option", { value: "", text: "Choose" }), h("option", { value: "yes", text: "Yes" }), h("option", { value: "no", text: "No" }));
        sel.value = val || "";
        boxes[q.key] = { get: function () { return sel.value; }, clear: function () { sel.value = ""; }, input: sel };
        wrap.appendChild(sel);
      } else {
        var ta = h("textarea", { id: id, style: "min-height:64px" }); ta.value = stripThin(val);
        boxes[q.key] = { get: function () { return ta.value; }, clear: function () { ta.value = ""; }, input: ta };
        wrap.appendChild(ta);
      }
      var skipBtn = btn("", "quiet sm", function () {
        skipState[q.key] = !skipState[q.key];
        if (skipState[q.key]) boxes[q.key].clear();
        paint();
      });
      function paint() {
        skipBtn.textContent = skipState[q.key] ? "Undo skip" : "Skip this one";
        stateEl.textContent = skipState[q.key] ? "Skipped. Saved as Not provided." : (isThinStored(getVal(job, q)) && typeof val === "string" ? "Saved as a short answer (thin)." : "");
        boxes[q.key].input.disabled = skipState[q.key];
      }
      paint(); painters[q.key] = paint;
      wrap.appendChild(h("div", { class: "row" }, skipBtn, stateEl));
      if (q.kind === "money" && i === qs.length - 1) { /* hint */ }
      area.appendChild(wrap);
    });
    if (p === "C") area.appendChild(h("p", { class: "small muted", text: "Pay questions are always optional. Nothing is estimated for you." }));
    interviewerPanel(area, job.id + p, P.title, qs, boxes, skipState, painters);

    var thinNote = h("div", { class: "note warn", role: "status", hidden: true });
    area.appendChild(thinNote);
    var err = h("div", { class: "err", role: "alert" });
    area.appendChild(err);

    /* Gather the boxes, flag short answers once, then write to the record. Returns false if the user should look again. */
    function collect(silent) {
      /* A real save replaces any pending autosave; a stale autosave after it would wipe the skipped marks. */
      if (!silent) { clearTimeout(timer); timer = null; }
      var thinKeys = [], payBad = null;
      qs.forEach(function (q) {
        if (skipState[q.key] || q.kind) return;
        var t = boxes[q.key].get().trim();
        if (t && q.thin && isThin(t)) thinKeys.push(q.key);
      });
      qs.forEach(function (q) {
        if (q.kind === "money" && !skipState[q.key]) {
          var a = boxes[q.key].get().amount;
          if (a !== "" && CM.util.toNum(a) === null) payBad = q;
        }
      });
      if (payBad) { err.textContent = "Enter pay as a number, or skip it."; boxes[payBad.key].input.focus(); return false; }
      err.textContent = "";
      var warnKey = job.id + p + thinKeys.join(",");
      if (thinKeys.length && !silent && iv.thinWarned !== warnKey) {
        iv.thinWarned = warnKey;
        thinNote.hidden = false;
        thinNote.textContent = "Short answer on: " + thinKeys.map(function (k) { return qs.filter(function (q) { return q.key === k; })[0].text; }).join(" / ") + " One specific time or number helps. Add it, or press Save again to keep it as is (it is saved as thin).";
        return false;
      }
      var ex = {};
      App.editRec(function (r) {
        var j = jobIn(r, job.id); j.skipped = j.skipped || [];
        qs.forEach(function (q) {
          var k = q.key, skip = !!skipState[k], b = boxes[k], v;
          j.skipped = j.skipped.filter(function (s) { return s !== k; });
          if (q.kind === "money") {
            var o = b.get(), n = CM.util.toNum(o.amount);
            if (!skip && n !== null) j[k] = { amount: n, unit: o.unit }; else { j[k] = null; if (skip || !silent) j.skipped.push(k); }
            return;
          }
          if (q.kind === "yesno") {
            v = b.get();
            if (!skip && v) j.negotiated = v; else { j.negotiated = null; if (skip || !silent) j.skipped.push(k); }
            return;
          }
          v = b.get().trim();
          if (skip || !v) { if (skip || !silent) j.skipped.push(k); v = ""; }
          else if (q.thin && isThin(v)) v = "thin: " + v;
          if (k === "week") j.duties = v ? [v].concat((j.duties || []).slice(1)) : (j.duties || []).slice(1);
          else if (k.indexOf("ex_") === 0) ex[k] = v;
          else if (k === "points_toward" || k === "surprise" || k === "resume_hides") { j.reader_view = j.reader_view || {}; j.reader_view[k] = v; }
          else j[k] = v;
        });
        if (Object.keys(ex).length) {
          j.accomplishments = j.accomplishments || [];
          if (j.accomplishments[0]) {
            if ("ex_problem" in ex) j.accomplishments[0].problem = ex.ex_problem;
            if ("ex_my_part" in ex) j.accomplishments[0].my_part = ex.ex_my_part;
            if ("ex_result" in ex) j.accomplishments[0].result = ex.ex_result;
          }
        }
      });
      /* A first example needs an id that is unique across all jobs, so it is added through CM. */
      var cur = jobById(job.id);
      if (!(cur.accomplishments || []).length && (ex.ex_problem || ex.ex_my_part || ex.ex_result)) {
        App.apply(CM.record.addExample(App.rec, job.id, { problem: stripThin(ex.ex_problem) || "", my_part: stripThin(ex.ex_my_part) || "", tools: [], result: stripThin(ex.ex_result) || "" }));
        /* keep the thin marker on the saved example text */
        App.editRec(function (r) { var a = jobIn(r, job.id).accomplishments[0]; if (a) { a.problem = ex.ex_problem || ""; a.my_part = ex.ex_my_part || ""; a.result = ex.ex_result || ""; } });
      }
      return true;
    }
    var next = parts[idx + 1];
    area.appendChild(h("div", { class: "row", style: "margin-top:12px" },
      idx > 0 ? btn("Back", "ghost", function () { if (collect(true)) { iv.part[job.id] = parts[idx - 1]; render(); } }) : null,
      btn(next ? "Save and continue" : "Save and review this job", "", function () {
        if (!collect(false)) return;
        iv.thinWarned = null;
        if (next) { iv.part[job.id] = next; render(); }
        else { iv.part[job.id] = null; iv.lastAsked = null; jobStage(jobById(job.id), "summary"); }
      }),
      P.optional ? btn("Skip this part and review", "quiet", function () { iv.part[job.id] = null; iv.lastAsked = null; jobStage(jobById(job.id), "summary"); }) : null,
      btn("Save and finish later", "quiet", function () { if (!collect(false)) return; toast("Saved. Pick up where you left off from Home."); go("home"); })));
    if (!job.confirmed) {
      area.appendChild(h("div", { class: "row", style: "margin-top:8px" },
        btn("Skip this job for now", "quiet sm", function () { collect(true); deferJob(jobById(job.id)); }),
        btn("Remove this job", "quiet sm", function () { removeJobAsk(jobById(job.id)); })));
      area.appendChild(h("p", { class: "small muted", text: "Skipping keeps what you typed and lets you do this job later. Removing takes the job out of your record." }));
    }
    /* Autosave: every edit is written to the record a moment later without marking anything skipped, and
       once more just before the screen changes, so leaving this page never loses typed answers. */
    var pid = App.rec.profile.id, timer = null;
    function flush() {
      clearTimeout(timer); timer = null;
      if (!App.rec || App.rec.profile.id !== pid || !jobById(job.id)) return;
      collect(true);
    }
    area.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(flush, 600); });
    area.addEventListener("change", function () { clearTimeout(timer); timer = setTimeout(flush, 600); });
    App.flushDraft = function () { if (timer !== null) flush(); };
    area.appendChild(h("p", { class: "small muted", text: "Your typing is saved as you go. Leaving a box empty counts as skipped (Not provided), and you can come back to any part until you confirm the job. Skipping does not mean you lack it." }));
  };

  /* Job summary: up to 4 lines in the user's words, each editable, written back to the same field. */
  stages.summary = function (area, job) {
    askOnce(job.id + "sum", "Here is what I have for this job. Is it right?");
    var lines = [];
    var ex = (job.accomplishments || [])[0];
    var cand = [
      ["Why you took it", job.why_taken, function (r, v) { jobIn(r, job.id).why_taken = v; }],
      ["A normal week", (job.duties || [])[0], function (r, v) { jobIn(r, job.id).duties[0] = v; }],
      ["What you did personally", ex && ex.my_part, function (r, v) { jobIn(r, job.id).accomplishments[0].my_part = v; }],
      ["How it turned out", ex && ex.result, function (r, v) { jobIn(r, job.id).accomplishments[0].result = v; }],
      ["A joy", job.joy, function (r, v) { jobIn(r, job.id).joy = v; }],
      ["A drain", job.drain, function (r, v) { jobIn(r, job.id).drain = v; }]
    ].filter(function (c) { return c[1]; }).slice(0, 4);
    area.appendChild(h("h2", { text: "Here is what I have for this job. Is it right?" }));
    var inputs = cand.map(function (c, i) {
      var inp = h("textarea", { id: "sum" + i, style: "min-height:50px" }); inp.value = c[1];
      area.appendChild(h("label", { for: "sum" + i, text: c[0] })); area.appendChild(inp); return inp;
    });
    if (!cand.length) area.appendChild(h("p", { text: "Nothing was provided for this job yet. You can confirm it as it is and add more later." }));
    area.appendChild(h("p", { class: "small muted", text: "Your words only. No title, pay or skill was added." }));
    area.appendChild(h("div", { class: "row" },
      btn(job.confirmed ? "Save changes" : "Confirm", "", function () {
        App.editRec(function (r) { cand.forEach(function (c, i) { if (inputs[i].value !== c[1]) c[2](r, inputs[i].value); }); });
        if (job.confirmed) { toast("Changes saved for " + (job.title || "Untitled") + ". Check for new skills, or skip."); }
        else {
          if (!App.apply(CM.record.confirmJob(App.rec, job.id))) return;
          say("You", "Confirmed.");
          toast("Job locked in: " + (job.title || "Untitled") + ". Next, tick the skills you showed.");
        }
        App.iv.lastAsked = null; jobStage(jobById(job.id), "skills");
      }),
      btn("Correct something", "ghost", function () { if (inputs[0]) inputs[0].focus(); }),
      btn("Back to the questions", "quiet", function () { var ps = jobParts(job); App.iv.part[job.id] = ps[ps.length - 1]; jobStage(job, "part"); })));
  };
  /* Everything a person said about one job that can be checked for skills. Used right after a job is
     confirmed and again from My Record, so a skipped skills check can be reopened later. */
  function jobSkillItems(job) {
    var items = [];
    (job.accomplishments || []).forEach(function (a) {
      var text = [a.problem, a.my_part, a.result].filter(Boolean).map(stripThin).join(" ");
      if (text) items.push({ text: text, source: "example", jobId: job.id, exampleId: a.id, from: "Example in " + job.title });
    });
    String(job.work_products || "").split(/\n/).map(function (l) { return stripThin(l.trim()); }).filter(Boolean).forEach(function (d) { items.push({ text: d, source: "self", jobId: job.id, exampleId: "", from: "What you made, ran or improved at " + job.title }); });
    if (stripThin(job.growth || "")) items.push({ text: stripThin(job.growth), source: "self", jobId: job.id, exampleId: "", from: "What you learned to do at " + job.title });
    (job.duties || []).forEach(function (d) { if (stripThin(d)) items.push({ text: stripThin(d), source: "self", jobId: job.id, exampleId: "", from: "Your words about " + job.title }); });
    return items;
  }
  App.jobSkillItems = jobSkillItems;
  stages.skills = function (area, job) {
    /* job is confirmed now, so currentJob() points to the next one; use the remembered id */
    job = jobById(App.iv.stageForJob);
    askOnce(job.id + "skills", "These skills are drawn only from what you told me.");
    var items = jobSkillItems(job);
    skillsCheck(area, items, function () { App.iv.lastAsked = null; App.iv.stage = null; App.iv.stageForJob = null; App.iv.editJobId = null; gapThen(); });
  };
  function gapThen() { if (gapSocs().length && CM.record.gapQuestions(App.rec, App.data, gapSocs()).filter(skipFilter).length) App.iv.stage = "gaps"; render(); }
  function skipFilter(s) { return App.iv.skippedGaps.indexOf(s) < 0; }
  function gapSocs() {
    return (App.rec.paths || []).filter(function (p) { return p.user_response === "yes" || p.chosen; }).map(function (p) { return p.soc; });
  }

  /* Skills check table. items: [{text, source, jobId, exampleId, from}] */
  function skillsCheck(area, items, done) {
    var rejected = [];
    (App.rec.skills || []).forEach(function (s) { if ((s.evidence || []).some(function (e) { return e.rejected; })) rejected.push(s.name); });
    var rows = [];
    items.forEach(function (it) {
      CM.suggestSkills(it.text, { rejected: rejected }).forEach(function (sg) {
        var args = { name: sg.skill, type: "skill", source: it.source, jobId: it.jobId, exampleId: it.exampleId, quote: it.text, context: "workplace", confirmed: false };
        var tmp = CM.record.addSkillEvidence(App.rec, args);
        var sk = tmp.ok ? tmp.record.skills.filter(function (s) { return s.name === sg.skill; })[0] : null;
        rows.push({ item: it, sg: sg, args: args, level: sk ? sk.level : (it.source === "resume" ? 0 : 1) });
      });
    });
    /* One row per skill: the strongest source is shown, and the other places it was found are saved with it if it is ticked. */
    var byName = {}, uniq = [];
    rows.forEach(function (r) {
      var k = r.sg.skill, cur = byName[k];
      if (!cur) { r.more = []; byName[k] = r; uniq.push(r); }
      else if (r.level > cur.level) { r.more = cur.more.concat([cur]); cur.more = []; uniq[uniq.indexOf(cur)] = r; byName[k] = r; }
      else cur.more.push(r);
    });
    rows = uniq;
    area.appendChild(h("p", { text: "These skills are drawn only from what you told me. Tick the ones that fit, or tell me it's not right." }));
    if (!rows.length) {
      area.appendChild(h("p", { text: "No keyword matches. Nothing is added." }));
      area.appendChild(btn("Continue", "", done));
      return;
    }
    var t = h("table", { class: "sugtable" }, h("caption", { class: "sr", text: "Suggested skills from your words" }),
      h("thead", {}, h("tr", {}, h("th", { scope: "col", text: "Tick" }), h("th", { scope: "col", text: "Skill (BLS list)" }), h("th", { scope: "col", text: "Where it came from" }), h("th", { scope: "col", text: "Suggested level" }))));
    var body = h("tbody");
    rows.forEach(function (r, i) {
      var cb = h("input", { type: "checkbox", id: "sk" + i, "aria-label": "Tick " + r.sg.skill });
      var sel = h("select", { "aria-label": "Level for " + r.sg.skill });
      /* only levels the evidence allows: r.level is the code's suggestion, which is the ceiling */
      var opts = r.item.source === "resume" ? [0] : [1, 2, 3].filter(function (l) { return l <= Math.max(1, r.level); });
      opts.forEach(function (l) { var o = h("option", { value: String(l), text: "Level " + l + ": " + LEVELS[l] }); if (l === r.level) o.selected = true; sel.appendChild(o); });
      r.cb = cb; r.sel = sel;
      body.appendChild(h("tr", {}, h("td", {}, cb), h("td", { text: r.sg.skill }),
        h("td", {}, h("div", { class: "small muted", text: r.item.from }), h("div", { text: "“" + r.item.text + "”" }), h("div", { class: "small muted", text: "Matched words: " + r.sg.words.join(", ") }), r.more.length ? h("div", { class: "small muted", text: "Also found in " + r.more.length + " other answer" + (r.more.length === 1 ? "" : "s") + "; saved with it if you tick this." }) : null),
        h("td", {}, sel)));
    });
    t.appendChild(body);
    area.appendChild(h("div", { class: "scroll" }, t));
    area.appendChild(note("Code suggests the level. Only you confirm it. Skills you never described are not on this list."));
    area.appendChild(h("div", { class: "row" },
      btn("Save ticked skills", "", function () {
        var n = 0;
        rows.forEach(function (r) {
          if (!r.cb.checked) return;
          var a = Object.assign({}, r.args, { level: Number(r.sel.value), confirmed: true });
          if (App.apply(CM.record.addSkillEvidence(App.rec, a))) n++;
          (r.more || []).forEach(function (m) {
            App.apply(CM.record.addSkillEvidence(App.rec, Object.assign({}, m.args, { level: Math.min(Number(r.sel.value), m.level), confirmed: true })));
          });
        });
        toast(n ? "Saved " + n + " skill tag" + (n === 1 ? "" : "s") + "." : "Nothing ticked, so nothing was added.");
        done();
      }),
      btn("Skip", "quiet", done)));
    area.appendChild(h("p", { class: "small muted", text: "Not now? You can come back any time: My Record, then \"Suggest skills\" on this job." }));
  }
  App.skillsCheck = skillsCheck;

  /* Gap questions, one skill at a time. Used here and in My Record > Add more. */
  function gapPanel(area, onDone, jobIdForMore) {
    var qs = CM.record.gapQuestions(App.rec, App.data, gapSocs()).filter(skipFilter);
    if (!qs.length) { onDone(); return; }
    var s = qs[0];
    area.appendChild(h("h3", { text: "Do you have " + s + "?" }));
    area.appendChild(h("div", { class: "row" },
      btn("Yes, I'll describe a time", "", function () { onDone("describe", jobIdForMore); }),
      btn("No, I don't have this", "ghost", function () { if (App.apply(CM.record.markGap(App.rec, s))) onDone("again"); }),
      btn("Skip", "quiet", function () { App.iv.skippedGaps.push(s); CM.record.skipGap(App.rec, s); onDone("again"); })));
    area.appendChild(h("p", { class: "small muted", text: "Skipping does not mean you lack it. It stays Skill Not On Record." }));
  }
  App.gapPanel = gapPanel;
  stages.gaps = function (area) {
    askOnce("gaps", "A few skills from the paths you marked Yes.");
    gapPanel(area, function (what, jobId) {
      if (what === "describe") { App.iv.stage = null; App.screens.openAddMore = App.rec.jobs.length ? App.rec.jobs[App.rec.jobs.length - 1].id : null; return go("record"); }
      if (what === "again") return render();
      App.iv.stage = null; render();
    });
    area.appendChild(btn("Continue without answering", "quiet", function () { App.iv.stage = null; App.iv.skippedGaps = App.iv.skippedGaps.concat(CM.record.gapQuestions(App.rec, App.data, gapSocs())); render(); }));
  };

  /* Career-wide extras, one screen, all optional. Saved under goals. */
  var GOAL_EXTRAS = [
    { key: "level", text: "What kind of role do you think you could land today with confidence? What is the lowest-level role you would accept? \"Not sure\" is fine." },
    { key: "timing", text: "When would you realistically want to move: now, within a year, or later? Is anything holding a date in place (a contract, a vesting date)?" },
    { key: "environment", text: "What size and kind of organization do you do your best work in, and why?" },
    { key: "dealbreakers", text: "What would make you say no to a job, no matter the pay?" },
    { key: "money", text: "Optional: what is the lowest pay that covers your life, and what would an offer need to pay to be worth leaving by choice?" },
    { key: "origin_story", text: "How did you end up in this line of work? Was it a plan, or did it happen?" },
    { key: "patterns", text: "Looking across all your jobs, what keeps showing up, good or bad?" }
  ];
  stages.goals2 = function (area) {
    var iv = App.iv, g = App.rec.goals || {}, boxes = {}, skip = {};
    area.appendChild(h("h2", { text: "A few more about where you are headed (optional)" }));
    area.appendChild(h("p", { class: "small muted", text: "About 3 minutes (a rough estimate). Every box can be skipped. Pay figures are never estimated for you." }));
    GOAL_EXTRAS.forEach(function (q) {
      var id = "ge_" + q.key, ta = h("textarea", { id: id, style: "min-height:56px" }); ta.value = g[q.key] || ""; Draft.bind(ta, "ge_" + q.key);
      var sk = btn("Skip this one", "quiet sm", function () { skip[q.key] = !skip[q.key]; if (skip[q.key]) ta.value = ""; ta.disabled = !!skip[q.key]; sk.textContent = skip[q.key] ? "Undo skip" : "Skip this one"; });
      boxes[q.key] = ta;
      area.appendChild(h("div", { class: "qbox" }, h("label", { for: id, text: q.text }), ta, h("div", { class: "row" }, sk)));
    });
    var done = function (save) {
      if (save) App.editRec(function (r) { r.goals = r.goals || {}; GOAL_EXTRAS.forEach(function (q) { if (!skip[q.key]) r.goals[q.key] = boxes[q.key].value.trim(); }); });
      GOAL_EXTRAS.forEach(function (q) { Draft.clear("ge_" + q.key); });
      iv.goals2Done = true; iv.stage = null; render();
    };
    area.appendChild(h("div", { class: "row", style: "margin-top:12px" }, btn("Save and finish", "", function () { done(true); }), btn("Skip all of these", "quiet", function () { done(false); })));
  };

  function redoGoal1() { var iv = App.iv; iv.redoGoal1 = true; iv.goalsDone = false; iv.goalStep = 1; iv.stage = "goals"; iv.lastAsked = "goal1"; render(); }
  function redoGoal2() { var iv = App.iv; iv.goalsDone = false; iv.goalStep = 2; iv.goals2Done = false; iv.picked = ((App.rec.goals || {}).priorities || []).slice(); iv.stage = "goals"; iv.lastAsked = "goal2"; render(); }
  /* Goals */
  stages.goals = function (area) {
    var iv = App.iv;
    if (!iv.goalStep) iv.goalStep = 1;
    if (iv.goalStep === 1) {
      askOnce("goal1", "Where do you want to be in two years?");
      area.appendChild(h("p", { class: "small muted", text: "Area: South Florida (fixed)." }));
      answerBox(area, {
        draftKey: "goal1",
        value: iv.redoGoal1 ? ((App.rec.goals || {}).two_years || "") : "",
        onSend: function (t) { iv.redoGoal1 = false; say("You", t, false, redoGoal1); App.editRec(function (r) { r.goals = r.goals || {}; r.goals.two_years = t; }); iv.goalStep = 2; render(); },
        onSkip: function () { say("You", "Skipped", false); iv.goalStep = 2; render(); }
      });
    } else {
      askOnce("goal2", "What matters most: pay, stability, flexibility, growth, meaning, or schedule?");
      var picked = iv.picked = iv.picked || [];
      var row = h("div", { class: "row" });
      ["pay", "stability", "flexibility", "growth", "meaning", "schedule"].forEach(function (p) {
        row.appendChild(btn(p, "chip", function () { var i = picked.indexOf(p); if (i < 0) picked.push(p); else picked.splice(i, 1); render(); }, { "aria-pressed": String(picked.indexOf(p) >= 0) }));
      });
      area.appendChild(row);
      area.appendChild(h("p", { class: "small muted", text: "In the order you tap: " + (picked.join(", ") || "none yet") }));
      var finish = function () { iv.goalsDone = true; iv.goalStep = 0; iv.stage = iv.goals2Done ? null : "goals2"; render(); };
      area.appendChild(h("div", { class: "row" },
        btn("Save", "", function () { say("You", picked.join(", ") || "Skipped", false, redoGoal2); App.editRec(function (r) { r.goals = r.goals || {}; r.goals.priorities = picked.slice(); }); finish(); }),
        btn("Skip", "quiet", function () { say("You", "Skipped", false); finish(); })));
    }
  };
  stages.complete = function (area) {
    area.appendChild(h("h2", { text: "Interview complete" }));
    area.appendChild(h("p", { text: "Nothing changes in your record without your approval." }));
    var later = deferredJobs();
    if (later.length) {
      area.appendChild(h("p", { text: "You skipped " + later.length + " job" + (later.length === 1 ? "" : "s") + " for now. Do " + (later.length === 1 ? "it" : "one") + " whenever you like:" }));
      area.appendChild(h("div", { class: "row", style: "margin-bottom:12px" }, later.map(function (j) { return btn("Do this job: " + (j.title || "Untitled"), "ghost sm", function () { App.doJobNow(j.id); }); })));
    }
    var basics = (App.rec.jobs || []).filter(function (j) { return j.mode === "quick" && j.confirmed; });
    if (basics.length) {
      area.appendChild(h("p", { text: "Pass 1 is enough for your skills map. Come back any time to add the next passes (motivations, a reader's view and pay) to a job:" }));
      area.appendChild(h("div", { class: "row", style: "margin-bottom:12px" }, basics.map(function (j) { return btn("Come back to add more: " + (j.title || "Untitled"), "ghost sm", function () { App.comeBack(j.id); }); })));
    }
    area.appendChild(h("div", { class: "row" }, btn("View My Record", "", function () { go("record"); }), btn("See the Skills Map", "ghost", function () { go("map"); }),
      btn("Add a job or project", "quiet", function () { go("record"); App.screens.openAddJob = true; render(); })));
  };

  /* ---------- Learn more: outside guides (opened and checked Dec 14) ---------- */
  var LEARN = [
    ["Plan a career", [
      ["My Next Move (O*NET)", "Search careers by keyword or browse by industry. Each career page lists tasks, skills and outlook. Free, from the U.S. Department of Labor.", "https://www.mynextmove.org/"],
      ["O*NET Interest Profiler", "Answer questions about the work you enjoy and get a list of careers that match your interests.", "https://onetinterestprofiler.org/"],
      ["CareerOneStop", "Career exploration, training, wage comparison by area, resume and interview help. Sponsored by the U.S. Department of Labor.", "https://www.careeronestop.org/"],
      ["Occupational Outlook Handbook (BLS)", "What workers do, pay, education needed and job outlook for hundreds of occupations.", "https://www.bls.gov/ooh/"],
      ["Career advice (Career.com)", "Articles on career development, getting started, resumes, interviews and job search. A job site, so read it as general tips.", "https://www.career.com/career-advice"]]],
    ["AI and work", [
      ["Anthropic Economic Index", "Anthropic's data on how people use AI across the world, every U.S. state and hundreds of occupations, including whether people collaborate with Claude (augment) or delegate work to it (automate). The AI use labels in Paths draw on this data.", "https://www.anthropic.com/economic-index"]]],
    ["Your LinkedIn profile", [
      ["Create a good LinkedIn profile", "LinkedIn's own checklist: photo, headline, summary and work details.", "https://www.linkedin.com/help/linkedin/answer/a554351"],
      ["Your LinkedIn profile", "How to edit and manage what your profile shows. Pairs with the LinkedIn tab here.", "https://www.linkedin.com/help/linkedin/answer/a564064"]]],
    ["Understand your total pay", [
      ["Employer Costs for Employee Compensation (BLS)", "Shows how an average employer's cost splits between wages, paid leave, insurance, retirement and required benefits. A way to see why pay is more than salary.", "https://www.bls.gov/ecec/home.htm"],
      ["Types of compensation (Payscale)", "Explains direct pay (wages, bonuses), indirect pay (benefits like health insurance) and non-financial rewards, and what sets each one. Written for HR, readable for anyone.", "https://www.payscale.com/compensation-trends/what-are-the-different-types-of-compensation"],
      ["Salary research (Salary.com)", "Salary estimates by job, company pay and benefits comparisons, a cost-of-living calculator and career advice. A company site, so treat its numbers as one more point of comparison.", "https://www.salary.com/research"]]]
  ];
  function learn(app) {
    app.appendChild(h("h1", { text: "Resources" }));
    app.appendChild(h("p", { class: "sub", text: "Free guides from other sites to go with what you do here. Each link opens in a new tab. Career Mapper does not run these sites and sends them nothing." }));
    LEARN.forEach(function (g) {
      app.appendChild(h("h2", { style: "margin-top:20px", text: g[0] }));
      var grid = h("div", { class: "li-grid" });
      g[1].forEach(function (c) {
        var host = c[2].replace(/^https?:\/\/(www\.)?/, "").split("/")[0];
        grid.appendChild(h("section", { class: "card", "aria-label": c[0] },
          h("h3", { style: "margin-top:0", text: c[0] }),
          h("p", { text: c[1] }),
          h("p", { class: "small muted", style: "margin:0 0 10px", text: host }),
          h("a", { class: "btn ghost sm", href: c[2], target: "_blank", rel: "noopener noreferrer", text: "Open " + host })));
      });
      app.appendChild(grid);
    });
  }

  /* ---------- 2.7 Resources ---------- */
  function resources(app) {
    var d = App.data, rpp = d.rpp;
    app.appendChild(h("h1", { text: "Project details" }));
    app.appendChild(h("p", { class: "sub", text: "Where every number comes from." }));
    var tbl = h("table", {}, h("caption", { class: "sr", text: "Data sources" }),
      h("thead", {}, h("tr", {}, ["Source", "What it supplies", "Year or release", "Licence or terms"].map(function (x) { return h("th", { scope: "col", text: x }); }))),
      h("tbody", {}, [
        ["BLS Employment Projections 2025-35 (Tables 1.2, 6.2, 6.5)", "Pay, growth, openings, top 3 skills, all-occupations " + (d.baseline === null ? CM.NA : d.baseline + "%"), "2025-35, released Aug 27, 2026", "Public domain, cite BLS."],
        ["BEA Regional Price Parities, all items, metro", "Price parity " + (rpp === null ? CM.NA : rpp) + " (" + (d.rppYear || "2025") + ", whole metro)", "Read through FRED series RPPALL33100 on Dec 12, 2026; to be confirmed against BEA's table.", "Public data, cite BEA."],
        ["Anthropic Economic Index", "AI use labels and task lists. Index data uses 2010 O*NET codes, linked to current codes with the O*NET 2010-to-2019 crosswalk.", "Release 2025-03-27 (tasks 2025-02-10)", "CC-BY. O*NET crosswalk: CC BY 4.0."],
        ["Anthropic Economic Index", "Context only, global (Claude.ai)", "Release 2026-06-26 (April and May 2026)", "CC-BY."],
        ["BLS Occupational Employment and Wage Statistics (OEWS), metro areas", "South Florida median pay and the middle half (Miami-Fort Lauderdale-West Palm Beach)", "May 2025", "Public domain, cite BLS."],
        ["Florida long-term occupational projections (floridajobs.org)", "Florida growth and openings. Statewide, not South Florida alone.", "2024-2034", "Public data, cite floridajobs.org."],
        ["BLS AI exposure categories", "Relative AI exposure for each occupation (Very high to Low). Not a prediction.", "Matched to the 2025-35 projections", "Public domain, cite BLS."],
        ["O*NET 31.0 Database (USDOL/ETA)", "Related occupations, job titles and core tasks, used for Paths order and Skills Map suggestions", "Release 31.0", "CC BY 4.0."]
      ].map(function (r) { return h("tr", {}, r.map(function (c, i) { return h(i === 0 ? "th" : "td", { scope: i === 0 ? "row" : null, text: c }); })); })));
    app.appendChild(h("div", { class: "card" }, h("h2", { text: "Data sources" }), h("div", { class: "scroll" }, tbl)));
    app.appendChild(h("div", { class: "card" }, h("h2", { text: "How the AI use labels were built" }),
      h("p", { text: "The Anthropic Economic Index lists tasks under 2010 O*NET occupation codes. This app uses the newer 2019 codes. We linked the two with O*NET's own 2010-to-2019 crosswalk file, so each occupation gets the tasks of the older code or codes it came from, including when one older code was split into several or several were combined. Old catch-all \"All Other\" codes are never borrowed. Occupations that are brand new, with no older tasks, show Not enough data." }),
      h("p", { text: "The labels use the same rules as before: fewer than 3 classified tasks is Not enough data; AI use seen on under 15% of tasks is Insulated (so far); an average automation share of 40% or more is Replace-leaning; everything else is Augment. They show how people used Claude, not a prediction about jobs." }),
      h("p", { text: "An asterisk (*) on a label in the Paths table means the crosswalk match had too little data for that occupation, so it keeps the label from our earlier match, which grouped tasks by code prefix. That earlier match can include tasks from closely related occupations." })));
    app.appendChild(h("div", { class: "card" }, h("h2", { text: "Not loaded in version 1" }),
      h("ul", {}, ["Live job postings"].map(function (x) { return h("li", { text: x }); }))));
    app.appendChild(h("div", { class: "card" }, h("h2", { text: "Area" }),
      h("p", { text: "One area: South Florida (Miami-Fort Lauderdale-West Palm Beach, CBSA " + CM.METRO.cbsa + "). Fort Lauderdale alone has no BEA price parity, so the price parity covers the whole metro." })));
    app.appendChild(h("div", { class: "card" }, h("h2", { text: "Tools used" }),
      h("p", { text: "Static HTML, CSS and JavaScript, with browser storage and no account. The AI buttons are the only part that uses a server: they send the text you chose to an AI service through a small function, and the app does not save it there." }),
      h("p", {}, h("a", { href: "https://github.com/ranay2026/careermapper", text: "Build team README" })),
      h("p", { class: "muted", text: "Sample profiles and the sample resume are made up." })));
    app.appendChild(note(CM.NOTES.BLS_EXPOSURE));
    app.appendChild(note(CM.NOTES.AI_LABEL));
  }

  window.addEventListener("pagehide", function () { if (App.flushDraft) App.flushDraft(); });

  /* ---------- start ---------- */
  CM.loadData("data/").then(function (res) {
    var app = document.getElementById("app");
    if (!res.ok) {
      app.textContent = "";
      app.appendChild(h("div", { class: "card" }, h("h1", { text: "Career Mapper" }), (res.errors || []).map(function (e) { return h("p", { class: "err", text: e }); })));
      return;
    }
    App.data = res.data;
    if (!CM.storage.available()) setTimeout(function () { toast(CM.MSG.STORAGE_FAIL); }, 300);
    render();
  });
})();
