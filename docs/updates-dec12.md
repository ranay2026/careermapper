# Updates of Dec 12 (read this after project-brief.md; where they differ, this file wins)

These are Raquel's decisions from Dec 12. They change data and scope only. The core rule is unchanged: no agent or screen assumes skills or experience the user did not provide, and numbers come from `docs/data/`, never from the model.

## 1. One metro, not three
- The app compares **one area: Miami-Fort Lauderdale-West Palm Beach, FL (CBSA 33100)**, called "South Florida" on screen. `data/metros.csv` has this one row.
- Fort Lauderdale alone has no BEA price parity, so say "the whole metro" where the price parity is shown.
- The three sample profiles all use this metro. Their old metros (Tampa, Atlanta) in `sample-users/` no longer apply.
- Tests that mention "each metro" or "three metros" apply to this one.

## 2. Pay and cost of living
- **Pay shown = BLS national median annual wage, 2025**, from `data/national-occupations.csv`. Metro wages are not loaded (`wages.csv` stays empty); do not show or estimate them.
- **Cost-adjusted pay = national median / (RPP / 100)**, with RPP = 112.317 (BEA all-items regional price parity for the metro, 2025, in `data/cost-of-living.csv`). Round to whole dollars the same way everywhere.
- The column heading and a note must say this is *what the national median would buy at South Florida prices*, not local pay.
- Record in `data-sources.md`: price parity value read through FRED series RPPALL33100 on Dec 12, 2026; to be confirmed against BEA's table.

## 3. Skills: the BLS list of 17, not the O*NET 35
- Skill names come from `data/bls-skill-names.csv`: Adaptability, Computers and information technology, Creativity and innovation, Critical and analytical thinking, Customer service, Detail oriented, Fine motor, Interpersonal, Leadership, Mathematics, Mechanical, Physical strength and stamina, Problem solving and decision making, Project management, Science, Speaking and listening, Writing and reading.
- Each occupation's **top 3 BLS skills** are in `data/bls-skills.csv` (source: BLS Employment Projections 2025-35, Tables 6.2 and 6.5; public domain, cite BLS).
- Matching (Shown / Partly shown / Gap / Not asked) runs against those **top 3**, not a top 10. The four labels, evidence levels 0 to 3 and all other rules in `skills-assessment.md` stay.
- "Where this skill is used" counts occupations whose top 3 include the skill. `occupation-skills.csv` (O*NET) stays empty and unused. The O*NET attribution is not needed unless O*NET data is added later.

## 4. Growth
- `data/ai-exposure-outlook.csv` now holds BLS 2025-35 growth for all 15 occupations. The all-occupations figure is **3.5%**. **Growing** = `percent_change` above 3.5.
- The `ai_exposure` column is blank: the BLS exposure file is not loaded. Show "Not available" and the note. Never estimate it.
- `national-occupations.csv` also has employment and annual openings (in thousands) and typical entry education.

## 5. AI labels
- Keep the labels in `ai-labels.csv` exactly as they are (Augment, Replace-leaning, Insulated (so far), Not enough data). Never "risk".
- New: `data/aei-2026-context.csv` holds the Anthropic Economic Index June 2026 release per occupation (global, Claude.ai, Apr to May 2026): share of conversations, work-use share, **estimated** time alone vs. with AI, AI autonomy, automation / augmentation split. Show it in the occupation detail panel as context only, marked global and "estimated", with the note that the label comes from the 2025 task roll-up and the 2026 split needs new cutoffs before it can set a label. Do not combine it with the label or with BLS exposure into one number.

## 6. UI reference
`mockup/index.html` is the approved clickable mockup (Priya Placeholder, made-up). Match its screens, wording and layout for Home, Interview, My Record, Skills Map and Paths. The mockup's **Agents** and **Gap Plan** tabs are roadmap items: do not build them (they are not in version 1).
- The mockup also adds, for version 1: after the interview the user can **Add more** to any job, and **Add a job or project** later; the skill tags suggested by keyword are ticked by the user.

## 7. Tests
- `docs/test-cases.md` T01 to T41 still apply, with these changes: T17 to T20 use the one metro, national median pay and the top 3 BLS skills; T20 counts add up to 3; T22 loads the three sample profiles in the one metro; T36 lists occupations whose top 3 include the skill.
- Add T42: every pay figure equals `national-occupations.csv` median, and adjusted pay equals median / 1.12317 rounded. T43: the page states the national-median-at-local-prices caveat. T44: "Add more" to a job updates the Skills Map and Paths match counts.
- `docs/future/test-cases-later.md` is version B; do not run it.
