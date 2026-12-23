# SPDX-License-Identifier: Apache-2.0
"""Rebuilds the sample file and the example report in public/example.

The sales figures are made up, with a fixed seed so that they never change. The
report is not made up: it goes through the same make_chart.py and
build_report.py that the agent uses, and every number in the text below is
worked out from the data.

    pip install -r agent/requirements.txt
    python scripts/example.py
"""

from datetime import date, timedelta
import csv
import json
import math
from pathlib import Path
import random
import shutil
import subprocess
import sys
import tempfile

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "example"
SKILLS = ROOT / "agent" / "skills"
SAMPLE = "bakery-sales.csv"
QUESTION = "Which branch is growing fastest, and what is behind it?"

FIRST_DAY = date(2025, 1, 6)
DAYS = 84
PRICE = {"Bread": 4.2, "Pastry": 3.6, "Coffee": 3.1}
USUAL_DAY = {
    "Harbour": {"Bread": 62, "Pastry": 58, "Coffee": 96},
    "Station": {"Bread": 41, "Pastry": 66, "Coffee": 188},
    "Old Town": {"Bread": 74, "Pastry": 49, "Coffee": 83},
}


def make_sales(path):
    """Three branches, three products, twelve weeks. Harbour's pastries take off, Station's coffee fades."""
    rng = random.Random(20250106)
    with open(path, "w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(["date", "branch", "product", "sold", "revenue", "wasted"])
        for offset in range(DAYS):
            day = FIRST_DAY + timedelta(days=offset)
            week = offset // 7
            weekend = day.weekday() >= 5
            for branch, products in USUAL_DAY.items():
                for product, usual in products.items():
                    level = usual * rng.gauss(1, 0.07)
                    if weekend:
                        level *= {"Harbour": 1.35, "Station": 0.55, "Old Town": 1.15}[branch]
                    if (branch, product) == ("Harbour", "Pastry"):
                        level *= 1 + 0.75 / (1 + math.exp(-(week - 5) * 0.9))
                    if (branch, product) == ("Station", "Coffee"):
                        level *= 1 - 0.2 / (1 + math.exp(-(week - 6) * 1.2))
                    sold = round(level)
                    spare = {"Bread": 0.09, "Pastry": 0.06, "Coffee": 0}[product]
                    if (branch, product) == ("Old Town", "Bread"):
                        spare = 0.19
                    wasted = round(sold * spare * rng.uniform(0.6, 1.4))
                    # Coffee is made to order, so there is nothing to count.
                    writer.writerow([day.isoformat(), branch, product, sold,
                                     f"{sold * PRICE[product]:.2f}", "" if product == "Coffee" else wasted])


def analyse(work):
    """What the agent would do: tables, charts and findings, all from the data."""
    df = pd.read_csv(work / "data" / SAMPLE, parse_dates=["date"])
    tables = work / "data" / "analysis"
    tables.mkdir(parents=True)
    (work / "data" / "profile.json").write_text(json.dumps({"row_count": len(df), "column_count": df.shape[1]}))

    df["week"] = df["date"] - pd.to_timedelta(df["date"].dt.day_of_week, unit="D")
    weekly = df.pivot_table(index="week", columns="branch", values="revenue", aggfunc="sum")
    weekly.round(0).astype(int).reset_index().assign(week=lambda t: t["week"].dt.strftime("%d %b")).to_csv(
        tables / "weekly_revenue_by_branch.csv", index=False)

    weeks = sorted(df["week"].unique())
    first, last = df[df["week"].isin(weeks[:4])], df[df["week"].isin(weeks[-4:])]

    def change(by):
        table = pd.DataFrame({
            "first_4_weeks": first.groupby(by)["revenue"].sum(),
            "last_4_weeks": last.groupby(by)["revenue"].sum(),
        })
        table["change"] = table["last_4_weeks"] - table["first_4_weeks"]
        table["change_pct"] = table["change"] / table["first_4_weeks"] * 100
        return table.sort_values("change", ascending=False)

    branches, lines = change("branch"), change(["branch", "product"])
    branches.round({"first_4_weeks": 0, "last_4_weeks": 0, "change": 0, "change_pct": 1}).to_csv(tables / "change_by_branch.csv")
    named = lines.reset_index()
    named.insert(0, "line", named["branch"] + ", " + named["product"].str.lower())
    named.drop(columns=["branch", "product"]).round(
        {"first_4_weeks": 0, "last_4_weeks": 0, "change": 0, "change_pct": 1}).to_csv(tables / "change_by_line.csv", index=False)

    baked = df.dropna(subset=["wasted"])
    totals = baked.groupby(["branch", "product"])[["wasted", "sold"]].sum()
    waste = (totals["wasted"] / (totals["wasted"] + totals["sold"]) * 100).round(1)
    waste.unstack().reset_index().to_csv(tables / "waste_share_percent.csv", index=False)

    charts = [
        ("weekly_revenue_by_branch", "line", "week", ",".join(weekly.columns), "Weekly revenue by branch", ["--ylabel", "Revenue ($)"]),
        ("change_by_line", "barh", "line", "change", "What changed between the first and last four weeks", ["--xlabel", "Change in revenue ($)"]),
        ("waste_share_percent", "heatmap", None, None, "Share of baking thrown away (%)", []),
    ]
    for name, kind, x, y, title, extra in charts:
        run(SKILLS / "visualization/scripts/make_chart.py", "--workspace", work, "--data", f"data/analysis/{name}.csv",
            "--type", kind, "--title", title, "--output", f"charts/{name}.png",
            *(["--x", x, "--y", y] if x else []), *extra)

    best = branches["change_pct"].idxmax()
    own = lines.loc[best]
    driver = own["change"].idxmax()
    drop = lines["change"].idxmin()
    worst = waste.idxmax()
    findings = {
        "title": f"{best} is pulling ahead",
        "executive_summary": (
            f"{best} is growing fastest. Its revenue rose {branches.loc[best, 'change_pct']:.0f}% between the first and "
            f"last four weeks, and {driver.lower()} sales account for {own.loc[driver, 'change'] / own['change'].sum():.0%} "
            f"of that. Over the same weeks {drop[0]} slipped {abs(branches.loc[drop[0], 'change_pct']):.0f}%, "
            f"because it sold less {drop[1].lower()}."
        ),
        "insights": [
            {"title": f"{best} grew, and kept growing",
             "detail": f"Revenue went from ${branches.loc[best, 'first_4_weeks']:,.0f} in the first four weeks to ${branches.loc[best, 'last_4_weeks']:,.0f} in the last four.",
             "metric": f"{best} revenue", "value": f"+{branches.loc[best, 'change_pct']:.0f}%"},
            {"title": f"{driver} did the work",
             "detail": f"{best} earned ${own.loc[driver, 'change']:,.0f} more from {driver.lower()} in the last four weeks than in the first four. Its other products barely moved.",
             "metric": f"{best} {driver.lower()}", "value": f"+${own.loc[driver, 'change']:,.0f}"},
            {"title": f"{drop[0]} is losing {drop[1].lower()} customers",
             "detail": f"{drop[1]} is {drop[0]}'s largest line, and it brought in ${abs(lines.loc[drop, 'change']):,.0f} less over the same period.",
             "metric": f"{drop[0]} {drop[1].lower()}", "value": f"{lines.loc[drop, 'change_pct']:.0f}%"},
            {"title": f"{worst[0]} throws away the most {worst[1].lower()}",
             "detail": f"{waste[worst]:.0f}% of its {worst[1].lower()} is never sold. The next highest line wastes {waste.drop(worst).max():.0f}%.",
             "metric": f"{worst[0]} {worst[1].lower()} wasted", "value": f"{waste[worst]:.0f}%"},
        ],
        "recommendations": [
            f"Find out what changed with {driver.lower()} at {best}, and try it at one other branch.",
            f"Look at {drop[0]} on weekday mornings. A fall in {drop[1].lower()} alone suggests that people have found somewhere else to buy it.",
            f"Bake less {worst[1].lower()} at {worst[0]} for two weeks and watch whether sales hold.",
        ],
    }
    (work / "data" / "findings.json").write_text(json.dumps(findings))


def run(script, *args):
    subprocess.run([sys.executable, "-B", str(script), *map(str, args)], check=True)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    make_sales(OUT / SAMPLE)
    with tempfile.TemporaryDirectory() as folder:
        work = Path(folder)
        (work / "data").mkdir()
        shutil.copy(OUT / SAMPLE, work / "data" / SAMPLE)
        analyse(work)
        run(SKILLS / "reporting/scripts/build_report.py", "--workspace", work, "--question", QUESTION, "--dataset-name", "bakery-sales")
        report = json.loads((work / "data" / "report.json").read_text(encoding="utf-8"))
        report["generated_at"] = "2025-03-31"
        for chart in report["charts"]:
            name = Path(chart["file"]).name
            shutil.copy(work / "charts" / name, OUT / name)
            chart["image"] = f"/example/{name}"
        (OUT / "report.json").write_text(json.dumps(report, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
