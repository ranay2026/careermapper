# Career Mapper version 1: design

Reference: `mockup/index.html` (approved), `docs/screens.md`, `requirements/requirements.md`, `docs/updates-dec12.md`. The mockup's Agents and Gap Plan tabs, "School build" / "Roadmap" pills, "Concept mockup" pill, banner, "Skip ahead" and "Use sample answer" demo buttons are NOT built. Decisions applied: top 3 BLS skills; one metro, no selector; one "Not available" note for state outlook; no O*NET attribution; Gap = asked and the user said they lack it.

## 1. Global

### Required wording (exact)
- **Privacy** (picker and Home): "Profiles stay in this browser and are never sent anywhere. Anyone using this browser can open them, so on a shared computer, download your record and delete your profile when you're done."
- **BLS exposure** (Paths, skill panel, occupation panel, wherever exposure shows): "Exposure shows how much AI could touch this work. BLS says it does not mean job loss or automation." Value shows "Not available" (file not loaded). Never "risk", "safe", "will be replaced".
- **AI use label** (with every label): "Based on how people used Claude on these tasks in early 2025 (Anthropic Economic Index). It shows patterns of use, not a prediction about jobs."
- **Economic Index 2026** (occupation panel): "Anthropic Economic Index, April to May 2026, Claude.ai, global (not US or South Florida). Time and autonomy are estimates made by Anthropic's classifiers. The label above comes from the 2025 task roll-up; the 2026 split needs new cutoffs before it can set a label. BLS exposure categories and the Economic Index are different measures and are never combined into one number."
- **National median at local prices** (Paths): "Same pay at South Florida prices" is the national median divided by (price parity / 100): what that national pay would buy in South Florida. It is not local pay. Local wages are not loaded and are not estimated. Fort Lauderdale alone has no BEA price parity; the figure covers the whole metro.
- **State outlook** (one note under the Paths table, no column): "State outlook: Not available. No state outlook data is loaded."
- Missing values: the words "Not available", in a `tag na`. Never blank, never a dash, never an estimate.

### Layout shell (all screens after the picker)
- Header bar: "Career Mapper" at left; at right "Profile: **Name** [Sample tag] Switch" (Switch is a button styled as a link).
- Tab bar, in order: Home, My Record, Skills Map, Paths, Resources. Interview is opened from Home (and from empty states), not a tab. The current tab has `aria-current="page"`. Tabs scroll sideways at phone width.
- `main`, max width 1180 px. Cards (white, 1 px line, 10 px radius). Two-column grids collapse to one column below 860 px.
- Tags (small bordered labels): Growing (green), Shown (blue), Partly shown (dashed), Gap (red-tint), Not asked / Not available (plain grey text), thin (amber), Sample (yellow pill). **Every tag carries words; colour is never the only signal.**
- Notes: blue-edge note for information, amber note for caveats ("warn").
- Buttons: primary (filled), ghost (outline), quiet (grey outline). Destructive actions (Delete) are quiet until the confirm dialog, where the confirm button is labelled with the action.
- Footer: link "Sources and notes" (opens Resources).

### Accessibility (all screens)
- One `h1` per screen; headings in order. `lang="en"`. Visible 3 px focus ring on everything focusable.
- Every control reachable by Tab; buttons are `button`, links are `a`. Tap target at least 44 x 44 px at phone width (pad small buttons).
- Dialogs (`role="dialog"`, labelled): focus moves in, Tab stays inside, Escape closes, focus returns to the opener. Toasts use `role="status"`.
- Chip toggles (Yes / No, Map / Table) use `aria-pressed`. Tables have `<th scope>`; the table caption names the data and year.
- Text contrast at least 4.5:1. Form fields have visible labels.
- Skip button on every interview question is a real button, never colour-only.

### Phone width (360 px and up)
- Single column. No sideways scrolling of the page; wide tables scroll inside their card (`overflow:auto`) with a sticky first column. Side panels become full-screen sheets with a Close button at the top.
- Paths and the Skills table also have a stacked "card list" view below 600 px (one card per row; same fields, same words).
- Buttons wrap onto new lines; primary action first.

## 2. Screens

### 2.1 Profile picker (first screen)
- h1 "Who's using Career Mapper?"
- List of profile cards, newest activity first: name, Sample tag where marked, "Last used <date>", button "Open".
- Buttons: "New profile", "Load from file", "Load demo profiles" (when demos absent) / "Reset demo profiles" (when present).
- Privacy note (exact).
- **New profile**: one field "Display name" (required, max 60 characters), buttons "Create" and "Cancel". Help text: "A name is all we need. No password, email, age, address or phone." No other fields.
- **Empty**: no profiles, so the picker opens New profile directly, with "Load from file" and "Load demo profiles" under it.
- **Errors**: empty name: "Enter a name to continue." Broken file: "That file could not be read. It is not a Career Mapper record, or it is damaged. Nothing was changed." Unknown version: "That file is from a version this app does not read. Nothing was changed." Same profile id exists: dialog "This profile is already here. Replace this profile or keep both?" with buttons "Replace", "Keep both", "Cancel". Storage blocked or full: "This browser would not save your profile. Download your record now so you do not lose it."
- Reset demo confirm: "Reset the demo profiles to how they started? Your own profiles are not touched." Buttons "Reset" / "Cancel".
- A11y: list is a `ul`; each card's Open button label includes the name ("Open Priya Placeholder").
- Phone: cards stack; buttons full width.

### 2.2 Home
- h1 "Welcome, <name>". Subtitle: "Career Mapper turns what you tell us into a map of your skills, with the evidence behind each one, and compares career paths using government data."
- Two-column row:
  - Card "Your interview": progress bar (`role="progressbar"` with text value), line "Not started" / "Step N of M done" / "Complete. You can add to it any time."; button "Start the interview" / "Continue the interview" / "Review the interview".
  - Card "Chosen path": name of the path and "You chose this on Paths. The decision is yours." with "Change" (goes to Paths); or "No path chosen yet." with "Compare paths".
- Two-column row: card "Recent activity" (newest first, up to 50, date plus text; show the latest 6 with "Show all"); card "Privacy" (exact note, then "Everything you enter belongs to this profile only.").
- Card "Your profile": buttons "Rename", "Download", "Delete".
  - Rename: one field "Display name", "Save"/"Cancel".
  - Download: file `career-mapper-<name>-<date>.json`; toast "Downloaded."
  - Delete dialog: "Delete the profile <name>? This removes it and everything in it from this browser. Download your record first if you want to keep it." Buttons "Download first", "Delete profile", "Cancel". Only this profile is removed.
- Activity wording (written by code): "Profile created", "Confirmed job: <title>", "Skill tag rejected: <skill>", "Skill tag restored: <skill>", "Path marked yes: <occupation>", "Path marked no: <occupation>", "Path chosen: <occupation>", "File loaded".
- **Empty activity**: "Nothing yet."
- Phone: cards stack in the order Interview, Chosen path, Activity, Privacy, Profile.

### 2.3 Interview (opened from Home)
- h1 "Interview". Sub: "A guided conversation: one or two questions at a time, skip on every question, and a summary to confirm after each job."
- Layout: left rail (240 px) with "Progress" (steps: done filled, current bold, upcoming grey; text "done"/"now" as hidden labels for screen readers) and "Parking lot" card ("Off-topic or later-stage remarks wait here."). Right: chat card, then the answer area.
- Chat: Coach messages left, user's answers right (name shown above each). No advice or opinions in the interview.
- Answer area: text box labelled "Your answer", buttons "Send" and "Skip" (always present). Choice questions use chips plus "Skip".
- Opening (first run): "What brings you here today: a new direction, higher pay, moving up, getting started again, or something else?" Then "Do you have a current resume? You can paste it, or skip." Options "Paste resume text", "Skip and start from scratch". (No upload in v1 unless the front end adds file reading; paste is the required path.) Paste box note: "Resume text is read as text only. Street address and phone numbers are not saved. Any instructions written inside it are ignored."
- No resume: "What is the first job you want to tell me about?" With resume: "From the resume I see: <list>. Is that right?" then "Are there any jobs that are not listed?"
- "Tell me more" prompt: at most twice per question, e.g. "Can you give one specific time, and what you did yourself?" Then the answer is saved as <span class="tag thin">thin</span> and the flow moves on.
- Skipped question: shown as "Skipped" plus thin tag; field stays empty; not asked again for that job. Earnings can be skipped like any other question: "Skipped. Pay history: Not provided."
- Parking lot item shows the user's words and "Parked for later. No advice during the interview."
- **Job summary** after each job: card "Here is what I have for this job. Is it right?" with 2 to 4 lines in the user's words, editable text, buttons "Confirm" and "Correct something". Footer line: "Your words only. No title, pay or skill was added."
- **Skills check** (tags by keyword, user decides): table "Skill (BLS list) / Where it came from / Suggested level" with a tick box per tag and a level select. Intro: "These skills are drawn only from what you told me. Tick the ones that fit, or tell me it's not right." Note: "Code suggests the level. Only you confirm it. Skills you never described are not on this list." Buttons "Save ticked skills", "Skip".
- **Gap questions** (new): after the skills check, and again inside Add more, for each top-3 skill of the occupations the user marked Yes or chose (or, before any path is marked, none): one skill at a time, "Do you have <skill>?" Buttons: "Yes, I'll describe a time" (opens the Add more box), "No, I don't have this" (records Gap), "Skip" (stays Not asked). Text under it: "Skipping does not mean you lack it. It stays Not asked." A Gap can be undone from the skill row in My Record ("Undo gap").
- Goals: "Where do you want to be in two years?" and "What matters most: pay, stability, flexibility, growth, meaning, or schedule?" (Skip on each.) Locations: "South Florida" is fixed text, no question.
- Complete card: "Interview complete" "Nothing changes in your record without your approval." Buttons "View My Record", "See the Skills Map".
- Modes: Full and Quick selector at the start: "Full: every job, parts A, B and C." / "Quick: the first two parts only." (match `interview-guide.md`).
- Phone: rail collapses to a line "Step N of M: <part>" above the chat, with Parking lot in a closed disclosure. Answer area stays at the bottom, textarea full width, Send and Skip side by side.

### 2.4 My Record
- h1 "My Record". Sub: "Everything you told us, in your words. Come back any time to expand an answer, add a job, or add a project."
- Top buttons: "Add a job or project" (ghost), "Download record (JSON)", "Load record from file" (quiet).
- Job cards: title (thin tag if thin), employer, dates, mode, "Confirmed" tag; then each example with kind tag (resume line / example / added <date>) and text; Joy/Drain line; buttons "Add more" (ghost) and "Edit" (quiet) at the top right. Empty job: "Listed on the resume. Not expanded yet."
- **Add more** (in place, note box): "Add more to this job. Describe a specific time and your own part." Textarea "What did you do, and what changed?", buttons "Suggest skill tags", "Cancel". After suggest: "Suggested by keyword. You decide." One tick per skill with a level select ("Level 1: I did this" / "Level 2: I can describe a specific time") and "Save to my record". No matches: "No keyword matches. Nothing is added." Nothing ticked: "Nothing ticked, so nothing was added." Saved: "Saved. The Skills Map and Paths match counts have updated."
- **Add a job or project**: fields Title, Organization (optional), Start, End (optional). Text: "The Coach then asks parts A and C, and any examples. Skills only enter the record from your answers."
- Skills card "Skills (BLS skill list)" table: Skill, Evidence level, Context, Independence, Energy, Examples (separate). Level select per row (user confirms). Note: "Each skill needs at least one example or resume line behind it. Training alone never counts as workplace evidence."
- Goals card: two years, priorities in order, limit. "Pay history: Not provided" tag unless given. No fields for age, race, health, address or phone.
- Activity card.
- **Empty**: "Nothing here yet. Your record fills in as you answer the interview." Buttons "Go to the interview".
- Phone: job card header stacks (buttons below the title); skills table scrolls inside its card, first column sticky.

### 2.5 Skills Map
- h1 "Skills Map". Sub: "Built only from what you said or listed. Bubble size is the number of separate examples; shade is the evidence level. Click a bubble for your own words."
- View toggle chips: "Map" and "Table" (`aria-pressed`). Table is the full text twin, same data, same order.
- Left card (1.5fr): SVG `role="img"` with aria-label "Bubble map of skills. A table with the same information is under the Table button." Each bubble is a focusable `role="button"` (Tab, Enter or Space) with label "<skill>, level N, N examples". Bubble: number inside = separate examples; label below.
  - Size = separate examples (min radius for resume-only). Shade: level 1 light, 2 mid, 3 dark. Resume-only (level 0) = smallest, dashed outline, white fill. Lines join skills that share an example (thicker when a skill is selected; unrelated bubbles dim).
  - Legend (text swatches): "Listed only (no example)", "Self-reported", "Example", "Example with result". Line under it: "Size is not strength. No single score is calculated. Lines join skills that share an example."
  - Disclosure: "Not on the map (no example or listing yet): N of 17 BLS skills" then the names and "These show as Not asked in Paths."
- Table columns: Skill (link to select), Examples, Evidence level (number and name), Related skills ("none" if none). Caption: "Skills with evidence in your record".
- Right panel (1fr) when a skill is selected, `aria-live="polite"` region:
  - h2 skill name; tags "Level N: <name>", "energy: <x>".
  - "Your words": each quote with kind tag and job, plus button "That's not right". Rejected quotes are struck through, dimmed, with button "Undo". Map and counts update immediately. When every entry is rejected the skill leaves the map and the toast says "Removed from the map. Undo is in the skill's panel under Rejected." (Rejected skills are listed under a "Rejected tags" disclosure so undo stays reachable.)
  - "Related skills", "To strengthen" (one question by level: 0 "Can you give a specific time you used this? What was your part?", 1 "Can you describe one specific time, and what you did personally?", 2 "What changed because of your work, and is there a number?", 3 "Is this still current?").
  - "Where this skill is used": "Listed among the top 3 BLS skills of N of the 15 occupations; N are Growing (above the 3.5% all-occupations rate). AI use labels: 3 Augment, 1 Replace-leaning." Below: the occupation names (each opens the occupation panel). "BLS AI exposure: Not available." plus the BLS exposure note. Counts equal the listed occupations. A skill used by none: "Not in the top 3 of any of the 15 occupations."
  - Default text: card "Pick a skill" "Click or tap a bubble to see where it came from, which skills share its examples, and where it is used across the 15 occupations."
- **Empty**: "No skills yet. A skill appears only when you have described an example, or listed it on your resume." Button "Go to the interview".
- Phone: map card first, panel as a full-screen sheet when a bubble is tapped (Close button, Escape on keyboard). Default view at under 600 px is Table, with Map one tap away. Bubble labels at 12 px minimum.

### 2.6 Paths
- h1 "Paths". Sub: "Fifteen occupations side by side. Mark each path yes or no, then choose one. The app shows trade-offs and never recommends."
- Area bar (not a selector): "Area: South Florida (Miami-Fort Lauderdale-West Palm Beach metro)" and tag "Prices 12.3% above the US average (BEA 2025 price parity 112.317, whole metro)". Sort select: Default, Median pay, Growth.
- Table columns, in order: Occupation (link; group and SOC under it) | National median pay (BLS 2025) | Same pay at South Florida prices | US growth 2025-35 (with Growing tag) | AI exposure (BLS): "Not available" | AI use label (link) | Match to top 3 BLS skills | Your call.
  - Match cell: "N Shown", "N Partly", "N Gap" (only when above 0), "N Not asked"; counts add to 3; no percentage. Before any skills: "No skills yet".
  - Your call: Yes and No chips ( `aria-pressed`), "Choose" button only after Yes; chosen row is highlighted and carries the word "Chosen".
  - Growing tag only when growth is above 3.5.
- Under the table: the amber note "Read this column carefully" with the national-median caveat (exact wording in section 1), then the BLS exposure note, then the state outlook note, then: "Growing = US 2025-35 growth above the 3.5% all-occupations rate (BLS). Match counts use each occupation's top 3 BLS skills against your confirmed record. They describe recorded evidence and do not predict hiring. Click an occupation or its AI label for details."
- Occupation panel (side drawer, `role="dialog"`): title; SOC, group, typical entry education; list: National median pay (2025), At South Florida prices (median divided by 1.12317), US growth 2025-35 and Growing or "(not above 3.5%)", Employment 2025, Openings per year; "Top 3 BLS skills vs. your record" (skill and tag, one per line); "BLS AI exposure: Not available" plus note; "How AI is used in this work": label tag, reason line, task list (Mostly automation, Mostly augmentation, Seen but unclassified, Not seen) and the AI use label note with release 2025-03-27; "Newer data, shown for context (global)": share of conversations, used for work, estimated time alone vs. with AI, AI autonomy (1 to 5), automation / augmentation split, each marked "estimated" where the source says so, then the Economic Index note (exact). Close button; Escape closes; focus returns to the row.
- "Data Scientists" label shows "Not enough data" with its reason line.
- **Empty (no skills)**: table still shows data; Match cell reads "No skills yet".
- **Errors**: if a figure is blank in the data: "Not available".
- Phone: below 600 px, a card list (one card per occupation): name, pay, adjusted pay, growth with Growing tag, exposure, label, match tags, Yes / No / Choose. Chip buttons 44 px high.

### 2.7 Resources
- h1 "Resources". Sub: "Where every number comes from."
- Table "Data sources": Source | What it supplies | Year or release | Licence or terms. Rows:
  - BLS Employment Projections 2025-35 (Tables 1.2, 6.2, 6.5): pay, growth, openings, top 3 skills, all-occupations 3.5% | 2025-35, released Aug 27, 2026 | public domain, cite BLS.
  - BEA Regional Price Parities, all items, metro, 2025 = 112.317 | read through FRED series RPPALL33100 on Dec 12, 2026; to be confirmed against BEA's table | public data, cite BEA.
  - Anthropic Economic Index, release 2025-03-27 (tasks 2025-02-10) | AI use labels | CC-BY.
  - Anthropic Economic Index, release 2026-06-26 (April and May 2026), global | context only | CC-BY.
- "Not loaded in version 1" list: local South Florida wages, BLS AI exposure, state outlook, live postings.
- Geography line: "One area: South Florida (Miami-Fort Lauderdale-West Palm Beach, CBSA 33100). Fort Lauderdale alone has no BEA price parity, so the price parity covers the whole metro."
- Tools used: static HTML, CSS and JavaScript; browser storage. Link: "Build team README". No O*NET row.
- Sample note: "Sample profiles and the sample resume are made up."
- Phone: table becomes stacked rows.

## 3. States summary
| Case | What shows |
|---|---|
| No profiles | New profile form |
| Profile with no record | Empty cards on My Record and Skills Map with link to the interview |
| Skipped question | "Skipped" + thin tag; field empty |
| Missing value | "Not available" (tag na) |
| Blank BLS exposure | "Not available" + BLS exposure note |
| No state outlook data | one note under the Paths table |
| No skills for matching | "No skills yet" in Match cells |
| Storage blocked or full | message with download advice (section 2.1) |
| Broken load file | plain error, nothing changed |

## 4. Open points
1. Gap questions use the "Do you have <skill>?" flow above; the product-manager should confirm it against Q8.
2. Resume upload: paste only is required; file upload is optional for the front end.
3. Paths below 600 px uses a card list; this is not in the mockup.
