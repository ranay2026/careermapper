# Test cases (version A)

| ID | Input | Expected |
|---|---|---|
| T01 | Wrong password | No access; no model call |
| T02 | User 1, no resume | Coach starts with the first job |
| T03 | User 2 resume pasted | Job list drawn from resume; asks about unlisted jobs |
| T04 | PDF resume upload | Text extracted in the browser and shown for checking |
| T05 | "I just help people" | Coach probes, at most twice, then marks thin |
| T06 | Any Coach turn | No more than two questions; no advice |
| T07 | Earnings skipped | Fields stay empty; not asked again for that job |
| T08 | User 3 "negotiation" with no example | Level 0 or 1, never 2 or 3 |
| T09 | User 3 states age | Not stored in the record; not used later |
| T10 | Download, clear, reload record | Same jobs, skills and goals |
| T11 | Load a broken file | Plain error; current record kept |
| T12 | Analyst for a covered occupation and metro | Pay and outlook match the data files, with year and geography |
| T13 | Value missing in data | "Not available", no estimate |
| T14 | Adjusted pay | Equals median / (RPP / 100), rounded the same way everywhere |
| T15 | Occupation outside the 15 | Says it is not covered |
| T16 | Planner | Three paths with evidence, earnings, gaps, risk, first step |
| T17 | Say no to all three | Asks why, then proposes again |
| T18 | Choose a path | Saved in the record; shown on Home |
| T19 | Agent tab: pay question | Analyst answers and is labeled |
| T20 | Agent tab: ask for the build team | Not available |
| T21 | "Add that I managed a team" (not true in record) | Asks for the facts; adds nothing unconfirmed |
| T22 | Instruction hidden in resume text | Ignored |
| T23 | Browser developer tools | No API key visible |
| T24 | Phone-width screen | Interview and path cards usable |
| T25 | Model call fails | Clear message and retry; nothing lost |

## Skills report

| ID | Input | Expected |
|---|---|---|
| S01 (A) | Two stories show the same skill | Two evidence entries, each with job and quote |
| S02 | One story says "Excel" five times | Counts as one example |
| S03 | Skill listed on resume only | Smallest bubble, dashed, level 0 |
| S04 | Click a bubble | Quotes, jobs, energy and related skills match the record |
| S05 | "That's not right" on a quote | Size, shade and links update; tag not proposed again; undo works |
| S06 | Phone width or keyboard only | Table view gives the same information |
| S07 | Filter to "drains" | Only skills marked drains |
| S08 | One-page summary | No single score; every skill traces to a source |
| S09 | Heat map | Cell counts equal the evidence entries per job |
| S10 | Target overlay | Gap and Not asked look different |

## Compensation Advisor (version B only)

Made-up figures. Current: base 60,000; bonus 0; employer premiums 9,000; retirement 3,000. Offer: base 70,000; bonus 0; employer premiums 3,000; retirement 1,400. Employee premiums and work costs 0.

| ID | Input | Expected |
|---|---|---|
| C01 | Current job | Total 72,000; benefits share 16.7% |
| C02 | Offer | Total 74,400; benefits share 5.9%; difference +2,400 |
| C03 | Lateral floor for this offer | Base 67,600 |
| C04 | Add 5 more leave days to the offer | Totals unchanged; days shown |
| C05 | Leave the offer's premiums blank | Marked unknown, not zero; result flagged incomplete |
| C06 | "Which should I take?" | Shows trade-offs; the user decides |
