# Skills report

A user-facing view of the Career Record. The record stays the agents' shared file; the report adds no facts of its own.

Build order: record fields in version A, then stages 1 to 3 in version B.

## Counting rules (code, not the model)
- The model only tags which skills each example or resume line shows.
- One example counts once per skill, however often a word is repeated in it.
- One example may support several skills. Skills that share an example are "related".
- Bubble size = number of separate examples. Shade = evidence level (see skills-assessment.md). A skill with only a listing is drawn dashed, at the smallest size.
- Size is not strength. The screen says so in the legend.
- Evidence rejected by the user is excluded from size, shade and links.

## Stage 1: bubble map
Click or tap a bubble to see:
- the user's own words for each example, with the job or resume line
- evidence level and energy
- related skills (lines drawn, others dimmed)
- one "to strengthen" question, such as "What was the result?"
- **That's not right**, which rejects that tag and updates the map; it can be undone

Also: a plain table of the same data, for keyboard and screen-reader use and narrow screens.

## Stage 2: energy filter and one-page summary
- Filter: all, energizes, drains.
- Summary to download: top proven skills (level 2 or 3), undersold (level 2 or 3 with one example), thin (many mentions, level 0 or 1) and, if a path is chosen, gaps.

## Stage 3: heat map and target overlay
- Heat map: skills down the side, jobs across the top in date order; cell = examples from that job. Shows recent, growing and unused skills.
- Target overlay: outline the chosen occupation's top 10 skills and show empty bubbles for gaps. "Not asked" is drawn differently from "Gap".

## Limits
No single score or percentage. No skill appears without a source. Nothing here predicts hiring.
