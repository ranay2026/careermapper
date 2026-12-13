#!/usr/bin/env python3
"""Rebuild the expanded occupation data in site/data from the source files.
Usage: python3 -I scripts/build_occupation_data.py FLORIDA_CSV BLS_SKILLS_XLSX BLS_OCCUPATION_XLSX ONET_DB_DIR OUT_DIR [OEWS_MSA_XLSX]
OEWS_MSA_XLSX (optional) = MSA_M2025_dl.xlsx from oesm25ma.zip; keeps Miami-Fort Lauderdale-West Palm Beach (area 33100).
Sources: Florida DEO long-term projections 2024-2034; BLS Employment Projections 2025-35 (Skills.xlsx tables 6.2/6.5,
Occupation.xlsx table 1.2); O*NET 31.0 Database (CC BY 4.0). Numbers are copied from the sources, never computed by a model."""
import csv, sys, os, collections
import openpyxl

fl_csv, skills_x, occ_x, onet_dir, out = sys.argv[1:6]
oews_x = sys.argv[6] if len(sys.argv) > 6 else None
def rows(path, sheet=None):
    wb = openpyxl.load_workbook(path, read_only=True)
    ws = wb[sheet] if sheet else wb.active
    return list(ws.iter_rows(values_only=True))
def num(v):
    return '' if v in (None, '—', '-', '') else v
BLS = 'BLS Employment Projections 2025-35, released 2026-08-27'

fl = {r['OccCode']: r for r in csv.DictReader(open(fl_csv, encoding='utf-8'))}
t62 = rows(skills_x, 'Table 6.2'); t65 = rows(skills_x, 'Table 6.5')
h62 = t62[1]; col = {n: i for i, n in enumerate(h62)}
h65 = t65[1]; skill_cols = h65[2:]
pct = {r[1]: dict(zip(skill_cols, r[2:])) for r in t65[2:] if r[1]}
bls = {r[1]: r for r in t62[2:] if r[1] and not str(r[1]).endswith('000')}
t12 = rows(occ_x, 'Table 1.2'); h12 = {n: i for i, n in enumerate(t12[1])}
t12 = {r[1]: r for r in t12[2:] if r[1]}
keep = sorted(set(fl) & set(bls))

# existing 15 keep their order and custom group labels
old = list(csv.DictReader(open(os.path.join(out, 'occupations.csv'), encoding='utf-8')))
old_soc = [r['soc'] for r in old]
major = {}
for r in rows(occ_x, 'Table 1.2')[2:]:
    if r[1] and str(r[1]).endswith('0000') and r[1] != '00-0000':
        major[r[1][:2]] = (r[0] or '').strip().replace(' occupations', '')
order = old_soc + [s for s in keep if s not in old_soc]
with open(os.path.join(out, 'occupations.csv'), 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f); w.writerow(['soc', 'title', 'group'])
    g = {r['soc']: r['group'] for r in old}
    for s in order:
        w.writerow([s, fl[s]['Title'], g.get(s) or major.get(s[:2], '')])
# national
with open(os.path.join(out, 'national-occupations.csv'), 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f)
    w.writerow(['soc', 'title', 'employment_2025_thousands', 'employment_2035_thousands', 'percent_change_2025_35',
                'annual_openings_thousands', 'median_annual_wage_2025', 'typical_entry_education', 'release'])
    for s in order:
        r = bls[s]
        w.writerow([s, fl[s]['Title'], num(r[col['Employment, 2025']]), num(r[col['Employment, 2035']]),
                    num(r[col['Employment change, percent, 2025–35']]), num(r[col['Occupational openings, 2025–35 annual average']]),
                    num(r[col['Median annual wage, dollars, 2025']]), num(r[col['Typical education needed for entry']]),
                    BLS + ' (Table 6.2)'])
# top-3 skills
with open(os.path.join(out, 'bls-skills.csv'), 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f); w.writerow(['soc', 'skill', 'rank_in_top_3', 'percentile_rank_vs_all_occupations', 'release'])
    for s in order:
        for k, c in enumerate(['Top highest skill', 'Second highest skill', 'Third highest skill'], 1):
            sk = bls[s][col[c]]
            w.writerow([s, sk, k, num(pct.get(s, {}).get(sk)), 'BLS Employment Projections 2025-35 (Tables 6.2 and 6.5)'])
# Florida
with open(os.path.join(out, 'florida-outlook.csv'), 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f); w.writerow(['soc', 'base_employment', 'projected_employment', 'percent_change', 'annual_openings', 'period', 'source'])
    for s in order:
        r = fl[s]
        w.writerow([s, r['Base'], r['Projected'], r['PercentChange'], r['AvgAnnualOpenings'], r['BaseYear'] + '-' + r['ProjYear'],
                    'Florida long-term occupational projections (floridajobs.org)'])
# related occupations (O*NET 31.0), collapsed to 6-digit SOC, kept only where both ends are in our list
have = set(order)
rel = rows(os.path.join(onet_dir, 'Related Occupations.xlsx'))[1:]
seen = collections.OrderedDict()
for a, _, b, _, tier, idx in rel:
    a6, b6 = a[:7], b[:7]
    if a6 == b6 or a6 not in have or b6 not in have: continue
    tier = 'Primary' if tier.startswith('Primary') else 'Supplemental'
    key = (a6, b6)
    if key not in seen or (seen[key][0] == 'Supplemental' and tier == 'Primary'): seen[key] = (tier, idx)
with open(os.path.join(out, 'related-occupations.csv'), 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f); w.writerow(['soc', 'related_soc', 'tier', 'index', 'source'])
    for (a, b), (tier, idx) in sorted(seen.items(), key=lambda kv: (kv[0][0], 0 if kv[1][0] == 'Primary' else 1, kv[1][1])):
        w.writerow([a, b, tier, idx, 'O*NET 31.0 Database, Related Occupations (CC BY 4.0)'])
print(len(order), 'occupations;', len(seen), 'related links')

if oews_x:
    t = rows(oews_x, 'MSA_M2025_dl'); h = {n: i for i, n in enumerate(t[0])}
    def wage(v):
        try: return int(float(v))
        except (TypeError, ValueError): return ''   # '*' = not available, '#' = at or above the top code
    n = 0
    with open(os.path.join(out, 'local-wages.csv'), 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f)
        w.writerow(['soc', 'area', 'employment', 'annual_p10', 'annual_p25', 'annual_median', 'annual_p75', 'annual_p90', 'annual_mean', 'release'])
        for r in t[1:]:
            if str(r[h['AREA']]) != '33100' or r[h['O_GROUP']] != 'detailed' or r[h['OCC_CODE']] not in have: continue
            g = lambda c: wage(r[h[c]])
            w.writerow([r[h['OCC_CODE']], 'Miami-Fort Lauderdale-West Palm Beach, FL (33100)', g('TOT_EMP'), g('A_PCT10'), g('A_PCT25'), g('A_MEDIAN'),
                        g('A_PCT75'), g('A_PCT90'), g('A_MEAN'), 'BLS OEWS May 2025, metropolitan area estimates'])
            n += 1
    print(n, 'local wage rows')

# O*NET task statements for the occupations that have no Anthropic Economic Index task file (everything outside the original 15).
# Per occupation: up to 8 Core tasks with the highest O*NET importance rating (scale IM). No AI-use mode is attached.
# the original 15 keep their Anthropic Economic Index task rows for suggestions; every other occupation gets O*NET 31.0 tasks
aei_soc = {'11-3111', '11-3121', '13-1071', '13-1141', '13-1151', '13-1082', '13-1111', '13-1161', '15-2031', '15-2051', '15-1232', '41-3091', '43-1011', '43-4051', '43-6014'}
imp = {}
for r in rows(os.path.join(onet_dir, 'Task Ratings.xlsx'))[1:]:
    if r[4] == 'IM' and r[7] is not None: imp[(r[0], r[2])] = r[7]
by = collections.defaultdict(list)
for r in rows(os.path.join(onet_dir, 'Task Statements.xlsx'))[1:]:
    soc = r[0][:7]
    if soc in have and soc not in aei_soc and r[4] == 'Core' and (r[0], r[2]) in imp:
        by[soc].append((-imp[(r[0], r[2])], r[2], r[0], r[3]))
with open(os.path.join(out, 'onet-tasks.csv'), 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f); w.writerow(['soc', 'onet_code', 'task_id', 'task_type', 'task', 'importance'])
    n = 0
    for soc in sorted(by):
        for neg, tid, code, text in sorted(by[soc])[:8]:
            w.writerow([soc, code, tid, 'Core', text, -neg]); n += 1
print(n, 'O*NET task rows for', len(by), 'occupations')
