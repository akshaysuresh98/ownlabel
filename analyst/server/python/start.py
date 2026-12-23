# SPDX-License-Identifier: Apache-2.0
"""Runs each time Python starts, before the AI's own code.

It defines the functions that the AI can call and prints a first look at the
data, so that the AI does not have to spend its first call on that.
"""

import glob as _glob
import json as _json
import os
import re as _re
import runpy as _runpy
import subprocess
import sys as _sys

import pandas as pd

# Wide enough that printed tables are not broken up.
pd.set_option("display.width", 200, "display.max_columns", 30, "display.max_rows", 40)

_AGENT = "/.agents"
_CHART_SCRIPT = f"{_AGENT}/skills/visualization/scripts/make_chart.py"
_REPORT_SCRIPT = f"{_AGENT}/skills/reporting/scripts/build_report.py"


# There is no shell. Without these, calling one would end the whole session.
def _no_shell(*_args, **_kwargs):
    raise RuntimeError(
        "There is no shell and nothing can be installed. Use Python, and the "
        "functions save_table(), make_chart() and save_report()."
    )


os.system = os.popen = _no_shell
for _name in ("run", "call", "check_call", "check_output", "getoutput", "getstatusoutput", "Popen"):
    setattr(subprocess, _name, _no_shell)


def _script(path, *args):
    """Runs one of the agent's scripts as if it was started from a command line."""
    saved = _sys.argv
    _sys.argv = [path, *args]
    try:
        _runpy.run_path(path, run_name="__main__")
    except SystemExit as stop:
        if stop.code:
            raise RuntimeError("That did not work. The message above says why.") from None
    finally:
        _sys.argv = saved


def _file_name(text):
    return _re.sub(r"[^a-z0-9]+", "_", str(text).lower()).strip("_")[:60] or "result"


def _as_table(data):
    if isinstance(data, str):
        return pd.read_csv(data)
    if isinstance(data, pd.Series):
        data = data.to_frame()
    data = pd.DataFrame(data)
    if isinstance(data.columns, pd.MultiIndex):
        data = data.set_axis([" ".join(str(part) for part in name if str(part)) for name in data.columns], axis=1)
    # Groups end up in the index, where a chart or a table would lose them.
    return data if isinstance(data.index, pd.RangeIndex) or data.index.names == [None] else data.reset_index()


def save_table(data, name):
    """Puts a table in the report, under this name. Only its first 20 rows are shown."""
    path = f"data/analysis/{_file_name(name)}.csv"
    os.makedirs("data/analysis", exist_ok=True)
    table = _as_table(data)
    table.to_csv(path, index=False)
    print(f"Table saved to {path} ({len(table)} rows)")


def make_chart(data, type, x=None, y=None, title="", file=None, top=None, xlabel=None, ylabel=None):
    """Puts a chart in the report. See the instructions for the types."""
    name = _file_name(file or title or type)
    source = f"/tmp/{name}.csv"
    table = _as_table(data)
    if type == "heatmap" and isinstance(data, pd.DataFrame) and table is data and not isinstance(data.index, pd.RangeIndex):
        table = data.reset_index()
    table.to_csv(source, index=False)
    columns = [y] if isinstance(y, str) else [str(column) for column in y or []]
    missing = [column for column in [x, *columns] if column and column not in map(str, table.columns)]
    if missing and type != "heatmap":
        raise ValueError(f"There is no column {missing[0]!r}. The columns are: {', '.join(map(str, table.columns))}")
    options = {"--x": x, "--y": ",".join(columns), "--title": title, "--xlabel": xlabel, "--ylabel": ylabel, "--top": top}
    given = [part for option, value in options.items() if value for part in (option, str(value))]
    _script(_CHART_SCRIPT, "--workspace", ".", "--data", source, "--type", type, "--output", f"charts/{name}.png", *given)


def save_report(title, executive_summary, insights, recommendations):
    """Writes the report from these findings and everything saved so far. This ends the work."""
    with open(f"{_AGENT}/request.json", encoding="utf-8") as f:
        request = _json.load(f)
    findings = {
        "title": title,
        "executive_summary": executive_summary,
        "insights": insights,
        "recommendations": recommendations,
    }
    with open("data/findings.json", "w", encoding="utf-8") as f:
        _json.dump(findings, f, default=str)
    _script(_REPORT_SCRIPT, "--workspace", ".", "--question", request["question"], "--dataset-name", request["dataset_name"])


# A first look at the data -------------------------------------------------------

_MAX_COLUMNS = 60
_SAMPLE = 5000


def _read(path):
    """Reads a CSV whatever its separator and encoding, and returns the call that does it."""
    with open(path, "rb") as f:
        start = f.read(65536)
    options = {}
    try:
        text = start.decode("utf-8")
    except UnicodeDecodeError as error:
        # The sample can end in the middle of a character. Anything earlier is another encoding.
        if error.start < len(start) - 4:
            options["encoding"] = "cp1252"
        text = start.decode("cp1252", errors="replace")
    # The separator is the one that appears most often in the first line, outside quotes.
    header = _re.sub(r'"[^"]*"', "", (text.splitlines() or [""])[0])
    separator = max(",;\t|", key=header.count)
    if separator != ",":
        options["sep"] = separator
    table = pd.read_csv(path, **options)
    call = "".join(f", {name}={value!r}" for name, value in options.items())
    return table, f"pd.read_csv({path!r}{call})"


def _as_numbers(values):
    text = values.astype(str).str.replace(r"[\s,$£€₹¥%]", "", regex=True)
    return pd.to_numeric(text, errors="coerce")


def _as_dates(values):
    looks_right = values.astype(str).str.contains(r"\d{1,4}[-/. ]\w{1,9}[-/. ,]+\d{2,4}|^\d{4}-\d{2}$", regex=True)
    if looks_right.mean() < 0.9:
        return pd.Series(pd.NaT, index=values.index)
    return pd.to_datetime(values.astype(str), errors="coerce", format="mixed")


def _short(value):
    if isinstance(value, float):
        return f"{value:,.2f}".rstrip("0").rstrip(".")
    text = str(value)
    return text if len(text) <= 40 else f"{text[:39]}…"


def _look_at_column(values):
    """The column for profile.json, and the same in words."""
    present = values.dropna()
    column = {
        "name": str(values.name),
        "dtype": str(values.dtype),
        "missing": int(values.isna().sum()),
        "missing_pct": round(float(values.isna().mean()), 4) if len(values) else 0.0,
        "distinct": int(present.nunique()),
        "stats": {},
    }
    sample = present.head(_SAMPLE)
    note = ""
    numbers = present
    kind = "categorical"
    if present.empty:
        words = "empty"
    elif pd.api.types.is_bool_dtype(present):
        kind = "boolean"
        words = "true or false"
    elif pd.api.types.is_numeric_dtype(present):
        kind = "numeric"
    elif _as_numbers(sample).notna().mean() >= 0.9:
        kind = "numeric"
        numbers = _as_numbers(present).dropna()
        note = f", written as text such as {_short(present.iloc[0])!r}"
    elif _as_dates(sample).notna().mean() >= 0.9:
        kind = "datetime"

    if kind == "numeric":
        low, middle, mean, high = (float(value) for value in (numbers.min(), numbers.median(), numbers.mean(), numbers.max()))
        column["stats"] = {"min": low, "median": middle, "mean": mean, "max": high}
        words = f"number{note}, {_short(low)} to {_short(high)}, median {_short(middle)}, mean {_short(mean)}"
    elif kind == "datetime":
        dates = _as_dates(present).dropna()
        first, last = (str(date.date()) for date in (dates.min(), dates.max()))
        column["stats"] = {"min": first, "max": last}
        words = f"date, {first} to {last}, written as {_short(present.iloc[0])!r}"
    elif kind == "categorical" and not present.empty:
        counts = present.astype(str).value_counts().head(10)
        column["stats"] = {"top": {name: int(count) for name, count in counts.items()}}
        if column["distinct"] == len(present) and len(present) > 10:
            words = f"text, every value different, such as {_short(present.iloc[0])!r}"
        else:
            words = f"text, {column['distinct']} different: " + ", ".join(f"{_short(name)} ({count})" for name, count in counts.items())
    column["inferred_type"] = kind
    if column["missing"]:
        words += f", {column['missing']} blank"
    return column, words


def _look_at_data():
    os.makedirs("data/analysis", exist_ok=True)
    os.makedirs("charts", exist_ok=True)
    tables, lines = [], []
    for path in sorted(_glob.glob("data/*.csv")):
        try:
            table, call = _read(path)
        except Exception as error:  # noqa: BLE001
            lines.append(f"{path} could not be read: {error}")
            continue
        looks = [_look_at_column(table[name]) for name in table.columns[:_MAX_COLUMNS]]
        tables.append({
            "name": os.path.splitext(os.path.basename(path))[0],
            "file": os.path.basename(path),
            "row_count": len(table),
            "column_count": len(table.columns),
            "duplicate_rows": int(table.duplicated().sum()),
            "columns": [column for column, _ in looks],
        })
        lines.append(f"{path}: {len(table):,} rows, {len(table.columns)} columns. Read it with {call}")
        if tables[-1]["duplicate_rows"]:
            lines.append(f"  {tables[-1]['duplicate_rows']} rows are exact copies of another row.")
        lines += [f"  {column['name']}: {words}" for column, words in looks]
        if len(table.columns) > _MAX_COLUMNS:
            lines.append(f"  and {len(table.columns) - _MAX_COLUMNS} more columns: {', '.join(map(str, table.columns[_MAX_COLUMNS:]))}"[:2000])
        lines.append("  First rows:")
        lines += [f"  {row}" for row in table.head(3).to_csv(index=False).splitlines()]
        lines.append("")
    if tables:
        largest = max(tables, key=lambda table: table["row_count"])
        profile = {
            "table_count": len(tables),
            "table_names": [table["name"] for table in tables],
            **{key: largest[key] for key in ("row_count", "column_count", "columns")},
            "tables": tables,
        }
        with open("data/profile.json", "w", encoding="utf-8") as f:
            _json.dump(profile, f, default=str)
    print("\n".join(lines).rstrip())


_look_at_data()
