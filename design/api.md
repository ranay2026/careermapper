# CM API (site/js/core.js)

One global `CM`. Plain browser JS, no modules, no build. Also works in node (`require('./core.js')`) for tests. No DOM access, no network except `loadData` and `storage.installDemos` (they take a fetch function).

Rules for callers
- Functions that change a record never mutate their input. They return a new record: `{ ok:true, record, ... }` or `{ ok:false, error:"plain message" }`. Always check `ok`.
- Never put record text in `innerHTML`. Use `textContent`, or `CM.util.escapeHtml(s)`.
- A number the code cannot trust is `null`; screens show `"Not available"` (`CM.NA`). Zero is a real value.
- Saving: call `CM.storage.save(record)`. If `ok` is false show `res.error` (it already suggests downloading the record).
- Labels are exact strings: `"Shown"`, `"Partly shown"`, `"Gap"`, `"Not asked"`.

## Constants
- `CM.NA` = `"Not available"`
- `CM.METRO` = `{ cbsa:"33100", name:"South Florida", full:"Miami-Fort Lauderdale-West Palm Beach, FL" }`
- `CM.GROWTH_BASELINE` = `3.5` (used only when the data file has no baseline)
- `CM.ACTIVITY_CAP` = `50`
- `CM.MATCH_LABELS` = `["Shown","Partly shown","Gap","Not asked"]`
- `CM.MSG` = `{ STORAGE_FAIL, BAD_FILE, BAD_VERSION, NAME_REQUIRED }` exact screen messages from design.md 2.1
- `CM.NOTES` = `{ PRIVACY, BLS_EXPOSURE, AI_LABEL, AEI_2026, LOCAL_PRICES, STATE_OUTLOOK }` exact wording from design.md section 1

## CM.util
- `CM.util.escapeHtml(s) -> string`
- `CM.util.today() -> "YYYY-MM-DD"` (local date)
- `CM.util.newProfileId() -> "p-xxxxxxxx"` (8 lowercase letters or digits)
- `CM.util.safeFileName(name) -> string` (letters, digits, `-`; max 40; `"profile"` if empty)
- `CM.util.toNum(v) -> number|null` (blank, whitespace, non-numeric, NaN, Infinity give null; `0` and `"0"` give 0)
- `CM.util.formatMoney(n) -> "$132,865" | "Not available"` (n is a rounded integer or null)

## Data
- `CM.parseCSV(text) -> Array<Object>` header row gives keys; handles quotes, commas and newlines inside quotes, CRLF, BOM; skips blank lines; short rows pad with `""`.
- `CM.buildData(files) -> { ok, data, errors }` pure. `files` = `{ "metros.csv": text, ... }` (names as in `site/data`). Missing required file gives a plain error string in `errors`, `ok:false`.
- `CM.loadData(baseUrl = "data/", fetchFn = fetch) -> Promise<{ ok, data, errors }>` never rejects. Error text example: `"The file national-occupations.csv could not be loaded. Check that the site files were uploaded, then reload the page."`
- Required files: metros, cost-of-living, occupations, national-occupations, ai-exposure-outlook, bls-skill-names, bls-skills, ai-labels. Optional (missing gives a note in `data.warnings`, feature shows "Not available"): ai-task-detail, aei-2026-context. `wages.csv`, `occupation-skills.csv`, `outlook.csv` are never loaded.
- `data` shape:
  - `data.rpp: number|null` (112.317), `data.rppYear`, `data.baseline: number|null` (3.5, from `all_occupations_percent_change`)
  - `data.skillNames: string[]` (17, file order)
  - `data.occupations: Array<Occupation>` in `occupations.csv` order. Occupation = `{ soc, title, group, medianPay:number|null, adjustedPay:number|null, growthPct:number|null, growing:true|false|null, employment2025:number|null (thousands), openings:number|null (thousands), education:string, top3:string[] (skill names, rank order), exposure:null (always; "Not available") }`
  - `data.bySoc: { [soc]: Occupation }`
  - `data.labels: { [soc]: row }`, `data.aei: { [soc]: row }`, `data.tasks: { [soc]: row[] }`
  - `data.warnings: string[]`

## CM.calc (pure)
- `CM.calc.adjustedPay(median, rpp) -> integer|null` = `Math.round(median / (rpp/100))`; the only place that rounds pay. Blank, non-numeric or rpp <= 0 gives null. Accepts numbers or strings.
- `CM.calc.isGrowing(pct, baseline) -> true|false|null` strict `pct > baseline`; baseline `undefined` means 3.5; blank either way gives null (no badge, "Not available").
- `CM.calc.activeEvidence(skill) -> entry[]` entries with `rejected !== true`.
- `CM.calc.countExamples(skill) -> number` active entries with `source:"example"`, counted per distinct `example_id` (bubble size).
- `CM.calc.suggestLevel(skill, record) -> 0|1|2|3` rules of data-model 4.3 (needs `record.jobs` to read `my_part` and `result`).
- `CM.calc.skillLabel(record, skillName) -> "Shown"|"Partly shown"|"Gap"|"Not asked"` data-model 4.4.
- `CM.calc.matchTop3(record, top3) -> { items:[{skill,label}], counts:{shown,partly,gap,not_asked}, total:3, hasSkills:boolean }` counts always add to the number of names given (3). `hasSkills` false means show "No skills yet".
- `CM.calc.matchAll(record, data) -> { [soc]: matchTop3 result }`
- `CM.calc.whereUsed(skillName, data) -> { skill, socs:string[], titles:string[], count, growingCount, labelCounts:{ [label]:n }, exposure:"Not available" }` occupations whose top 3 include the skill; counts equal the listed `socs`.
- `CM.calc.relatedSkills(record, skillName) -> string[]` skills sharing an example id with it (active entries only).
- `CM.calc.skillsOnMap(record) -> skill[]` skills with at least one active entry.
- `CM.calc.notOnMap(record, data) -> string[]` the 17 names with no active entry.

## CM.labels (pure, reads `data`)
- `CM.labels.aiLabel(data, soc) -> { available, label, reason, release, automationShare, augmentationShare }` label text exactly as in the file. Missing soc gives `{available:false, label:"Not available"}`. Never recomputed.
- `CM.labels.taskList(data, soc) -> { "Mostly automation":[], "Mostly augmentation":[], "Seen but unclassified":[], "Not seen":[] }` of task text.
- `CM.labels.aeiContext(data, soc) -> null | { sharePct, workUsePct, humanOnlyHours, withAiMinutes, autonomy, automationPct, augmentationPct, release, geography:"global", estimated:true }` numbers as given (blank gives null), never normalised. Never combined with the label or exposure.
- `CM.labels.exposure(data, soc) -> "Not available"` (BLS exposure file is not loaded).

## CM.record
- `CM.record.newRecord(name) -> record` (id made by code, activity `"Profile created"`). Name is cleaned; does not validate (storage.createProfile does).
- `CM.record.validate(obj) -> { ok, record, error }` whitelists fields, drops unknown keys and age, race, health, address, phone fields, checks `version === 1`, id pattern `^p-[a-z0-9]+$`, name 1 to 60 chars. `error` is `CM.MSG.BAD_FILE` or `CM.MSG.BAD_VERSION`.
- `CM.record.cleanResumeText(text) -> string` removes phone numbers, street-address lines and email addresses.
- `CM.record.addActivity(record, action, date?) -> record` newest first, capped at 50.
- `CM.record.addJob(record, {title, employer, start, end, mode}) -> {ok, record, id}` id `job<N>`; `mode` `"full"|"quick"`; blank dates become `null`.
- `CM.record.confirmJob(record, jobId) -> {ok, record}` sets `confirmed`, activity `"Confirmed job: <title>"`.
- `CM.record.addExample(record, jobId, {problem, my_part, tools, result}) -> {ok, record, id}` id unique across the record (`ex<N>`).
- `CM.record.addSkillEvidence(record, {name, type, source, jobId, exampleId, quote, context, level, confirmed, independence, energy}) -> {ok, record}` `quote` required (no evidence, no skill). Same `exampleId` + skill never adds a second entry; same resume quote is not added twice. `source` `example|self|resume`. `level` omitted gives the suggested level, `confirmed` defaults to false. An `example` source needs an existing job and example id.
- `CM.record.setSkillLevel(record, name, level) -> {ok, record}` user confirms: sets level 0 to 3 and `confirmed:true`.
- `CM.record.rejectEvidence(record, name, index) -> {ok, record}` marks `rejected:true`, activity `"Skill tag rejected: <skill>"`; unconfirmed level is re-suggested.
- `CM.record.restoreEvidence(record, name, index) -> {ok, record}` activity `"Skill tag restored: <skill>"`.
- `CM.record.setSkillCheck(record, skill, answer) -> {ok, record}` answer `"has"|"does not have"|"skipped"`; one row per skill.
- `CM.record.markGap(record, skill) -> {ok, record}` only way to reach Gap ("No, I don't have this").
- `CM.record.skipGap(record, skill) -> {ok, record}` stays Not asked (stores `skipped`, but never overwrites `does not have`).
- `CM.record.undoGap(record, skill) -> {ok, record}` removes the `does not have` answer.
- `CM.record.gapQuestions(record, data, socs) -> string[]` top-3 skills of those occupations, de-duplicated, with no active evidence and no `has` or `does not have` answer (skipped ones are asked again).
- `CM.record.setPathResponse(record, soc, title, response) -> {ok, record}` response `yes|no|none`; activity `"Path marked yes: <title>"` or `no`; marking `no` or `none` clears `chosen` on that path.
- `CM.record.choosePath(record, soc) -> {ok, record}` only if response is `yes`; clears any other `chosen`; activity `"Path chosen: <title>"`.
- `CM.record.progress(record) -> { jobs, confirmed }`.

## CM.suggestSkills(text, opts?) -> Array<{ skill, words:string[] }>
Keyword proposals from the 17 names only. Proposals only: nothing is added to a record. `opts.rejected` is an array of skill names not to propose again. Empty or non-string text gives `[]`. Each word match is a hint, not evidence.

## CM.storage
Default instance uses `localStorage`; `CM.makeStorage(backend)` makes one on any `{getItem,setItem,removeItem}` (tests). Keys: `cm.profiles`, `cm.profile.<id>`, `cm.active`. All write methods catch storage errors and return `{ok:false, error:CM.MSG.STORAGE_FAIL}`.
- `CM.storage.available() -> boolean`
- `CM.storage.list() -> [{id,name,updated,sample}]` newest `updated` first; a damaged index gives `[]`; entries whose record key is missing are skipped.
- `CM.storage.get(id) -> record|null` validated; damaged gives null.
- `CM.storage.save(record) -> {ok, record, error}` sets `updated` to today, writes record then index.
- `CM.storage.createProfile(name) -> {ok, record, error}` error `CM.MSG.NAME_REQUIRED` for blank; name max 60.
- `CM.storage.rename(id, name) -> {ok, record, error}` changes `profile.name` and index only.
- `CM.storage.remove(id) -> {ok, error}` removes that profile only; clears `cm.active` if it was this one.
- `CM.storage.getActive() -> id|null`, `setActive(id) -> {ok,error}`, `clearActive()`
- `CM.storage.exportJSON(record) -> { filename:"career-mapper-<name>-<date>.json", text }`
- `CM.storage.importJSON(text, choice?) -> {ok, record, id, conflict, error}`; `choice` `"replace"|"keep"`. If the id exists and no `choice`: `{ok:false, conflict:true, id, name}` and nothing is written. `keep` assigns a new id. Adds `"File loaded"` activity. Bad JSON, text over 5 MB, bad version: `{ok:false, error}` and nothing changes.
- `CM.storage.installDemos(baseUrl = "data/samples/", fetchFn = fetch) -> Promise<{ok, installed:[ids], error}>` used for both Load and Reset demo profiles; only touches the sample ids from the files (`p-sample0N`).
- `CM.storage.hasDemos() -> boolean`
