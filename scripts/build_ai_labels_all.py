#!/usr/bin/env python3
"""Anthropic Economic Index labels for every occupation in site/data/occupations.csv.
Usage: python3 -I scripts/build_ai_labels_all.py SITE_DATA_DIR AUG_CSV PCT_CSV TASKS_CSV [XW_CSV] [--dry]
  XW_CSV    = scripts/onet-2010-to-2019-crosswalk.csv (default; O*NET Resource Center "2010 to 2019 Crosswalk", 1,164 rows).
  AUG_CSV   = release_2025_03_27/automation_vs_augmentation_by_task.csv
  PCT_CSV   = release_2025_03_27/task_pct_v2.csv
  TASKS_CSV = release_2025_03_27/onet_task_statements.csv   (all from huggingface.co/datasets/Anthropic/EconomicIndex, CC-BY)
Same rules as docs/ai-labels.md (cutoffs set by Raquel, Dec 12): fewer than 3 classified tasks = Not enough data; AI use seen in under
15% of tasks = Insulated (so far); average automation share 40% or more = Replace-leaning; otherwise Augment.
The AEI task files use O*NET-SOC 2010 codes and the app uses 2019 codes, so each occupation's tasks are found through the crosswalk:
every 2019 code under the occupation takes the tasks of the 2010 code(s) it came from. Where one old code was split into several new codes, or
several old codes were merged, the new occupation inherits those tasks and the label is flagged mapped_from_older_code = yes (with a note).
Old "All Other" catch-all codes are never inherited into a different occupation. Brand-new occupations with no old tasks stay Not enough data.
Every task is written, including tasks never seen in AI use."""
import csv, sys, os, collections
args = [a for a in sys.argv[1:] if not a.startswith('--')]
D, aug_p, pct_p, tasks_p = args[:4]
xw_p = args[4] if len(args) > 4 else os.path.join(os.path.dirname(os.path.abspath(__file__)), 'onet-2010-to-2019-crosswalk.csv')
new2old = collections.defaultdict(set); old2new = collections.defaultdict(set); old_title = {}
for r in csv.DictReader(open(xw_p, encoding='utf-8')):
    new2old[r['onet_2019_code']].add(r['onet_2010_code']); old2new[r['onet_2010_code']].add(r['onet_2019_code']); old_title[r['onet_2010_code']] = r['onet_2010_title']
aug = {r['task_name'].strip().lower(): {k: float(v) for k, v in r.items() if k != 'task_name'} for r in csv.DictReader(open(aug_p, encoding='utf-8'))}
pct = {r['task_name'].strip().lower(): float(r['pct']) for r in csv.DictReader(open(pct_p, encoding='utf-8'))}
bycode = collections.defaultdict(list)
for r in csv.DictReader(open(tasks_p, encoding='utf-8')): bycode[r['O*NET-SOC Code']].append(r)
occ = list(csv.DictReader(open(os.path.join(D, 'occupations.csv'), encoding='utf-8')))
old_labels = {r['soc']: r for r in csv.DictReader(open(os.path.join(D, 'ai-labels.csv'), encoding='utf-8'))}
old_tasks = list(csv.DictReader(open(os.path.join(D, 'ai-task-detail.csv'), encoding='utf-8')))
REL = 'Anthropic Economic Index, release 2025-03-27 (tasks from release 2025-02-10)'
HDR = ['soc', 'title', 'onet_codes_used', 'tasks_total', 'tasks_seen_in_ai_use', 'coverage', 'tasks_classified', 'automation_share', 'augmentation_share', 'label', 'label_reason', 'crosswalk_note', 'release', 'mapped_from_older_code', 'kept_earlier_label']
LEG = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'legacy')
leg_labels = {r['soc']: r for r in csv.DictReader(open(os.path.join(LEG, 'ai-labels-prefix-match.csv'), encoding='utf-8'))}
leg_tasks = collections.defaultdict(list)
for r in csv.DictReader(open(os.path.join(LEG, 'ai-task-detail-prefix-match.csv'), encoding='utf-8')): leg_tasks[r['soc']].append(list(r.values()))
KEPT_NOTE = 'Kept from the earlier match: the crosswalk found too little data for this occupation, so it keeps the label it had when tasks were matched by code prefix.'
L = []; T = []
for o in occ:
    soc = o['soc']
    new_codes = sorted(c for c in new2old if c.startswith(soc + '.'))
    olds = {c for n in new_codes for c in new2old[n]}
    olds = {c for c in olds if c in bycode and (c in new_codes or 'all other' not in old_title[c].lower())}
    if not new_codes: olds = {c for c in bycode if c.startswith(soc + '.')}  # app code from the older SOC with no 2019 code: use its own 2010 tasks directly
    codes = sorted(olds); note = ''; mapped = 'yes' if new_codes and any(c not in new_codes for c in codes) else ''
    if mapped:
        ch = sorted(c for c in codes if c not in new_codes)
        split = any(len(old2new[c]) > 1 for c in ch); merged = any(len(new2old[n] & olds) > 1 for n in new_codes)
        what = 'split one older code into several occupations' if split else ''
        if merged: what += (' and ' if what else '') + 'merged several older codes into one'
        if not what: what = 'renumbered the occupation'
        note = ('Mapped from older O*NET code' + ('s ' if len(ch) > 1 else ' ') + ', '.join(ch) + '. In 2019 O*NET ' + what + ', so this label uses the older code\'s tasks and may fit this occupation less closely.')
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
    L.append([soc, o['title'], ';'.join(codes) or '', n, seen, f'{cov:.2f}', nc, '' if ma is None else f'{ma:.2f}', '' if mg is None else f'{mg:.2f}', label, why, note, REL, mapped, ''])
    prev = leg_labels.get(soc)
    if label == 'Not enough data' and prev and prev['label'] != 'Not enough data':
        L[-1] = [prev[h] for h in HDR[:13]] + ['', 'yes']; L[-1][11] = KEPT_NOTE; rows = [[soc] + r[1:] for r in leg_tasks[soc]]
    T.extend(rows)
# Compare against the committed labels. The original 15 (first 15 rows of occupations.csv) came from the exact-code rebuild; the crosswalk may
# legitimately change some of them (e.g. Data Scientists and Project Management Specialists are 2019 codes with no 2010 tasks of their own).
# Differences are listed, not failed, so every change is visible before anything is committed.
old_by = leg_labels; changed = []
for r in L:
    o = old_by.get(r[0])
    if o and any(str(o[h]) != str(v) for h, v in zip(HDR, r) if h in ('label', 'tasks_total', 'tasks_classified')):
        changed.append((r[0], r[1], o['label'], o['tasks_total'], r[9], r[3]))
print('labels/tasks changed vs committed:', len(changed))
for c in changed: print('  CHANGED', *c)
if '--dry' in sys.argv:
    print(collections.Counter(r[9] for r in L), 'task rows', len(T), 'mapped', sum(1 for r in L if r[13]), collections.Counter(r[9] for r in L if r[13])); sys.exit(0)
with open(os.path.join(D, 'ai-labels.csv'), 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f); w.writerow(HDR); w.writerows(L)
with open(os.path.join(D, 'ai-task-detail.csv'), 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f); w.writerow(['soc', 'onet_code', 'task_id', 'task_type', 'task', 'share_of_ai_conversations', 'mode']); w.writerows(T)
print(collections.Counter(r[9] for r in L), 'task rows', len(T), 'mapped', sum(1 for r in L if r[13]), collections.Counter(r[9] for r in L if r[13]))
