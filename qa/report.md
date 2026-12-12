# QA report: round 1 (2026-12-12)
Method: site/ served locally, driven in headless Chrome (Playwright); node site/tests/core.test.js (28 checks pass); figures compared with docs/data CSVs.
Result of T01-T44: PASS 40, FAIL 3 (T04, T06, T08), NOT RUN 1 (T01, needs live URL; live half of T24 also not run).

## Failures
- T04: "I just help people" (4 words) accepted with no prompt. Owner: front-end (stages.question, wordCount < 4).
- T06: Coach question shows one step late (askOnce pushes after the card is drawn). Owner: front-end.
- T08: a self-reported skill with no example could be saved at level 3 (core accepts it; both dropdowns allow it). Owners: back-end (core.js) and front-end (dropdowns).

## Other defects
- D2 medium: "what matters most" question never asked (ivStage returns complete after the two-year goal).
- D3 medium: sample profiles hold skills outside the BLS 17 (Marcus: Negotiation, HRIS, Excel, Scheduling; Priya: Excel, Curriculum design).
- D4 low: Energy is never collected.
- D5 low: README link ../README.md breaks on Netlify.
- D6 blocking deploy: no netlify.toml or README deploy steps.
- D7 low: Quick mode still asks joy and drain; resume job keeps whole line as title; Keep both gives duplicate names; favicon 404.

## Not run
Live URL (T01, T24 live half), real phone hardware, screen reader.
Everything else (T02, T03, T05, T07, T09-T44, Load from file, Rename, Delete, Add more, Gap flow, 2026 panel) passed; see the full run notes in .claude/knowledge/qa-tester/notes.md.
