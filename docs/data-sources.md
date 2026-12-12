# Data sources

| File in data/ | Source | Year | Geography | Terms |
|---|---|---|---|---|
| occupations.csv | SOC codes used by BLS and O*NET | SOC 2018 | n/a | public |
| metros.csv | CBSA codes | n/a | metro | public |
| wages.csv | BLS Occupational Employment and Wage Statistics | May 2025 | metro | public domain; cite BLS |
| cost-of-living.csv | BEA Regional Price Parities | latest release available | metro | public domain; cite BEA |
| outlook.csv | Projections Central state projections (optional since Dec 12; the BLS file below covers growth) | 2024 to 2034 | state | cite source |
| ai-labels.csv and ai-task-detail.csv | Anthropic Economic Index (https://huggingface.co/datasets/Anthropic/EconomicIndex), pre-mapped by `build_ai_labels.py` | release 2025-03-27; tasks from 2025-02-10 | national | CC-BY; cite Anthropic |
| ai-exposure-outlook.csv | BLS Employment Projections, "AI exposure categories and 2025–35 employment projections" (https://www.bls.gov/emp/publications/ai-exposure-categories.htm) | 2025 to 2035 | national | public domain; cite BLS |
| occupation-skills.csv | O*NET database, Skills (importance) | current release | national | CC BY 4.0, attribution required |

## Rules
- Record the download date and release in this file when the data is added.
- Leave suppressed or missing values blank. Never fill them in.
- Check whether wage values are annual or hourly before loading.
- AI exposure is copied exactly as BLS labels it (Low, Moderate, High, Very high). BLS states exposure does not imply job loss, productivity gains, automation probability or wage effects; the app says the same and never calls it "risk".
- `all_occupations_percent_change` is the total-all-occupations growth from the same BLS file, used only for the Growing badge.
