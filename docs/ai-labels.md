# AI labels (pre-mapped, version 1 proof of concept)

Labels are computed ahead of time by `data/build_ai_labels.py` and stored in `data/ai-labels.csv` (one row per occupation) and `data/ai-task-detail.csv` (one row per O*NET task). The app only reads these files. No AI runs in the app.

## Source
Anthropic Economic Index (CC-BY), https://huggingface.co/datasets/Anthropic/EconomicIndex. Automation vs. augmentation by task and share of conversations by task from the 2025-03-27 release; O*NET task statements from the 2025-02-10 release. It measures how people actually used Claude on each task, not what AI could do in theory.

## How a label is made
1. Take the occupation's O*NET tasks.
2. For each task, check whether it shows up in AI conversations. If it does and has enough conversations, split its use into **automation** (directive, feedback loop) and **augmentation** (task iteration, validation, learning).
3. Roll up, every task counted equally:

| Label | Rule (cutoffs set by Raquel, Dec 12) |
|---|---|
| Not enough data | No task list for the occupation, or fewer than 3 tasks classified |
| Insulated (so far) | AI use seen in under 15% of the occupation's tasks |
| Replace-leaning | Average automation share of classified tasks is 40% or more (Augment needs 60%+ augmentation) |
| Augment | Everything else |

"So far" stays in the label: low AI use in this data is not proof AI can't do the work.

Why 60/40 (Raquel): lean pessimistic. The technology is moving fast, and the real barriers to augmentation or replacement are AI literacy and change management inside businesses, not what the technology can do.

## Results for the 15 occupations
11 labeled: 7 Augment (Training and Development Specialists moved here from Insulated at the 15% cutoff); 4 Replace-leaning (Human Resources Specialists 51% automation, Market Research Analysts 44%, Secretaries and Administrative Assistants 42%, First-Line Supervisors of Office Workers 41%). None are Insulated (so far). 4 Not enough data: Project Management Specialists, Data Scientists and Sales Representatives of Services have no task list in this O*NET version (these SOC codes are newer than it), and Management Analysts has only 2 classified tasks. Computer User Support Specialists uses the older code for the same occupation (15-1151.00).

## In the app
- **Paths:** an "AI use" column with the label. Tap it for the reason ("Augmentation is 69% of classified AI use") and a task list from `ai-task-detail.csv` grouped as Mostly automation, Mostly augmentation, Seen but unclassified, Not seen.
- **Skills drill-down:** under "Where this skill is used", count the labels of the occupations that list the skill in their top 10, e.g. "Used in 5 occupations: 3 Augment, 1 Replace-leaning, 1 Not enough data."
- **Note shown with every label:** "Based on how people used Claude on these tasks in early 2025 (Anthropic Economic Index). It shows patterns of use, not a prediction about jobs."
- **Next to BLS exposure:** two different measures, shown side by side, never combined into one number.
- **Resources page:** Economic Index attribution and release dates.

## Wording rules
Never "risk", "safe" or "will be replaced". Use the label names exactly as above.

## Older-code mapping (Dec 13)
The Index files use O*NET-SOC 2010 codes; the app uses 2019 codes. `scripts/build_ai_labels_all.py` finds each occupation's tasks through O*NET's 2010-to-2019 crosswalk (`scripts/onet-2010-to-2019-crosswalk.csv`). Split or merged older codes pass their tasks to the new occupation (column `mapped_from_older_code`, data only; the app does not flag it). Old "All Other" catch-all codes are never inherited into a different occupation. Brand-new occupations stay Not enough data.
Where the crosswalk left a previously labelled occupation at Not enough data (3: Environmental Engineers, Teachers and Instructors All Other, Recreational Therapists), the earlier prefix-match label is kept (`scripts/legacy/`, column `kept_earlier_label = yes`) and the Paths table shows an asterisk, explained on Resources (Raquel's call, Dec 13).
Result: 166 Augment, 104 Replace-leaning, 16 Insulated (so far), 464 Not enough data (286 labelled, was 234).
