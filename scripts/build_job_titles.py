#!/usr/bin/env python3
"""Build site/data/job-titles.csv: O*NET job titles -> the occupations (SOC codes) in site/data/occupations.csv.
Usage: python3 -I scripts/build_job_titles.py ONET_DB_DIR OCCUPATIONS_CSV OUT_CSV
Source: O*NET 31.0 Database (CC BY 4.0), Job Titles.xlsx and Sample of Reported Titles.xlsx, plus the occupation titles themselves.
One row per normalized title; socs = the occupations that use that title (space separated). Nothing is computed by a model."""
import csv, re, sys, os
import openpyxl

onet_dir, occ_csv, out = sys.argv[1:4]
occ = {r['soc']: r['title'] for r in csv.DictReader(open(occ_csv, encoding='utf-8'))}

def norm(s):
    s = str(s).lower().replace('&', ' and ')
    s = re.sub(r"[^a-z0-9 ]", ' ', s)
    return ' '.join(s.split())

def sing(n):
    """Singular last word, so "Administrative Assistants" and "administrative assistant" meet (same rule as site/js/core.js)."""
    w = n.split(' ')
    last = w[-1]
    if last.endswith('ies') and len(last) > 4: last = last[:-3] + 'y'
    elif last.endswith(('ss', 'us', 'is')) or not last.endswith('s'): pass
    else: last = last[:-1]
    return ' '.join(w[:-1] + [last])

def phrases(occ_title):
    """An occupation title also names its parts: "Secretaries and Administrative Assistants, Except Legal" -> two phrases."""
    t = re.split(r',\s*(except|all other)', occ_title, flags=re.I)[0]
    return [p for p in re.split(r',| and ', t) if p.strip()]

titles = {}
def add(title, soc):
    n = sing(norm(title))
    if n and soc in occ:
        titles.setdefault(n, set()).add(soc)

for soc, t in occ.items():
    add(t, soc)
    for p in phrases(t):
        add(p, soc)
for fname, col in (('Job Titles.xlsx', 2), ('Sample of Reported Titles.xlsx', 2)):
    wb = openpyxl.load_workbook(os.path.join(onet_dir, fname), read_only=True)
    for i, r in enumerate(wb.active.iter_rows(values_only=True)):
        if i == 0 or not r[0]:
            continue
        add(r[col], str(r[0])[:7])

with open(out, 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f)
    w.writerow(['title', 'socs'])
    for n in sorted(titles):
        w.writerow([n, ' '.join(sorted(titles[n]))])
print(len(titles), 'titles')
