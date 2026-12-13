#!/usr/bin/env python3
"""BLS relative AI exposure category for every occupation in site/data/occupations.csv.
Usage: python3 -I scripts/build_ai_exposure.py SITE_DATA_DIR AI_EXPOSURE_CATEGORIES_XLSX
Source: https://www.bls.gov/emp/ind-occ-matrix/ai-exposure-categories.xlsx (BLS calls it SI exposure; the app keeps the word AI).
Categories are relative (Very high / High / Moderate / Low), not a prediction. The original 15 rows must match the committed ones (the old file had an unquoted comma in its release text; rewritten quoted)."""
import csv, sys, os, openpyxl
D, xl = sys.argv[1:3]
ws = openpyxl.load_workbook(xl, read_only=True).worksheets[0]
rows = list(ws.iter_rows(values_only=True)); hd = {n: i for i, n in enumerate(rows[1])}
bls = {r[1]: r for r in rows[2:] if r[1]}
old = {r['soc']: r for r in csv.DictReader(open(os.path.join(D, 'ai-exposure-outlook.csv'), encoding='utf-8'))}
REL = 'BLS Employment Projections 2025-35 (Table 1.2); BLS AI exposure categories (relative, 4 categories)'
base = next(iter(old.values()))['all_occupations_percent_change']
out = []; bad = 0
for o in csv.DictReader(open(os.path.join(D, 'occupations.csv'), encoding='utf-8')):
    r = bls.get(o['soc'])
    if not r or not r[hd['Relative SI exposure']]: continue
    row = [o['soc'], o['title'], r[hd['Relative SI exposure']], r[hd['Employment, 2025']], r[hd['Employment, 2035']],
           r[hd['Employment change, percent, 2025–35']], r[hd['Occupational openings, 2025–35, annual average']], base, REL]
    if o['soc'] in old:
        for h, v in zip(['soc', 'title', 'ai_exposure', 'employment_2025', 'employment_2035', 'percent_change', 'annual_openings', 'all_occupations_percent_change', 'release'], row):
            if h != 'release' and str(old[o['soc']][h]) != str(v): bad += 1; print('MISMATCH', o['soc'], h, old[o['soc']][h], v)
    out.append(row)
print('rows', len(out), 'original-15 mismatches', bad)
if bad: sys.exit(1)
with open(os.path.join(D, 'ai-exposure-outlook.csv'), 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f); w.writerow(['soc', 'title', 'ai_exposure', 'employment_2025', 'employment_2035', 'percent_change', 'annual_openings', 'all_occupations_percent_change', 'release']); w.writerows(out)
