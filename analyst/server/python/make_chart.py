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
# This file has been changed from its original version: it takes its colours from
# the app's brand file, draws pies as ranked bars, and saves the plotted numbers
# next to each picture so the web app can draw the chart itself.
"""Render a chart (PNG) from a CSV result table for the data analyst agent.

Usage:
    python3 make_chart.py --workspace ./workspace \
        --data data/analysis/revenue_by_category.csv \
        --type bar --x category --y revenue \
        --title "Revenue by Category" \
        --output charts/revenue_by_category.png

Writes two files: the PNG, and a JSON file with the same name that holds the
title, the chart type and the plotted rows.

Requires:
    pip install pandas matplotlib
"""

import argparse
import json
import math
import os
import sys
import warnings

import matplotlib

# These are about Matplotlib's own code, so whoever reads the output cannot help it.
warnings.filterwarnings("ignore", category=matplotlib.MatplotlibDeprecationWarning)
matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib.colors import LinearSegmentedColormap  # noqa: E402
from matplotlib.ticker import FuncFormatter, MaxNLocator, NullLocator  # noqa: E402
import pandas as pd  # noqa: E402

# The server writes this file from brand.config.ts. The defaults match the template.
THEME_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "chart_theme.json")
DEFAULT_THEME = {
    "series": ["#106C3E", "#337AEF", "#E66700", "#622CB5", "#E0AB22", "#BF2A82"],
    "ink": "#0F3D2A",
    "muted": "#496C5D",
    "line": "#C3CFCA",
    "paper": "#FFFFFF",
    "low": "#E3F2E7",
}

# The web app draws a chart itself when there are few enough points to be worth it.
MAX_SAVED_ROWS = 400
MAX_LABELLED_BARS = 16


def load_theme():
    theme = dict(DEFAULT_THEME)
    try:
        with open(THEME_PATH, encoding="utf-8") as f:
            saved = json.load(f)
        theme.update({key: saved[key] for key in theme if saved.get(key)})
    except (OSError, ValueError):
        pass  # No theme file, or not a readable one. The defaults are fine.
    return theme


def short_number(value, _position=None):
    """1234567 becomes 1.2M, and 0.254 stays 0.254."""
    if value is None or pd.isna(value):
        return ""
    size = abs(value)
    for limit, suffix in ((1e9, "B"), (1e6, "M"), (1e4, "K")):
        if size >= limit:
            scaled = value / (1e3 if suffix == "K" else limit)
            return f"{scaled:.1f}".rstrip("0").rstrip(".") + suffix
    if size >= 100 or float(value).is_integer():
        return f"{value:,.0f}"
    return f"{value:,.3g}" if size < 1 else f"{value:,.2f}".rstrip("0").rstrip(".")


def plain(value):
    """A value that JSON can hold: numbers stay numbers, gaps become null."""
    if value is None or (not isinstance(value, str) and pd.isna(value)):
        return None
    if hasattr(value, "item"):
        value = value.item()
    if isinstance(value, (bool, int, str)):
        return value
    if isinstance(value, float):
        return value if math.isfinite(value) else None
    return str(value)


def save_numbers(path, args, chart_type, df, x, y_cols):
    """Saves what was plotted, so that the web app can draw the same chart."""
    columns = list(df.columns) if chart_type == "heatmap" else [x, *y_cols]
    chart = {
        "type": chart_type,
        "title": args.title,
        "x": x,
        "y": y_cols,
        "xlabel": args.xlabel or "",
        "ylabel": args.ylabel or "",
        "columns": [str(c) for c in columns],
        "rows": [],
    }
    if len(df) <= MAX_SAVED_ROWS:
        chart["rows"] = [[plain(v) for v in row] for row in df[columns].itertuples(index=False)]
    with open(os.path.splitext(path)[0] + ".json", "w", encoding="utf-8") as f:
        json.dump(chart, f, allow_nan=False)


def style_axes(ax, theme, value_axis, xlabel, ylabel):
    """Only the lines that help: a baseline, and hairlines on the value axis."""
    for side in ("top", "right", "left", "bottom"):
        ax.spines[side].set_visible(False)
    baseline = "bottom" if value_axis == "y" else "left"
    ax.spines[baseline].set_visible(True)
    ax.spines[baseline].set_color(theme["line"])
    ax.set_axisbelow(True)
    ax.grid(axis=value_axis, color=theme["line"], linewidth=0.7)
    ax.tick_params(length=0, colors=theme["muted"], labelsize=10)
    getattr(ax, f"{value_axis}axis").set_major_locator(MaxNLocator(nbins=5))
    getattr(ax, f"{value_axis}axis").set_major_formatter(FuncFormatter(short_number))
    if xlabel:
        ax.set_xlabel(xlabel, fontsize=10, color=theme["muted"], labelpad=8)
    if ylabel:
        ax.set_ylabel(ylabel, fontsize=10, color=theme["muted"], labelpad=8)


def thin_ticks(ax, labels, room=12):
    """Shows as many labels as fit side by side, always including the first."""
    step = max(1, math.ceil(len(labels) / room))
    ax.set_xticks(range(0, len(labels), step))
    ax.set_xticklabels(labels[::step])


def draw_bars(theme, labels, values, across, value_name, as_share=False):
    """Bars up when there are a few short names, across when there are more."""
    count = len(labels)
    if across:
        fig, ax = plt.subplots(figsize=(9, max(2.2, 0.9 + 0.4 * count)), dpi=130)
        positions = range(count - 1, -1, -1)
        bars = ax.barh(list(positions), values, height=0.55, color=theme["series"][0])
        ax.set_yticks(list(positions))
        ax.set_yticklabels(labels)
        style_axes(ax, theme, "x", value_name, None)
        ax.tick_params(axis="y", labelcolor=theme["ink"], labelsize=11)
    else:
        fig, ax = plt.subplots(figsize=(9, 5), dpi=130)
        bars = ax.bar(range(count), values, width=min(0.6, 0.055 * count), color=theme["series"][0])
        thin_ticks(ax, labels)
        style_axes(ax, theme, "y", None, value_name)
        ax.tick_params(axis="x", labelcolor=theme["ink"], labelsize=11)
    if min(values, default=0) < 0:
        # Bars on both sides: the baseline is zero, not the edge of the chart.
        ax.spines["left" if across else "bottom"].set_visible(False)
        (ax.axvline if across else ax.axhline)(0, color=theme["muted"], linewidth=0.8)
    if count <= MAX_LABELLED_BARS:
        texts = [f"{v:.1%}" if as_share else short_number(v) for v in values]
        ax.bar_label(bars, labels=texts, padding=4, color=theme["ink"], fontsize=10)
        ax.margins(**{"x" if across else "y": 0.12})
        # The bars carry their numbers, so the axis would only repeat them.
        ax.grid(False)
        (ax.xaxis if across else ax.yaxis).set_major_locator(NullLocator())
    elif as_share:
        ax.xaxis.set_major_formatter(FuncFormatter(lambda v, _: f"{v:.0%}"))
    return fig


def draw_lines(theme, labels, df, y_cols, value_name):
    fig, ax = plt.subplots(figsize=(9, 5), dpi=130)
    for i, col in enumerate(y_cols):
        # A colour never stands for two lines. Once they run out, the rest are grey.
        color = theme["series"][i] if i < len(theme["series"]) else theme["line"]
        ax.plot(range(len(labels)), df[col], color=color, linewidth=2, label=col,
                solid_capstyle="round", solid_joinstyle="round")
        last = df[col].last_valid_index()
        if last is not None:
            position = df.index.get_loc(last)
            ax.plot([position], [df[col][last]], "o", color=color, markersize=8,
                    markeredgecolor=theme["paper"], markeredgewidth=2)
            if len(y_cols) == 1:
                ax.annotate(short_number(df[col][last]), (position, df[col][last]), xytext=(8, 0),
                            textcoords="offset points", va="center", color=theme["ink"], fontsize=10)
    style_axes(ax, theme, "y", None, value_name)
    thin_ticks(ax, labels, room=8)
    if len(y_cols) > 1:
        ax.legend(frameon=False, loc="upper left", bbox_to_anchor=(0, 1.12), ncols=len(y_cols),
                  labelcolor=theme["ink"], fontsize=10, borderaxespad=0)
    return fig


def draw_scatter(theme, df, x, y, xlabel, ylabel):
    fig, ax = plt.subplots(figsize=(9, 5.4), dpi=130)
    ax.scatter(df[x], df[y], s=64, color=theme["series"][0], alpha=0.75,
               edgecolors=theme["paper"], linewidths=1.5)
    style_axes(ax, theme, "y", xlabel, ylabel)
    if pd.api.types.is_numeric_dtype(df[x]):
        ax.xaxis.set_major_formatter(FuncFormatter(short_number))
    return fig


def draw_heatmap(theme, matrix):
    rows, cols = matrix.shape
    fig, ax = plt.subplots(figsize=(9, max(2.6, 1.2 + 0.42 * rows)), dpi=130)
    ramp = LinearSegmentedColormap.from_list("ramp", [theme["low"], theme["series"][0], theme["ink"]])
    ax.imshow(matrix.values, cmap=ramp, aspect="auto")
    ax.set_xticks(range(cols))
    ax.set_xticklabels(matrix.columns, rotation=0 if cols <= 8 else 45, ha="center" if cols <= 8 else "right")
    ax.set_yticks(range(rows))
    ax.set_yticklabels(matrix.index)
    ax.tick_params(length=0, colors=theme["ink"], labelsize=10)
    for spine in ax.spines.values():
        spine.set_visible(False)
    # White lines between cells separate neighbours that share a shade.
    ax.set_xticks([c - 0.5 for c in range(1, cols)], minor=True)
    ax.set_yticks([r - 0.5 for r in range(1, rows)], minor=True)
    ax.grid(which="minor", color=theme["paper"], linewidth=2)
    ax.tick_params(which="minor", length=0)
    if cols <= 10:
        low, high = matrix.min().min(), matrix.max().max()
        for r in range(rows):
            for c in range(cols):
                value = matrix.values[r][c]
                dark = high > low and (value - low) / (high - low) > 0.4
                ax.text(c, r, short_number(value), ha="center", va="center", fontsize=10,
                        color=theme["paper"] if dark else theme["ink"])
    return fig


def main():
    parser = argparse.ArgumentParser(description="Render a chart from a CSV")
    parser.add_argument("--workspace", required=True)
    parser.add_argument("--data", required=True, help="CSV path relative to workspace")
    parser.add_argument(
        "--type",
        required=True,
        choices=["bar", "barh", "line", "scatter", "pie", "heatmap"],
    )
    parser.add_argument("--x", default=None, help="X-axis column")
    parser.add_argument("--y", default=None, help="Y-axis column(s), comma-separated")
    parser.add_argument("--title", default="")
    parser.add_argument("--xlabel", default=None)
    parser.add_argument("--ylabel", default=None)
    parser.add_argument("--top", type=int, default=None, help="Keep top N rows by --y")
    parser.add_argument("--output", required=True, help="Output PNG relative to workspace")
    args = parser.parse_args()

    data_path = os.path.join(args.workspace, args.data)
    if not os.path.exists(data_path):
        print(f"ERROR: Data file not found at {data_path}")
        sys.exit(1)

    df = pd.read_csv(data_path)
    y_cols = [c.strip() for c in args.y.split(",")] if args.y else []

    if args.top and y_cols:
        df = df.sort_values(y_cols[0], ascending=False).head(args.top)
    df = df.reset_index(drop=True)

    out_path = os.path.join(args.workspace, args.output)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)

    theme = load_theme()
    plt.rcParams.update({"figure.autolayout": True, "font.size": 11, "text.color": theme["ink"],
                         "axes.facecolor": theme["paper"]})

    try:
        x = args.x or str(df.columns[0])
        if args.type == "heatmap":
            matrix = df.set_index(df.columns[0]).apply(pd.to_numeric, errors="coerce")
            fig = draw_heatmap(theme, matrix)
            y_cols = [str(c) for c in matrix.columns]
            x = str(df.columns[0])
        elif args.type == "scatter":
            fig = draw_scatter(theme, df, x, y_cols[0], args.xlabel or x, args.ylabel or y_cols[0])
            y_cols = y_cols[:1]
        elif args.type == "line":
            value_name = args.ylabel or (y_cols[0] if len(y_cols) == 1 else None)
            fig = draw_lines(theme, df[x].astype(str).tolist(), df, y_cols, value_name)
        else:
            y_cols = y_cols[:1] or [str(df.columns[1])]
            labels = df[x].astype(str).tolist()
            values = pd.to_numeric(df[y_cols[0]], errors="coerce").fillna(0)
            if args.type == "pie":
                # Lengths on one baseline are easier to compare than slices.
                df = df.assign(**{y_cols[0]: values}).sort_values(y_cols[0], ascending=False)
                labels = df[x].astype(str).tolist()
                shares = (df[y_cols[0]] / (df[y_cols[0]].sum() or 1)).tolist()
                fig = draw_bars(theme, labels, shares, True, f"Share of {args.ylabel or y_cols[0]}", as_share=True)
            else:
                across = args.type == "barh" or len(labels) > 8 or max(map(len, labels), default=0) > 14
                value_name = (args.xlabel if args.type == "barh" else args.ylabel) or y_cols[0]
                fig = draw_bars(theme, labels, values.tolist(), across, value_name)

        fig.savefig(out_path, bbox_inches="tight", facecolor=theme["paper"])
        plt.close(fig)
        save_numbers(out_path, args, args.type, df, x, y_cols)
        print(f"Chart saved to {out_path}")
    except Exception as e:  # noqa: BLE001
        plt.close("all")
        print(f"ERROR: Failed to render chart: {e}")
        sys.exit(1)


if __name__ == "__main__":
    main()
