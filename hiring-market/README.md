# Strategy hiring in India, 2026

What do employers ask for when they hire for strategy roles in India? [Open the dashboard](https://pg19-stack.github.io/ai-work-samples/hiring-market/).

**What it found, from 118 job ads**
- 47% ask for data analysis and 42% for work with senior leaders.
- 33% mention AI. 5% mention SQL.

| File | What it is |
|---|---|
| `index.html` | The finished dashboard, in one file |
| `analysis.sql` | The SQL behind each figure |
| `strategy_hiring.db` | SQLite database: 972 roles, 125 ads read (886 and 118 in India) |
| `pipeline/` | Scripts that collect the ads, build the database and write the page |

To rebuild the page from the database, run `python pipeline/3_build_dashboard.py`. Steps 1 and 2 need the role list and the ad text. Neither is included, because the text belongs to the employers.

## How it was checked
Early results counted company marketing lines as "AI". Checking the matches found them, and they were removed. The figures on the page were then compared with the database.

## Limits
- Accenture, Deloitte and EY supply 68 of the 118 ads. The dashboard can give each employer equal weight instead.
- Many ads had closed or could not be read, so this is a sample and not the whole market.
- A mention is not always a requirement.

Built with Claude.
