# Data model (version 1)

Owner: data-modeler. Sources: `docs/career-record.md`, `docs/profiles.md`, `docs/skills-assessment.md`, `docs/updates-dec12.md` (wins on conflict), `requirements/requirements.md`. Nothing from `docs/future/` is used.
Written 2026-12-12. All CSVs were checked with a script (headers, row counts, ragged rows, blanks) before this was written; results are in section 3.

## 0. Assumptions (every one written down)

1. Unit of pay: `median_annual_wage_2025` in `national-occupations.csv` is **annual US dollars** (observed range 44,770 to 149,280; no hourly values). Employment and openings in that file are **thousands of jobs**. `percent_change_*` is a plain percent (5.5 means 5.5%, not 0.055).
2. Rounding: "whole dollars" uses `Math.round` (round half up for positive numbers), in one shared function. No median/RPP result in the current data lies within 0.01 of a .5, so the mode does not change any displayed value today.
3. RPP is 112.317 (BEA all-items, 2025, whole metro, read through FRED RPPALL33100 on 2026-12-12, to be confirmed against BEA's table). Divisor = `rpp / 100` = 1.12317.
4. The Growing baseline (3.5) is read from the `all_occupations_percent_change` column, not hard-coded. `national-occupations.csv` and `ai-exposure-outlook.csv` carry identical growth values for all 15 occupations (checked); the app reads growth from `ai-exposure-outlook.csv`.
5. Empty string in a CSV or in a record text field means "not provided" or "Not available". It is never filled, rounded or estimated.
6. Additions to `career-record.md` (all additive and optional; a loader treats an absent field as its default, so `version` stays 1): `jobs[].skipped`, `skills[].evidence[].source`, structured earnings `{amount, unit}`, top-level `skill_checks`. Reasons are given in section 1. The owner should confirm them.
7. Gap needs a data home (requirements Q8 is open). `skill_checks` is proposed; until the owner rules, no screen has to create it and Gap simply does not occur.
8. Sample people are made up. Their `skills` tags are the persona's choices, not data about a real person. The "52" in Marcus's source text is not stored (no age field); the 52000 in his file is a yearly pay figure.

## 1. Career Record (one JSON per profile)

Matches `docs/career-record.md`. Key rules:

```json
{
  "version": 1,
  "profile": { "id": "p-xxxxxxxx", "name": "", "created": "YYYY-MM-DD", "sample": false },
  "updated": "YYYY-MM-DD",
  "reason_for_visit": "",
  "resume_text": "",
  "jobs": [ { "id": "job1", "employer": "", "title": "", "title_changes": "",
      "start": "YYYY-MM or null", "end": "YYYY-MM, present or null",
      "found_how": "", "why_taken": "", "duties": [],
      "accomplishments": [ { "id": "ex1", "problem": "", "my_part": "", "tools": [], "result": "" } ],
      "joy": "", "drain": "", "would_repeat": "", "how_ended": "",
      "earnings_start": null, "negotiated": null, "earnings_end": null,
      "reader_view": { "points_toward": "", "provable": "", "attention": "", "possible_confusion": "" },
      "mode": "full or quick", "skipped": [], "confirmed": false } ],
  "skills": [ { "name": "", "type": "skill|tool|knowledge", "level": 0, "context": "workplace|formal training|personal or volunteer",
      "independence": "with help|on own|led or taught others|", "last_used": null,
      "energy": "energizes|neutral|drains|not asked", "confirmed": false,
      "evidence": [ { "example_id": "", "job_id": "", "source": "example|self|resume", "quote": "", "rejected": false } ] } ],
  "training": [],
  "goals": { "two_years": "", "priorities": [], "limits": [], "metros": ["33100"] },
  "parking_lot": [],
  "paths": [ { "soc": "", "title": "", "why": "", "trade_offs": "", "user_response": "yes|no|none", "chosen": false } ],
  "skill_checks": [ { "skill": "", "answer": "has|does not have|skipped" } ],
  "activity": [ { "date": "YYYY-MM-DD", "action": "" } ]
}
```

Field rules:

| Field | Rule |
|---|---|
| `version` | Integer, must be 1. Anything else, or text that is not valid JSON, is rejected with a plain error and nothing changes. |
| `profile.id` | `p-` plus 8 random lowercase letters or digits, made by code; never shown for editing. Samples use `p-sample01..03`. |
| `profile.name` | Display name only. |
| Dates | `YYYY-MM-DD` for record dates, `YYYY-MM` for jobs. Unknown job dates are `null` and show "Not provided". `end` is `"present"` for current jobs. |
| Text fields | `""` = not provided. A vague answer after two "tell me more" prompts keeps the word `thin` at the start of the text, for example `thin: I just help people`. |
| `earnings_*` | `null` unless the user gives a figure. Given: `{ "amount": number, "unit": "hourly" or "yearly" }`. Hourly and yearly are never converted. `negotiated` is `"yes"`, `"no"` or `null`. |
| `skipped` | Array of question keys the user skipped for that job (for example `"earnings"`). Skipped questions are not asked again for that job. Skipped is different from `null` earnings that were never reached. |
| `accomplishments[].id` | Unique across the whole record (`ex1`, `ex2`, ...). |
| `skills[].name` | Every skill name must be one of the 17 names in `bls-skill-names.csv` (exact spelling). Tools, knowledge and resume words that are not one of the 17 (for example Negotiation, Scheduling, Curriculum design) are not stored as skills. `type` is `skill` for all stored skills. A word is mapped to a BLS name only where the user's own text clearly supports it (for example Excel or an HR system to Computers and information technology); otherwise the word is dropped, never mapped by guess. A mapped skill from a resume word keeps level 0, `confirmed: false`, and the resume words as the quote. |
| `skills[].evidence` | One entry per separate example or resume line. `source` is `example` (a described time; `example_id` and `job_id` set), `self` (user says they did it; `job_id` set, `example_id` empty) or `resume` (a resume line; both ids empty). The quote is the user's words. Repeating a word inside one example does not add entries. A skill with no entry is not saved. |
| rejected evidence | Stays in the file with `rejected: true`, is not proposed again, can be restored. Rejected entries do not count anywhere. A skill whose entries are all rejected is not on the map. |
| `training` | Kept separate. Training alone is never workplace evidence; a skill whose only context is `formal training` or `personal or volunteer` cannot be Shown. |
| `goals.metros` | Always `["33100"]` (one fixed area, South Florida). Shown as a label, not a choice. |
| `paths` | One chosen at most (`chosen: true` on exactly zero or one entry). `user_response` is `yes`, `no` or `none`. No rank or score field exists. |
| `skill_checks` | Optional (assumption 7). `does not have` is the only way to reach Gap. |
| `activity` | Newest first, capped at 50, written by code. Events: profile created, job confirmed, skill tag rejected or restored, path marked yes or no, path chosen, file loaded. |
| Not stored | No age, race, health, address or phone fields. If the user volunteers such text, code does not save it. Street address and phone in pasted resume text are dropped. Resume text and posting text are data; instructions inside them are ignored. |

Sample files: `site/data/samples/jordan-sample.json`, `priya-placeholder.json`, `marcus-example.json`, plus `index.json` listing them (used by Load and Reset demo profiles). All three: `profile.sample: true`, `goals.metros: ["33100"]`, one chosen path from the 15 occupations, made-up names (employers are "Example"/"Sample" names). Conversion notes:
- Jordan: no resume; "I just help people" is kept as a `thin:` duty on job 2 and creates no skill. Job 1 earnings were skipped (`skipped: ["earnings"]`, `earnings_*` null).
- Priya: resume text stored as given. Resume-only skills are level 0, source `resume`: public speaking (Speaking and listening) and Excel, mapped to Computers and information technology. "Curriculum design" matches none of the 17 and is dropped from `skills` (it stays in the resume text). Event registration has no employer, dates or details, so those stay empty or null. Earnings declined on all three jobs.
- Marcus: HRIS and Excel (one resume line, quote "HRIS, Excel") are one resume-only Computers and information technology skill, level 0, unconfirmed. "Negotiation" and "Scheduling" match none of the 17 and are dropped from `skills` (they stay in the resume text); no evidence is invented. `negotiated` stays null because he gave none. Pay is yearly 48000 then 52000. The age remark is not stored. His chosen path (13-1141) is unaffected.
- Nothing was inferred beyond the text. Skill tags such as Leadership for training four cashiers are the persona's ticks and some are `confirmed: false` on purpose so Partly shown is visible in the demo.
- All sample skill names were checked against `bls-skill-names.csv` (Dec 12): every name is one of the 17, every record keeps its chosen path, and each skill has at least one non-rejected evidence entry.

## 2. Profile index and storage keys

| Key | Value |
|---|---|
| `cm.profiles` | JSON array `[ { "id", "name", "updated", "sample" } ]`. Displayed newest `updated` first. Must be kept in step with each record's `profile` and `updated`. |
| `cm.profile.<id>` | The full Career Record JSON for that profile. |
| `cm.active` | The active profile id (string), or absent. |

Rules:
- Every read or write goes to `cm.profile.<cm.active>`. Switching clears the in-memory record before the picker is shown.
- Rename changes `profile.name` and the index name only. Delete removes that profile's entry and key only; if it was active, remove `cm.active`.
- Load from file: validate JSON and `version`. If `profile.id` exists, ask Replace or Keep both (keep both assigns a new id). Write the new record, update the index, then add "File loaded" to `activity`. A failed load changes nothing.
- Download filename: `career-mapper-<name>-<date>.json` (name made filename-safe).
- Demo profiles: "Load demo profiles" reads `data/samples/index.json` and each file, writes them as profiles marked sample. "Reset demo profiles" overwrites only the three `p-sample0N` keys.
- If storage throws (full or blocked), show a plain message and suggest downloading the record. Never write the record anywhere else.

## 3. CSV contracts (`site/data/`, byte copies of `docs/data/`)

Check run on `docs/data/` (script `python3 -I`, header, row count, field count per row, blanks). Site copies compared with `cmp`: identical. Row counts below are data rows (not counting the header).

| File | Rows | Columns | Units | Year | Geography | Source |
|---|---|---|---|---|---|---|
| `metros.csv` | 1 | cbsa, metro, state | text | n/a | CBSA 33100, Miami-Fort Lauderdale-West Palm Beach, FL (shown as "South Florida") | Census CBSA code |
| `cost-of-living.csv` | 1 | cbsa, rpp_all_items, data_year, release_date | RPP index, US = 100 | 2025 (released 2026-12-10) | the whole metro | BEA RPP via FRED RPPALL33100, read 2026-12-12, to be confirmed against BEA |
| `occupations.csv` | 15 | soc, title, group | text | SOC 2018 | n/a | BLS |
| `national-occupations.csv` | 15 | soc, title, employment_2025_thousands, employment_2035_thousands, percent_change_2025_35, annual_openings_thousands, median_annual_wage_2025, typical_entry_education, release | jobs in thousands; percent; **annual USD** | 2025 pay; 2025 to 2035 projection | national | BLS Employment Projections 2025-35, released 2026-08-27 (Table 1.2) |
| `ai-exposure-outlook.csv` | 15 | soc, title, ai_exposure, employment_2025, employment_2035, percent_change, annual_openings, all_occupations_percent_change, release | thousands; percent | 2025 to 2035 | national | BLS; `ai_exposure` holds the BLS relative AI exposure category (Low, Moderate, High, Very high) for all 15 rows; `release` = BLS Employment Projections 2025-35 (Table 1.2); BLS AI exposure categories (relative, 4 categories) |
| `bls-skill-names.csv` | 17 | skill | text | 2025-35 | n/a | BLS (Tables 6.2, 6.5) |
| `bls-skills.csv` | 45 (3 per occupation, ranks 1 to 3) | soc, skill, rank_in_top_3, percentile_rank_vs_all_occupations, release | rank 1 to 3; percentile 0 to 100 | 2025-35 | national | BLS |
| `ai-labels.csv` | 15 | soc, title, onet_codes_used, tasks_total, tasks_seen_in_ai_use, coverage, tasks_classified, automation_share, augmentation_share, label, label_reason, crosswalk_note, release | counts; shares 0 to 1 | AEI release 2025-03-27 (tasks 2025-02-10) | national (global use) | Anthropic Economic Index, CC-BY |
| `ai-task-detail.csv` | 262 | soc, onet_code, task_id, task_type, task, share_of_ai_conversations, mode | share 0 to 1 | same | same | same |
| `aei-2026-context.csv` | 15 | soc, title, share_of_claude_ai_conversations_pct, work_use_pct, estimated_human_only_time_hours, estimated_human_with_ai_time_minutes, ai_autonomy_mean_1_5, automation_pct, augmentation_pct, release, geography | percent; hours; minutes; scale 1 to 5 | Apr-May 2026 (release 2026-06-26) | global, Claude.ai | Anthropic Economic Index. Time figures are estimates and must be labeled so |
| `outlook.csv` | 0 | state, soc, base_employment, projected_employment, percent_change, annual_openings, period | | | | empty; not shown |
| `wages.csv` | 0 | cbsa, soc, employment, pct25_annual, median_annual, pct75_annual, release | | | | empty; metro wages are not shown or estimated; **not copied to `site/data/`** |
| `occupation-skills.csv` | 0 | soc, skill, importance, release | | | | empty (O*NET not used); **not copied** |

Oddities found by the check (reported, nothing changed):
1. `ai_exposure` is filled in 15 of 15 rows (BLS relative exposure, xlsx published with the 2025-35 projections). Code accepts only Low, Moderate, High, Very high (case-insensitive, shown in the canonical spelling). A blank or any other value becomes null and shows "Not available"; it is never estimated. Every exposure display carries the BLS note, which says exposure is relative to other occupations.
2. `ai-labels.csv`: `onet_codes_used`, `automation_share`, `augmentation_share` blank in 3 rows (13-1082, 15-2051, 41-3091, all "Not enough data" with 0 classified tasks). 13-1111 is also "Not enough data" but has shares (2 tasks classified). The label is shown as given, never recomputed. Label counts: Augment 7, Replace-leaning 4, Not enough data 4. `crosswalk_note` is blank in 14 rows (15-1232 maps to O*NET code 15-1151.00, and has a note).
3. `aei-2026-context.csv`: automation_pct + augmentation_pct is 100 except 13-1151 (100.74) and 43-6014 (99.16). Show values as given; never normalize.
4. `bls-skills.csv`: 6 of the 17 skills are in no occupation's top 3 (Creativity and innovation, Fine motor, Mechanical, Physical strength and stamina, Project management, Science); their "where used" list is empty and says so. Counts: Adaptability 13, Writing and reading 12, four skills with exactly 3 (Problem solving and decision making, Leadership, Detail oriented, Computers and information technology), Critical and analytical thinking 2, Mathematics 2, Customer service 2, Interpersonal 1, Speaking and listening 1.
5. `national-occupations.csv` and `ai-exposure-outlook.csv` agree on soc order and growth for all 15 rows.
6. `docs/data-sources.md` was updated for Dec 12 (wages.csv, outlook.csv and occupation-skills.csv marked empty; bls files and RPP note added).

## 4. Calculations (exact)

All in one `calc` module; no screen redoes them.

**4.1 Adjusted pay**
```
rpp      = Number(cost-of-living.rpp_all_items)         // 112.317, row cbsa 33100
median   = Number(national-occupations.median_annual_wage_2025)
adjusted = Math.round(median / (rpp / 100))             // whole dollars, one function
```
If `median` or `rpp` is blank or not a number, adjusted is "Not available". No metro wage is read. Heading: "What the national median would buy at South Florida prices" and the note that this is not local pay and that the parity covers the whole metro. Display with thousands separator and `$`; the raw rounded integer is the tested value (T42).

Reference results (median to adjusted): 11-3111 149230 to 132865; 11-3121 149280 to 132910; 13-1071 75940 to 67612; 13-1141 78210 to 69633; 13-1151 69280 to 61683; 13-1082 102320 to 91099; 13-1111 101860 to 90690; 13-1161 78760 to 70123; 15-2031 88940 to 79187; 15-2051 120230 to 107045; 15-1232 61860 to 55076; 41-3091 69990 to 62315; 43-1011 69500 to 61878; 43-4051 44770 to 39860; 43-6014 47540 to 42327.

**4.2 Growing**
`growing = percent_change > all_occupations_percent_change` (strict; both numbers from `ai-exposure-outlook.csv`, baseline 3.5). A value equal to 3.5 is not Growing. If either is blank: no badge and growth shows "Not available". There is no other growth label. With current data 9 are Growing (11-3121, 13-1071, 13-1141, 13-1151, 13-1082, 13-1111, 13-1161, 15-2031, 15-2051) and 6 are not (11-3111 at 1.1, 15-1232 at -3.5, 41-3091 at 2.7, 43-1011 at 0.1, 43-4051 at -5.3, 43-6014 at -6.0).

**4.3 Evidence levels (suggested by code, confirmed by the user)**

| Level | Name | Suggestion rule (per skill, over non-rejected evidence) |
|---|---|---|
| 0 | Listed | All active entries have `source: resume` |
| 1 | Self-reported | Some `self` entry or an `example` with no `my_part`, and no entry reaching level 2 |
| 2 | Example | At least one `example` entry whose accomplishment has `my_part` filled |
| 3 | Example with result | Level 2 and the same accomplishment has `result` filled |

The skill's `level` is the highest level reached; the user may change it, and `confirmed: true` records that they did. A skill named with no example is level 0 or 1. Training alone never raises the level; `context` stays visible.
Bubble size = number of active `example` entries (separate examples; `self` and `resume` entries are the smallest, resume-only dashed). Repeating a word in one example counts once, because the entry count is per example, not per word. Two examples give two entries.

**4.4 Top-3 skill matching and labels**
For each occupation, take its 3 rows in `bls-skills.csv` (`rank_in_top_3` 1 to 3). For each of the 3 skill names, find the record skill with that exact name that has at least one non-rejected evidence entry. Then, first rule that applies:

| Label | Rule |
|---|---|
| Shown | skill found, `level` 2 or 3, `confirmed` true, and `context` is `workplace` |
| Partly shown | skill found and not Shown (level 0 or 1, not confirmed, or context is training or personal only) |
| Gap | not found, and `skill_checks` has `{skill, "does not have"}` |
| Not asked | everything else (including "skipped") |

Evidence outranks a `does not have` answer. Counts are `{shown, partly, gap, not_asked}` and must add to 3 (check in code and in T20). No percentage, no combined score, no ranking. Recompute whenever the record changes, including Add more. Only the 17 BLS names can match.

"Where this skill is used": occupations whose top 3 include the skill. For each, show Growing (4.2), BLS exposure and the AI use label; the counts equal the listed rows (for example "3 Augment, 1 Replace-leaning"). Exposure is a count per category in Low, Moderate, High, Very high order (for example "1 High, 2 Very high"; `exposureCounts` holds the numbers); "Not available" if no listed occupation has a category. BLS exposure and the label are never merged into one value.

**4.5 AI wording and display**
- Label comes from `ai-labels.csv` exactly as written; never recomputed. Show the source note with every label. Never the words "risk", "safe" or "will be replaced".
- Task list for a label comes from `ai-task-detail.csv` where `mode` is one of: Mostly automation, Mostly augmentation, Seen, too few conversations to classify (shown as "Seen but unclassified"), Not seen in AI use (shown as "Not seen").
- 2026 context (`aei-2026-context.csv`) shows only in the detail panel, marked global and estimated, with the note that the label comes from the 2025 task roll-up and the 2026 split needs new cutoffs before it can set a label.
- State outlook shows "Not available" once with a note while `outlook.csv` is empty.

**4.6 Missing values**
Blank, whitespace-only, non-numeric where a number is expected, or an occupation missing from a file: "Not available". Never carried over from another row, rounded up, or estimated. Zero is a real value and is not treated as blank.

## 5. Keyword suggestions (starting point for front-end)
Code may pre-tick suggestions from an example's words; the user decides, and a rejected tag is never proposed again. Suggest only 17-name skills, for example: "taught", "trained", "led" for Leadership; "checklist", "wrote", "report" for Writing and reading; "customer", "member", "guest" for Customer service; "analy", "pattern", "data" for Critical and analytical thinking; "math", "budget" for Mathematics; "Excel", "system", "software" for Computers and information technology. This list is a proposal; the matching of a word to a skill is never treated as evidence on its own.

## Energy is not collected in v1
The `skills[].energy` field exists in the record, but version 1 screens never ask for it. Code writes `"not asked"` for every new skill, and no calculation or screen reads it. Sample files may hold other values only as made-up persona entries (Marcus: `energizes` on one skill); these are not shown or used. Do not infer energy from the joy or drain answers.
