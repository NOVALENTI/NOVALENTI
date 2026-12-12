# Support Operations Analytics

**[Try the interactive browser application](https://novalenti-workbench.onrender.com/#analytics)** — no installation required. This browser implementation complements the repository's original software.


**Operations intelligence toolkit | SQL · Python · data analysis · business operations**

## Business question

Which support queue needs attention first? A manager can use ticket volume, backlog, average resolution time and the share of resolved tickets closed within 24 hours to prioritize investigation.

## Results

The following results come from 12 fictional tickets (four per category). These are not employer or customer records.

| Queue | Tickets | Resolved | Backlog | Avg. resolution | Resolved within 24h |
| --- | ---: | ---: | ---: | ---: | ---: |
| Technical | 4 | 3 | 1 | 30.7 hours | 33.3% |
| Billing | 4 | 3 | 1 | 12.7 hours | 66.7% |
| Account | 4 | 3 | 1 | 12.0 hours | 100% |

**Finding:** All three queues have a 75% resolution rate, but technical support takes much longer to resolve tickets. Resolution rate alone hides that difference.

**Recommended next step:** Investigate technical ticket complexity, escalation delays and staffing before changing resource allocation. Review a larger sample and include the age of unresolved tickets before drawing operational conclusions.

## Analyze your own CSV

```bash
python analytics.py --csv tickets.csv --target-hours 24
```

Required columns: id, category, opened_date (ISO date), resolution_hours (blank for open tickets), resolved (0 or 1). The application validates incoming records, rejects duplicate IDs, calculates queue performance and opening-week cohorts, and identifies the queue with the lowest target attainment. JSON output can feed reporting workflows. Without a CSV, the bundled fictional data is used. Opening-week cohorts describe current status, not historical weekly closures.

## Reproduce the report

Run the following command from this directory with Python 3.10 or newer:

```bash
python support_metrics.py
```

The script creates an in-memory SQLite database, validates record consistency, aggregates records with SQL and checks all report values against expected results. No dependencies or external services are required.

[View the Python and SQL source](support_metrics.py).

## Metric definitions and limitations

- Resolution rate: resolved tickets divided by all tickets in the sample.
- Backlog: tickets not resolved at the sample snapshot.
- Average resolution time: resolved tickets only.
- Within 24 hours: resolved tickets closed in 24 hours or less, divided by resolved tickets; this is an illustrative target, not a formal SLA compliance measure.
- The small synthetic dataset is designed for demonstration and does not represent actual business performance.

This AI-assisted portfolio sample was prepared for Valentino Herrera's professional profile. The original report script includes expected-value checks; the expanded CSV workflow has not yet been independently executed in this session. It is a learning and discussion example, not evidence of work performed for a past employer.
