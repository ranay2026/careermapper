# data-modeler notes

Data files are in docs/data/. Pay = BLS national median 2025; RPP 112.317 (BEA 2025, via FRED RPPALL33100, confirm against BEA). Growth baseline 3.5%. Skills = BLS 17, top 3 per occupation.

## Added 2026-12-12
- design/data-model.md is the contract. Wages are annual USD; employment/openings in thousands; percents are plain (5.5 = 5.5%).
- ai_exposure blank for all 15. ai-labels blanks in 3 "Not enough data" rows. aei-2026 automation+augmentation = 100.74 (13-1151) and 99.16 (43-6014): show as given.
- 9 of 15 occupations are Growing (> 3.5). 6 of 17 BLS skills are in no top 3.
- Sample JSON in site/data/samples/ (generated once; ids p-sample01..03). Additive record fields: jobs[].skipped, evidence[].source, earnings {amount,unit}, skill_checks (Gap needs owner rule, Q8).
- Run scripts with python3 -I; keep scripts outside the data folder.
