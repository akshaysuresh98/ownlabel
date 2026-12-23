---
name: reporting
description: Write down the findings, then put them together with the analysis tables and charts into a single structured report.json — the final deliverable consumed by the web app.
---

# Reporting

<!-- This file has been changed from its original version. -->

The final step. You write what you concluded to `data/findings.json`. Then `build_report.py` puts it together with everything else you produced (`data/profile.json`, `data/analysis/*.csv` and the pictures in `charts/`) into `data/report.json`.

## Prerequisites

Before running, make sure you have:
- Run the `data-explorer` skill (`data/profile.json` exists).
- Saved your answer tables to `data/analysis/*.csv`.
- Rendered the supporting charts to `charts/*.png`.

## 1. Write the findings

Write `data/findings.json` from the numbers that your analysis printed:

```json
{
  "title": "Harbour is pulling ahead",
  "executive_summary": "Harbour is growing fastest. Its revenue rose 19% between the first and last four weeks, and pastry sales account for 97% of that.",
  "insights": [
    {
      "title": "Pastry did the work",
      "detail": "Harbour earned $4,457 more from pastry in the last four weeks than in the first four.",
      "metric": "Harbour pastry",
      "value": "+$4,457"
    }
  ],
  "recommendations": ["Find out what changed with pastry at Harbour, and try it at one other branch."]
}
```

- `title`: the finding itself, in at most 8 words. Not a topic such as "Sales analysis".
- `executive_summary`: 2 to 4 sentences. The first one answers the question.
- `insights`: 3 to 5, the most important first. `metric` says what the number measures, and `value` is the number with its unit.
- `recommendations`: 2 to 4 concrete next steps that follow from the findings.
- Write plainly, without jargon, in the language of the question.

In a follow-up you write the findings before you have seen the results. Build the sentences with f-strings from the values you computed, so that every number is real.

## 2. Build the report

```bash
python3 /.agents/skills/reporting/scripts/build_report.py \
  --workspace ./workspace \
  --question "Which categories and customers drive the most revenue?" \
  --dataset-name "Northwind Orders"
```

| Argument | Required | Description |
|----------|----------|-------------|
| `--workspace` | yes | Root workspace directory |
| `--question` | yes | The user's original business question |
| `--dataset-name` | no | Friendly dataset name (defaults to "Dataset") |
| `--charts` | no | Comma-separated `file:title` pairs to force chart order and titles; otherwise all PNGs in `charts/` are included, oldest first |

The script makes no network or model calls:

1. It reads `data/profile.json`, `data/findings.json` and every CSV in `data/analysis/`.
2. It lists the PNGs in `charts/`, with the numbers that `make_chart.py` saved next to each one.
3. It writes `data/report.json`. Anything missing from the findings is worked out from the analysis tables, so a report is ALWAYS produced, but a plain one.

## Output: `data/report.json`

See the **Output Contract** in `AGENTS.md`. Key points:
- `charts[].file` must point to a real PNG under `charts/`.
- `tables[]` are small (20 rows at most) display tables drawn from `data/analysis/*.csv`.

## Rules

- Never fabricate numbers. Every figure must trace back to the profile or an analysis table.
- If the data cannot answer the question, write `data/analysis/limitations.csv` with the columns `limitation`, `detail` and `required_data`, and run the script. The report then says what is missing.
