#!/usr/bin/env python3
# Copyright 2026 Google LLC
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
#     https://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.
#
# This file has been changed from its original version: it uses the findings the
# agent wrote, when there are any, and includes the numbers behind each chart.
"""Build a structured report.json for the data analyst.

Reads the profile, findings, analysis tables, and charts and writes a valid
report. This script intentionally performs no network or model calls so report
generation cannot hang after the analysis has completed.

The wording comes from data/findings.json. Anything missing from that file is
worked out from the analysis tables instead, so there is always a report.

Usage:
    python3 build_report.py --workspace ./workspace --question "..." --dataset-name "Northwind Orders"

Requires:
    pip install pandas

Output:
    {workspace}/data/report.json
"""

import argparse
import glob
import json
import os
from datetime import datetime

import pandas as pd

MAX_TABLE_ROWS = 20
MAX_INSIGHTS = 6
MAX_RECOMMENDATIONS = 8


def load_profile(workspace):
    path = os.path.join(workspace, "data", "profile.json")
    if os.path.exists(path):
        with open(path) as f:
            return json.load(f)
    return {}


def load_analysis_tables(workspace):
    """Return {name: DataFrame} for every CSV in data/analysis/."""
    tables = {}
    analysis_dir = os.path.join(workspace, "data", "analysis")
    if not os.path.isdir(analysis_dir):
        return tables
    for path in sorted(glob.glob(os.path.join(analysis_dir, "*.csv"))):
        name = os.path.splitext(os.path.basename(path))[0]
        try:
            tables[name] = pd.read_csv(path)
        except Exception as e:  # noqa: BLE001
            print(f"Warning: could not read {path}: {e}")
    return tables


def sentence(name):
    """total_by_branch as "Total by branch"."""
    text = str(name).replace("_", " ").strip()
    return text[:1].upper() + text[1:]


def clean_text(value):
    return value.strip() if isinstance(value, str) else ""


def load_findings(workspace, question):
    """Read what the agent concluded, in its own words.

    The file is set aside once it has been used. A follow-up question then never
    picks up the findings of the question before it, even if the agent forgets
    to write new ones.
    """
    fresh = os.path.join(workspace, "data", "findings.json")
    used = os.path.join(workspace, "data", "findings.used.json")
    try:
        if os.path.exists(fresh):
            with open(fresh, encoding="utf-8") as f:
                raw = json.load(f)
            with open(used, "w", encoding="utf-8") as f:
                json.dump({"question": question, "findings": raw}, f)
            os.remove(fresh)
        else:
            with open(used, encoding="utf-8") as f:
                saved = json.load(f)
            raw = saved["findings"] if saved.get("question") == question else {}
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as e:
        if os.path.exists(fresh):
            print(f"Warning: could not use findings.json: {e}")
        return {}
    if not isinstance(raw, dict):
        return {}

    insights = []
    for item in raw.get("insights") if isinstance(raw.get("insights"), list) else []:
        if not isinstance(item, dict) or not clean_text(item.get("title")):
            continue
        value = item.get("value")
        insights.append({
            "title": clean_text(item["title"]),
            "detail": clean_text(item.get("detail")),
            "metric": clean_text(item.get("metric")),
            "value": format_value(value) if isinstance(value, (int, float)) else clean_text(value),
        })
    recommendations = raw.get("recommendations")
    return {
        "title": clean_text(raw.get("title")),
        "executive_summary": clean_text(raw.get("executive_summary")),
        "insights": insights[:MAX_INSIGHTS],
        "recommendations": [
            clean_text(text)
            for text in (recommendations if isinstance(recommendations, list) else [])
            if clean_text(text)
        ][:MAX_RECOMMENDATIONS],
    }


def load_chart_numbers(workspace, file):
    """The JSON that make_chart.py saves next to each picture, if it is there."""
    path = os.path.join(workspace, os.path.splitext(file)[0] + ".json")
    try:
        with open(path, encoding="utf-8") as f:
            numbers = json.load(f)
        return numbers if isinstance(numbers, dict) else {}
    except (OSError, ValueError):
        return {}


def list_charts(workspace, charts_arg):
    """Return list of {file, title} for charts/*.png."""
    charts = []
    if charts_arg:
        for pair in charts_arg.split(","):
            if ":" in pair:
                file, title = pair.split(":", 1)
            else:
                file, title = pair, ""
            charts.append({"file": file.strip(), "title": title.strip()})
    else:
        charts_dir = os.path.join(workspace, "charts")
        # Oldest first, which is the order the agent drew them in.
        for path in sorted(glob.glob(os.path.join(charts_dir, "*.png")), key=os.path.getmtime):
            charts.append({"file": f"charts/{os.path.basename(path)}", "title": ""})
    for chart in charts:
        chart["numbers"] = load_chart_numbers(workspace, chart["file"])
        if not chart["title"]:
            name = os.path.splitext(os.path.basename(chart["file"]))[0]
            chart["title"] = clean_text(chart["numbers"].get("title")) or sentence(name)
    return charts


def build_display_tables(tables):
    out = []
    for name, df in tables.items():
        preview = df.head(MAX_TABLE_ROWS)
        out.append({
            "title": sentence(name),
            "columns": [str(c) for c in preview.columns],
            "rows": preview.astype(object).where(pd.notna(preview), None).values.tolist(),
            "caption": "",
        })
    return out


def format_value(value):
    """Format a scalar for a concise dashboard metric."""
    if pd.isna(value):
        return "N/A"
    if isinstance(value, float):
        return f"{value:,.2f}".rstrip("0").rstrip(".")
    return str(value)


def build_insights(tables):
    """Derive grounded highlights from the analysis tables."""
    insights = []
    def table_priority(item):
        name = item[0].lower()
        if "correlation" in name:
            return 99
        if "segment" in name and ("overview" in name or "summary" in name):
            return 0
        if "overview" in name or "summary" in name or "result" in name:
            return 1
        if "segment" in name:
            return 2
        return 3

    def metric_priority(column):
        name = str(column).lower()
        if name.startswith("total_") or "total" in name:
            return 0
        if any(token in name for token in ("value", "revenue", "sales", "profit", "distance")):
            return 1
        if name.startswith("avg_") or "average" in name or "mean" in name:
            return 2
        if "count" in name:
            return 3
        return 4

    for name, df in sorted(tables.items(), key=table_priority):
        if len(insights) >= 6 or df.empty:
            break
        if "correlation" in name.lower():
            continue
        numeric_cols = list(df.select_dtypes(include="number").columns)
        if not numeric_cols:
            continue
        label_col = df.columns[0]
        metric_cols = [column for column in numeric_cols if column != label_col]
        ranked_metrics = sorted(metric_cols or numeric_cols, key=metric_priority)
        for value_col in ranked_metrics[:2]:
            if len(insights) >= 6:
                break
            valid_values = df[value_col].dropna()
            if valid_values.empty:
                continue
            row = df.loc[valid_values.idxmax()]
            label = (
                format_value(row[label_col])
                if label_col != value_col
                else name.replace("_", " ")
            )
            value = format_value(row[value_col])
            readable_metric = str(value_col).replace("_", " ")
            insights.append({
                "title": f"Highest {readable_metric}",
                "detail": (
                    f"{label} has the highest {readable_metric} "
                    f"in {name.replace('_', ' ')} at {value}."
                ),
                "metric": sentence(readable_metric),
                "value": value,
            })
    return insights


def infer_chart_type(chart):
    if chart["numbers"].get("type"):
        return chart["numbers"]["type"]
    text = f"{chart.get('file', '')} {chart.get('title', '')}".lower()
    if any(token in text for token in ("trend", "progress", "timeline", "over time", "yearly", "monthly")):
        return "line"
    if any(token in text for token in ("share", "distribution", "composition", "mix")):
        return "pie"
    return "bar"


def extract_limitation(tables):
    """Return a structured limitation when a turn cannot answer the question."""
    for name, df in tables.items():
        if "limitation" not in name.lower() or df.empty:
            continue
        row = df.iloc[0]
        limitation = str(row.get(
            "limitation",
            "The question could not be answered from the available dataset.",
        ))
        detail = str(row.get("detail", "")).strip()
        required_data = str(row.get("required_data", "")).strip()
        return {
            "limitation": limitation,
            "detail": detail,
            "required_data": required_data,
        }
    return None


def build_chart(chart):
    entry = {
        "title": chart["title"],
        "file": chart["file"],
        "caption": "",
        "type": infer_chart_type(chart),
    }
    if chart["numbers"].get("rows"):
        entry["data"] = chart["numbers"]
    return entry


def build_report(question, dataset_name, profile, findings, tables, charts):
    print("Building the report from the analysis outputs...", flush=True)
    limitation = extract_limitation(tables)
    insights = build_insights(tables) if not limitation else [{
        "title": "Data limitation",
        "detail": limitation["detail"] or limitation["limitation"],
        "metric": "Status",
        "value": "Insufficient data",
    }]
    if limitation:
        executive_summary = limitation["limitation"]
        if limitation["detail"] and limitation["detail"] != limitation["limitation"]:
            executive_summary += f" {limitation['detail']}"
    elif insights:
        executive_summary = f"{insights[0]['detail']} The charts and tables show the rest."
    else:
        executive_summary = (
            "The data was processed, but it did not produce a table of numbers to "
            "rank. The charts and tables show what was found."
        )
    # A limitation always wins: the report must say so when the data has no answer.
    said = {} if limitation else findings
    return {
        "dataset_name": dataset_name,
        "question": question,
        "title": said.get("title") or f"Analysis: {dataset_name}",
        "executive_summary": said.get("executive_summary") or executive_summary,
        "insights": said.get("insights") or insights,
        "charts": [build_chart(c) for c in charts],
        "tables": build_display_tables(tables),
        "methodology": (
            f"Profiled {profile.get('row_count', 'N/A')} rows across "
            f"{profile.get('column_count', 'N/A')} columns, then aggregated with Pandas."
        ),
        "recommendations": (
            [f"Provide the following data: {limitation['required_data']}"]
            if limitation and limitation["required_data"]
            else said.get("recommendations") or [
                "Check the leading figures against what you know before acting on them.",
                "Look through the tables for changes or gaps that the summary does not mention.",
            ]
        ),
        "generated_at": datetime.now().strftime("%Y-%m-%d"),
    }


def main():
    parser = argparse.ArgumentParser(description="Build the final analysis report.json")
    parser.add_argument("--workspace", required=True)
    parser.add_argument("--question", required=True)
    parser.add_argument("--dataset-name", default="Dataset")
    parser.add_argument("--charts", default="", help="Comma-separated file:title pairs")
    args = parser.parse_args()

    print("=== Data analyst: building the report ===\n")
    profile = load_profile(args.workspace)
    findings = load_findings(args.workspace, args.question)
    tables = load_analysis_tables(args.workspace)
    charts = list_charts(args.workspace, args.charts)
    print(f"Loaded profile ({profile.get('row_count', '?')} rows), "
          f"{'findings, ' if findings else 'no findings, '}"
          f"{len(tables)} analysis table(s), {len(charts)} chart(s).")

    output_path = os.path.join(args.workspace, "data", "report.json")
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    report = build_report(args.question, args.dataset_name, profile, findings, tables, charts)

    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2, default=str)
    print(f"\nReport saved to {output_path}", flush=True)
    print(f"  Insights: {len(report.get('insights', []))}, "
          f"Charts: {len(report.get('charts', []))}, "
          f"Tables: {len(report.get('tables', []))}")


if __name__ == "__main__":
    main()
