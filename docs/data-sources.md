# Data sources

| File in data/ | Source | Year | Geography | Terms |
|---|---|---|---|---|
| occupations.csv | SOC codes used by BLS and O*NET | SOC 2018 | n/a | public |
| metros.csv | CBSA codes; one row since Dec 12 (33100, shown as "South Florida") | n/a | metro | public |
| wages.csv | BLS OEWS metro wages. **Empty since Dec 12; not loaded, not shown, never estimated** | May 2025 | metro | public domain; cite BLS |
| cost-of-living.csv | BEA all-items Regional Price Parity for Miami-Fort Lauderdale-West Palm Beach (CBSA 33100): 112.317. Read through FRED series RPPALL33100 on Dec 12, 2026; to be confirmed against BEA's table. Fort Lauderdale alone has no parity, so it applies to the whole metro | 2025 | metro | public domain; cite BEA |
| outlook.csv | Projections Central state projections (optional since Dec 12; the BLS file below covers growth) | 2024 to 2034 | state | cite source |
| ai-labels.csv and ai-task-detail.csv | Anthropic Economic Index (https://huggingface.co/datasets/Anthropic/EconomicIndex), pre-mapped by `scripts/build_ai_labels_all.py`; Index tasks use O*NET-SOC 2010 codes, linked to current codes with `scripts/onet-2010-to-2019-crosswalk.csv` (O*NET Resource Center 2010-to-2019 crosswalk, CC BY 4.0) | release 2025-03-27; tasks from 2025-02-10 | national | CC-BY; cite Anthropic |
| ai-exposure-outlook.csv | BLS Employment Projections, "AI exposure categories and 2025–35 employment projections" (https://www.bls.gov/emp/publications/ai-exposure-categories.htm) | 2025 to 2035 | national | public domain; cite BLS |
| occupation-skills.csv | O*NET Skills. **Empty since Dec 12; unused** (attribution needed only if O*NET data is added) | n/a | national | CC BY 4.0 |
| national-occupations.csv | BLS national median annual wage (dollars), employment and annual openings (thousands), typical entry education | 2025 | national | public domain; cite BLS |
| bls-skill-names.csv and bls-skills.csv | BLS Employment Projections 2025-35, Tables 6.2 and 6.5: 17 skill names; top 3 skills per occupation | 2025 to 2035 | national | public domain; cite BLS |
| job-titles.csv | O*NET 31.0 Job Titles and Sample of Reported Titles, plus the occupation titles themselves, mapped to the 750 occupations by `scripts/build_job_titles.py`. Used only to read the job titles a person typed (exact match, singular/plural, a leading Senior/Junior/Lead or trailing I/II/III) and find O*NET Related Occupations of those jobs | 31.0 (Aug 2026) | national | CC BY 4.0; cite O*NET |
| aei-2026-context.csv | Anthropic Economic Index, June 2026 release (global, Claude.ai, Apr to May 2026); values are estimates; context only | 2026 | global | CC-BY; cite Anthropic |

## Rules
- Record the download date and release in this file when the data is added.
- Leave suppressed or missing values blank. Never fill them in.
- Check whether wage values are annual or hourly before loading.
- AI exposure is copied exactly as BLS labels it (Low, Moderate, High, Very high); the categories are relative to other occupations. Source: BLS "AI exposure categories" xlsx published with the 2025-35 projections (last modified Nov 30 2026); `release` column: "BLS Employment Projections 2025-35 (Table 1.2); BLS AI exposure categories (relative, 4 categories)". A blank or unknown value shows "Not available". Never combined with the Anthropic Economic Index label. BLS states exposure does not imply job loss, productivity gains, automation probability or wage effects; the app says the same and never calls it "risk".
- `all_occupations_percent_change` is the total-all-occupations growth from the same BLS file, used only for the Growing badge.
