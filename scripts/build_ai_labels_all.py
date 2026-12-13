#!/usr/bin/env python3
"""Anthropic Economic Index labels for every occupation in site/data/occupations.csv.
Usage: python3 -I scripts/build_ai_labels_all.py SITE_DATA_DIR AUG_CSV PCT_CSV TASKS_CSV
  AUG_CSV   = release_2025_03_27/automation_vs_augmentation_by_task.csv
  PCT_CSV   = release_2025_03_27/task_pct_v2.csv
  TASKS_CSV = release_2025_03_27/onet_task_statements.csv   (all from huggingface.co/datasets/Anthropic/EconomicIndex, CC-BY)
Same rules as docs/ai-labels.md (cutoffs set by Raquel, Dec 12): fewer than 3 classified tasks = Not enough data; AI use seen in under
15% of tasks = Insulated (so far); average automation share 40% or more = Replace-leaning; otherwise Augment.
Rows for the original 15 are rebuilt and must match the committed ones (checked). Tasks never seen in AI use are not written for new
occupations (file size); their count is still in tasks_total."""
import csv, sys, os, collections
D, aug_p, pct_p, tasks_p = sys.argv[1:5]
XW = {'15-1232': ('15-1151.00', 'O*NET 2010-SOC code for the same occupation, Computer User Support Specialists')}
aug = {r['task_name'].strip().lower(): {k: float(v) for k, v in r.items() if k != 'task_name'} for r in csv.DictReader(open(aug_p, encoding='utf-8'))}
pct = {r['task_name'].strip().lower(): float(r['pct']) for r in csv.DictReader(open(pct_p, encoding='utf-8'))}
bycode = collections.defaultdict(list)
for r in csv.DictReader(open(tasks_p, encoding='utf-8')): bycode[r['O*NET-SOC Code']].append(r)
occ = list(csv.DictReader(open(os.path.join(D, 'occupations.csv'), encoding='utf-8')))
old_labels = {r['soc']: r for r in csv.DictReader(open(os.path.join(D, 'ai-labels.csv'), encoding='utf-8'))}
old_tasks = list(csv.DictReader(open(os.path.join(D, 'ai-task-detail.csv'), encoding='utf-8')))
REL = 'Anthropic Economic Index, release 2025-03-27 (tasks from release 2025-02-10)'
HDR = ['soc', 'title', 'onet_codes_used', 'tasks_total', 'tasks_seen_in_ai_use', 'coverage', 'tasks_classified', 'automation_share', 'augmentation_share', 'label', 'label_reason', 'crosswalk_note', 'release']
L = []; T = []
for o in occ:
    soc = o['soc']
    if soc in XW: codes = [XW[soc][0]]; note = XW[soc][1]
    else: codes = [c for c in bycode if c.startswith(soc + '.')]; note = ''
    ts = [t for c in codes for t in bycode[c]]
    seen = 0; au_l = []; ag_l = []; rows = []
    for t in ts:
        k = t['Task'].strip().lower(); p = pct.get(k, 0.0); a = aug.get(k); mode = 'Not seen in AI use'
        if p > 0:
            seen += 1; mode = 'Seen, too few conversations to classify'
            if a and a['filtered'] < 1:
                f = a['filtered']; au = (a['directive'] + a['feedback_loop']) / (1 - f); ag = (a['task_iteration'] + a['validation'] + a['learning']) / (1 - f)
                au_l.append(au); ag_l.append(ag); mode = 'Mostly automation' if au > ag else 'Mostly augmentation'
        rows.append([soc, t['O*NET-SOC Code'], t['Task ID'], t['Task Type'], t['Task'], f'{p:.4f}' if p else '0', mode])
    n = len(ts); cov = seen / n if n else 0; nc = len(au_l)
    ma = sum(au_l) / nc if nc else None; mg = sum(ag_l) / nc if nc else None
    if n == 0: label = 'Not enough data'; why = 'No O*NET task list for this occupation in the Index'
    elif nc < 3: label = 'Not enough data'; why = f'Only {nc} tasks could be classified'
    elif cov < 0.15: label = 'Insulated (so far)'; why = f'AI use seen in {seen} of {n} tasks'
    elif ma >= 0.4: label = 'Replace-leaning'; why = f'Automation is {ma:.0%} of classified AI use'
    else: label = 'Augment'; why = f'Augmentation is {mg:.0%} of classified AI use'
    L.append([soc, o['title'], ';'.join(codes) or '', n, seen, f'{cov:.2f}', nc, '' if ma is None else f'{ma:.2f}', '' if mg is None else f'{mg:.2f}', label, why, note, REL])
    T.extend(rows if soc in old_labels else [r for r in rows if r[6] != 'Not seen in AI use'])
# the original 15 must come out exactly as committed
bad = 0
for r in L:
    if r[0] in old_labels:
        for h, v in zip(HDR, r):
            if str(old_labels[r[0]][h]) != str(v): bad += 1; print('MISMATCH', r[0], h, old_labels[r[0]][h], v)
print('original 15 mismatches:', bad)
if bad: sys.exit(1)
if '--dry' in sys.argv:
    print(collections.Counter(r[9] for r in L), 'task rows', len(T)); sys.exit(0)
with open(os.path.join(D, 'ai-labels.csv'), 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f); w.writerow(HDR); w.writerows(L)
with open(os.path.join(D, 'ai-task-detail.csv'), 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f); w.writerow(['soc', 'onet_code', 'task_id', 'task_type', 'task', 'share_of_ai_conversations', 'mode']); w.writerows(T)
print(collections.Counter(r[9] for r in L), 'task rows', len(T))
