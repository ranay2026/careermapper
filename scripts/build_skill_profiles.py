#!/usr/bin/env python3
"""Build site/data/bls-skill-percentiles.csv: all 17 BLS skills for every occupation in site/data/occupations.csv.
Usage: python3 -I scripts/build_skill_profiles.py BLS_SKILLS_XLSX OCCUPATIONS_CSV OUT_CSV
Source: BLS Employment Projections 2025-35, Skills.xlsx, Table 6.5 "Percentile rank of detailed occupations by skill" (public domain).
Values are copied as published (0 to 100); blanks stay blank. Nothing is computed or filled in."""
import csv, sys
import openpyxl

xlsx, occ_csv, out = sys.argv[1:4]
occ = [r['soc'] for r in csv.DictReader(open(occ_csv, encoding='utf-8'))]
ws = openpyxl.load_workbook(xlsx, read_only=True)['Table 6.5']
rows = list(ws.iter_rows(values_only=True))
head = list(rows[1]); skills = head[2:]
by = {r[1]: r[2:] for r in rows[2:] if r[1]}
with open(out, 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f); w.writerow(['soc'] + skills)
    for s in occ:
        v = by.get(s)
        w.writerow([s] + ([('' if x in (None, '—', '-') else x) for x in v] if v else [''] * len(skills)))
print(len(occ), 'occupations,', len(skills), 'skills')
