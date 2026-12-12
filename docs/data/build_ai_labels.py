"""Pre-map Anthropic Economic Index task data to one AI label per occupation.
Run once, offline: python3 build_ai_labels.py <docs/data folder> <folder with the three source files>
Source files (CC-BY), saved as: aug.txt = release_2025_03_27/automation_vs_augmentation_by_task.csv,
pct.txt = release_2025_03_27/task_pct_v2.csv, tasks.txt = release_2025_02_10/onet_task_statements.csv
from https://huggingface.co/datasets/Anthropic/EconomicIndex . The app never runs this; it reads ai-labels.csv.
Cutoffs are DRAFT (see docs/ai-labels.md)."""
import csv,sys,collections
R=sys.argv[2].rstrip('/')+'/'; D=sys.argv[1]
XW={'15-1232':('15-1151.00','O*NET 2010-SOC code for the same occupation, Computer User Support Specialists')}
aug={r['task_name'].strip().lower():{k:float(v) for k,v in r.items() if k!='task_name'} for r in csv.DictReader(open(R+'aug.txt'))}
pct={r['task_name'].strip().lower():float(r['pct']) for r in csv.DictReader(open(R+'pct.txt'))}
bycode=collections.defaultdict(list)
for r in csv.DictReader(open(R+'tasks.txt')): bycode[r['O*NET-SOC Code']].append(r)
occ=list(csv.DictReader(open(D+'/occupations.csv')))
REL='Anthropic Economic Index, release 2025-03-27 (tasks from release 2025-02-10)'
L=[];T=[]
for o in occ:
    soc=o['soc']
    if soc in XW: codes=[XW[soc][0]]; note=XW[soc][1]
    else:
        codes=[c for c in bycode if c.startswith(soc+'.')]; note=''
    ts=[t for c in codes for t in bycode[c]]
    seen=0;au_l=[];ag_l=[]
    for t in ts:
        k=t['Task'].strip().lower(); p=pct.get(k,0.0); a=aug.get(k); mode='Not seen in AI use'
        if p>0:
            seen+=1; mode='Seen, too few conversations to classify'
            if a and a['filtered']<1:
                f=a['filtered']; au=(a['directive']+a['feedback_loop'])/(1-f); ag=(a['task_iteration']+a['validation']+a['learning'])/(1-f)
                au_l.append(au);ag_l.append(ag); mode='Mostly automation' if au>ag else 'Mostly augmentation'
        T.append([soc,t['O*NET-SOC Code'],t['Task ID'],t['Task Type'],t['Task'],f'{p:.4f}' if p else '0',mode])
    n=len(ts); cov=seen/n if n else 0; nc=len(au_l)
    ma=sum(au_l)/nc if nc else None; mg=sum(ag_l)/nc if nc else None
    if n==0: label='Not enough data'; why='No O*NET task list for this occupation in the Index'
    elif nc<3: label='Not enough data'; why=f'Only {nc} tasks could be classified'
    elif cov<0.15: label='Insulated (so far)'; why=f'AI use seen in {seen} of {n} tasks'
    elif ma>=0.4: label='Replace-leaning'; why=f'Automation is {ma:.0%} of classified AI use'
    else: label='Augment'; why=f'Augmentation is {mg:.0%} of classified AI use'
    L.append([soc,o['title'],';'.join(codes) or '',n,seen,f'{cov:.2f}',nc,'' if ma is None else f'{ma:.2f}','' if mg is None else f'{mg:.2f}',label,why,note,REL])
with open(D+'/ai-labels.csv','w',newline='') as f:
    w=csv.writer(f); w.writerow(['soc','title','onet_codes_used','tasks_total','tasks_seen_in_ai_use','coverage','tasks_classified','automation_share','augmentation_share','label','label_reason','crosswalk_note','release']); w.writerows(L)
with open(D+'/ai-task-detail.csv','w',newline='') as f:
    w=csv.writer(f); w.writerow(['soc','onet_code','task_id','task_type','task','share_of_ai_conversations','mode']); w.writerows(T)
for x in L: print(x[0],x[1][:35],x[3],x[4],x[6],x[7],x[8],x[9],'|',x[10])
print(len(T))
