/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** Turns the numbers behind a chart into SVG. The same functions draw on the page and on paper. */

import type { ReactNode } from 'react';
import { brand } from '../../brand.config';
import { mix, readableOn } from '../../lib/color';
import type { ChartData } from '../../lib/report';
import { chartTheme, onPaper } from '../../lib/theme';
import { formatColumn, formatNumber, formatShort } from '../lib/format';
import { type Series, fit, labelStep, readSeries, runsAcross, scale, ticksFor, toNumber, widthOf } from './scale';

/** A part of the chart that shows its values when somebody points at it. */
export interface Target {
  left: number;
  top: number;
  width: number;
  height: number;
  /** Where the values appear. */
  x: number;
  y: number;
  title: string;
  values: { name: string; value: string; color?: string }[];
}

export interface Drawing {
  width: number;
  height: number;
  marks: ReactNode;
  targets: Target[];
  /** How many targets lie side by side, when they are in a grid. */
  perRow?: number;
  /** Drawn on top while its values are shown. */
  highlight(target: number): ReactNode;
  legend: { name: string; color: string }[];
  /** For a screen reader. */
  kind: string;
  /** What had to be left out, if anything. */
  note?: string;
}

const ROW = 32;
const MAX_ROWS = 40;
const SCREEN = chartTheme(brand);
const PAPER = chartTheme(onPaper(brand));

/** A colour never stands for two lines. Once they run out, the rest are grey. */
const colorOf = (i: number) => (i < brand.theme.charts.length ? `var(--chart-${i + 1})` : 'var(--holes)');

export function draw(data: ChartData, width: number, { height, isPaper }: { height?: number; isPaper?: boolean } = {}): Drawing {
  const { labels, series } = readSeries(data);
  switch (data.type) {
    case 'line':
      return drawLines(data, labels, series, width, height ?? (width < 520 ? 260 : 320));
    case 'scatter':
      return drawScatter(data, width, height ?? (width < 520 ? 280 : 360));
    case 'heatmap':
      return drawHeatmap(labels, series, width, isPaper ? PAPER : SCREEN);
    default:
      return runsAcross(data, labels) ? drawRows(data, labels, series[0], width) : drawColumns(data, labels, series[0], width, height ?? 300);
  }
}

/** Bars that run across, one for each row of the paper. */
function drawRows(data: ChartData, allLabels: string[], { name, values }: Series, width: number): Drawing {
  let rows = allLabels.map((label, i) => ({ label, value: values[i] ?? 0 }));
  const total = data.type === 'pie' ? rows.reduce((sum, { value }) => sum + value, 0) : 0;
  if (data.type === 'pie') rows.sort((a, b) => b.value - a.value);
  const left = rows.length - MAX_ROWS;
  rows = rows.slice(0, MAX_ROWS);

  const percent = new Intl.NumberFormat(brand.locale, { style: 'percent', maximumFractionDigits: 1 });
  const write = (value: number) => (total ? percent.format(value / total) : formatShort(value));
  const valueRoom = Math.max(...rows.map(({ value }) => widthOf(write(value)))) + 14;
  const labelRoom = Math.min(width * 0.42, Math.max(...rows.map(({ label }) => widthOf(label, 15))) + 26);
  const min = Math.min(0, ...rows.map(({ value }) => value));
  const max = Math.max(0, ...rows.map(({ value }) => value));
  const x = scale([min, max], [labelRoom + (min < 0 ? valueRoom : 0), width - (max > 0 ? valueRoom : 8)]);
  const caption = data.type === 'pie' ? `Share of ${data.ylabel || name}` : (data.type === 'barh' ? data.xlabel : data.ylabel) || name;
  const top = 28;

  return {
    width,
    height: top + rows.length * ROW + 2,
    kind: 'Bar chart',
    legend: [],
    note: left > 0 ? `The first ${MAX_ROWS} of ${allLabels.length}.` : undefined,
    marks: (
      <>
        <text x={x(0)} y={16} className="axis" textAnchor={min < 0 && x(0) > width / 2 ? 'end' : 'start'}>
          {fit(caption, width * 0.55)}
        </text>
        {rows.map(({ label, value }, i) => {
          const y = top + i * ROW;
          const isNegative = value < 0;
          return (
            <g key={i}>
              {i % 2 === 0 && <rect x={0} y={y} width={width} height={ROW} className="band" />}
              <text x={10} y={y + ROW / 2} className="name" dominantBaseline="central">
                {fit(label, labelRoom - 22, 15)}
              </text>
              <path d={barAcross(x(0), x(value), y + 8, ROW - 16)} fill={colorOf(0)} />
              <text x={x(value) + (isNegative ? -7 : 7)} y={y + ROW / 2} className="value" dominantBaseline="central" textAnchor={isNegative ? 'end' : 'start'}>
                {write(value)}
              </text>
            </g>
          );
        })}
        <line x1={x(0)} x2={x(0)} y1={top} y2={top + rows.length * ROW} className="baseline" />
      </>
    ),
    targets: rows.map(({ label, value }, i) => ({
      left: 0,
      top: top + i * ROW,
      width,
      height: ROW,
      x: x(value),
      y: top + i * ROW,
      title: label,
      values: [{ name, value: formatNumber(value) }, ...(total ? [{ name: 'Share', value: write(value) }] : [])],
    })),
    highlight: (i) => <rect x={0.75} y={top + i * ROW + 0.75} width={width - 1.5} height={ROW - 1.5} className="outline" />,
  };
}

/** A bar with a soft end, and a square foot on the baseline. */
function barAcross(from: number, to: number, y: number, thickness: number): string {
  const r = Math.min(3, Math.abs(to - from));
  const d = to < from ? -1 : 1;
  return `M${from} ${y}H${to - d * r}q${d * r} 0 ${d * r} ${r}V${y + thickness - r}q0 ${r} ${-d * r} ${r}H${from}Z`;
}

function barUp(x: number, from: number, to: number, thickness: number): string {
  const r = Math.min(3, Math.abs(to - from));
  const d = to > from ? -1 : 1;
  return `M${x} ${from}V${to + d * r}q0 ${-d * r} ${r} ${-d * r}H${x + thickness - r}q${r} 0 ${r} ${d * r}V${from}Z`;
}

function drawColumns(data: ChartData, labels: string[], { name, values }: Series, fullWidth: number, height: number): Drawing {
  const numbers = values.map((value) => value ?? 0);
  const [min, max] = [Math.min(0, ...numbers), Math.max(0, ...numbers)];
  const bottom = height - 34;
  const y = scale([min, max === min ? 1 : max], [bottom - (min < 0 ? 24 : 0), 52]);
  // A few bars far apart are hard to compare, so they do not use the whole width.
  const width = Math.min(fullWidth, labels.length * 130);
  const step = width / labels.length;
  const thickness = Math.min(40, step * 0.62);
  const left = (i: number) => step * i + (step - thickness) / 2;

  return {
    width: fullWidth,
    height,
    kind: 'Bar chart',
    legend: [],
    marks: (
      <>
        <text x={0} y={16} className="axis">
          {fit(data.ylabel || name, fullWidth)}
        </text>
        {numbers.map((value, i) => (
          <g key={i} textAnchor="middle">
            <path d={barUp(left(i), y(0), y(value), thickness)} fill={colorOf(0)} />
            <text x={step * (i + 0.5)} y={y(value) + (value < 0 ? 18 : -8)} className="value">
              {formatShort(value)}
            </text>
            <text x={step * (i + 0.5)} y={bottom + 22} className="name">
              {fit(labels[i], step - 6, 15)}
            </text>
          </g>
        ))}
        <line x1={0} x2={width} y1={y(0)} y2={y(0)} className="baseline" />
      </>
    ),
    targets: numbers.map((value, i) => ({
      left: step * i,
      top: 0,
      width: step,
      height,
      x: step * (i + 0.5),
      y: y(Math.max(0, value)),
      title: labels[i],
      values: [{ name, value: formatNumber(value) }],
    })),
    highlight: (i) => <path d={barUp(left(i), y(0), y(numbers[i]), thickness)} className="outline" />,
  };
}

interface Frame {
  left: number;
  bottom: number;
  ticks: number[];
  caption: string;
  y(value: number): number;
}

/** Leaves room for the numbers on the left, the caption on top and the names below. */
function frameFor(ticks: number[], caption: string, height: number): Frame {
  const left = Math.max(...ticks.map((tick) => widthOf(formatShort(tick)))) + 14;
  const bottom = height - 34;
  return { left, bottom, ticks, caption, y: scale([ticks[0], ticks.at(-1)!], [bottom, 40]) };
}

function Grid({ left, right, ticks, caption, y }: Frame & { right: number }) {
  return (
    <>
      <text x={0} y={16} className="axis">
        {fit(caption, right)}
      </text>
      {ticks.map((tick) => (
        <g key={tick}>
          <line x1={left} x2={right} y1={y(tick)} y2={y(tick)} className="grid" />
          <text x={left - 10} y={y(tick)} className="axis" textAnchor="end" dominantBaseline="central">
            {formatShort(tick)}
          </text>
        </g>
      ))}
    </>
  );
}

function drawLines(data: ChartData, labels: string[], series: Series[], width: number, height: number): Drawing {
  const all = series.flatMap(({ values }) => values.filter((value) => value !== null));
  const [min, max] = [Math.min(...all), Math.max(...all)];
  // Start at zero, unless that would squash the lines into the top half.
  const ticks = ticksFor(min >= 0 && min < max * 0.5 ? 0 : min, max, 4);
  const frame = frameFor(ticks, data.ylabel || (series.length === 1 ? series[0].name : ''), height);

  const ends = placeEnds(series, frame.y);
  const endRoom = ends ? Math.min(width * 0.3, Math.max(...ends.map(({ text }) => widthOf(text, 15))) + 16) : 14;
  const right = width - endRoom;
  const x = scale([0, Math.max(1, labels.length - 1)], [frame.left + 6, right - 6]);
  const step = labelStep(labels, right - frame.left);
  const slice = (right - frame.left) / labels.length;

  return {
    width,
    height,
    kind: 'Line chart',
    legend: ends || series.length === 1 ? [] : series.map(({ name }, i) => ({ name, color: colorOf(i) })),
    marks: (
      <>
        <Grid {...frame} right={right} />
        {labels.map((label, i) => {
          const half = widthOf(label) / 2;
          return i % step === 0 ? (
            <text key={i} x={x(i)} y={frame.bottom + 22} className="axis" textAnchor={x(i) < half ? 'start' : x(i) + half > width ? 'end' : 'middle'}>
              {label}
            </text>
          ) : null;
        })}
        {/* The first series is drawn last, so it lies on top. */}
        {series
          .map((line, i) => <path key={i} d={pathOf(line.values, x, frame.y)} className="line" stroke={colorOf(i)} />)
          .reverse()}
        {series.map(({ values }, i) => {
          const last = values.findLastIndex((value) => value !== null);
          return last < 0 ? null : <circle key={i} cx={x(last)} cy={frame.y(values[last]!)} r={5} className="dot" fill={colorOf(i)} />;
        })}
        {ends?.map(({ text, y }, i) => (
          <text key={i} x={right + 6} y={y} className="name" dominantBaseline="central">
            {fit(text, endRoom - 8, 15)}
          </text>
        ))}
      </>
    ),
    targets: labels.map((label, i) => ({
      left: x(i) - slice / 2,
      top: 0,
      width: slice,
      height,
      x: x(i),
      y: Math.min(...series.map(({ values }) => (values[i] === null ? frame.bottom : frame.y(values[i])))),
      title: label,
      values: series.map(({ name, values }, n) => ({ name, value: values[i] === null ? 'No value' : formatNumber(values[i]), color: colorOf(n) })),
    })),
    highlight: (i) => (
      <>
        <line x1={x(i)} x2={x(i)} y1={40} y2={frame.bottom} className="crosshair" />
        {series.map(({ values }, n) => (values[i] === null ? null : <circle key={n} cx={x(i)} cy={frame.y(values[i])} r={5} className="dot" fill={colorOf(n)} />))}
      </>
    ),
  };
}

/** A path with gaps where there is no value. A value with a gap on both sides becomes a dot. */
function pathOf(values: (number | null)[], x: (i: number) => number, y: (value: number) => number): string {
  return values
    .map((value, i) => {
      if (value === null) return '';
      const point = `${x(i).toFixed(1)} ${y(value).toFixed(1)}`;
      if (i > 0 && values[i - 1] !== null) return `L${point}`;
      return `M${point}${values[i + 1] === null || i === values.length - 1 ? 'h0.1' : ''}`;
    })
    .join('');
}

/** Puts the names at the ends of the lines. Null when they would lie on top of each other, so a legend is better. */
function placeEnds(series: Series[], y: (value: number) => number): { text: string; y: number }[] | null {
  if (series.length > 4) return null;
  const ends = series.map(({ name, values }) => {
    const last = values.findLast((value) => value !== null);
    return { text: series.length === 1 ? formatShort(last ?? 0) : name, at: y(last ?? 0), y: 0 };
  });
  let previous = -Infinity;
  for (const end of [...ends].sort((a, b) => a.at - b.at)) {
    end.y = Math.max(end.at, previous + 19);
    if (end.y - end.at > 12) return null;
    previous = end.y;
  }
  return ends;
}

function drawScatter(data: ChartData, width: number, height: number): Drawing {
  const [xAt, yAt] = [data.columns.indexOf(data.x), data.columns.indexOf(data.y[0])];
  const isNumeric = data.rows.every((row) => toNumber(row[xAt]) !== null);
  const names = [...new Set(data.rows.map((row) => String(row[xAt] ?? '')))];
  const points = data.rows.flatMap((row) => {
    const y = toNumber(row[yAt]);
    return y === null ? [] : [{ x: isNumeric ? toNumber(row[xAt])! : names.indexOf(String(row[xAt] ?? '')), y, name: String(row[xAt] ?? '') }];
  });
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const nearZero = (values: number[]) => (Math.min(...values) >= 0 && Math.min(...values) < Math.max(...values) * 0.5 ? 0 : Math.min(...values));
  const frame = frameFor(ticksFor(nearZero(ys), Math.max(...ys), 4), data.ylabel || formatColumn(data.y[0]), height - 24);
  const xTicks = isNumeric ? ticksFor(nearZero(xs), Math.max(...xs), width < 520 ? 3 : 6) : names.map((_, i) => i);
  const step = isNumeric ? 1 : labelStep(names, width - frame.left);
  const x = scale([xTicks[0], xTicks.at(-1)!], [frame.left + 10, width - 24]);

  return {
    width,
    height,
    kind: 'Scatter chart',
    legend: [],
    marks: (
      <>
        <Grid {...frame} right={width - 8} />
        {xTicks.map((tick, i) =>
          i % step === 0 ? (
            <text key={tick} x={x(tick)} y={frame.bottom + 22} className="axis" textAnchor="middle">
              {isNumeric ? formatShort(tick) : names[tick]}
            </text>
          ) : null,
        )}
        <text x={width - 8} y={height - 6} className="axis" textAnchor="end">
          {fit(data.xlabel || formatColumn(data.x), width - frame.left)}
        </text>
        {points.map((point, i) => (
          <circle key={i} cx={x(point.x)} cy={frame.y(point.y)} r={5} className="dot" fill={colorOf(0)} fillOpacity={0.75} />
        ))}
      </>
    ),
    targets: points.map((point) => ({
      left: x(point.x) - 5,
      top: frame.y(point.y) - 5,
      width: 10,
      height: 10,
      x: x(point.x),
      y: frame.y(point.y) - 6,
      title: '',
      values: [
        { name: data.xlabel || formatColumn(data.x), value: isNumeric ? formatNumber(point.x) : point.name },
        { name: data.ylabel || formatColumn(data.y[0]), value: formatNumber(point.y) },
      ],
    })),
    highlight: (i) => <circle cx={x(points[i].x)} cy={frame.y(points[i].y)} r={7} className="outline" />,
  };
}

function drawHeatmap(labels: string[], columns: Series[], width: number, theme: typeof SCREEN): Drawing {
  const all = columns.flatMap(({ values }) => values.filter((value) => value !== null));
  const [min, max] = [Math.min(...all), Math.max(...all)];
  const shade = (value: number) => {
    const t = max > min ? (value - min) / (max - min) : 0.3;
    return t < 0.5 ? mix(theme.series[0], theme.low, t * 2) : mix(theme.ink, theme.series[0], t * 2 - 1);
  };
  const rows = labels.slice(0, MAX_ROWS);
  const labelRoom = Math.min(width * 0.35, Math.max(...rows.map((label) => widthOf(label, 15))) + 16);
  const cell = (width - labelRoom) / columns.length;
  const hasNumbers = cell >= 44;
  const isSlanted = columns.some(({ name }) => widthOf(name) > cell - 8);
  const top = isSlanted ? Math.min(120, Math.max(...columns.map(({ name }) => widthOf(name))) * 0.75 + 16) : 28;
  const height = 38;

  return {
    width,
    height: top + rows.length * height,
    perRow: columns.length,
    kind: 'Heatmap',
    legend: [],
    note: labels.length > MAX_ROWS ? `The first ${MAX_ROWS} of ${labels.length} rows.` : undefined,
    marks: (
      <>
        {columns.map(({ name }, c) => {
          const [cx, cy] = [labelRoom + cell * (c + 0.5), top - 10];
          return (
            <text key={c} x={cx} y={cy} className="axis" textAnchor={isSlanted ? 'start' : 'middle'} transform={isSlanted ? `rotate(-45 ${cx} ${cy})` : undefined}>
              {fit(name, isSlanted ? 130 : cell)}
            </text>
          );
        })}
        {rows.map((label, r) => (
          <g key={r}>
            <text x={0} y={top + height * (r + 0.5)} className="name" dominantBaseline="central">
              {fit(label, labelRoom - 12, 15)}
            </text>
            {columns.map(({ values }, c) => {
              const value = values[r];
              if (value === null) return null;
              const fill = shade(value);
              return (
                <g key={c}>
                  <rect x={labelRoom + cell * c + 1} y={top + height * r + 1} width={cell - 2} height={height - 2} fill={fill} />
                  {hasNumbers && (
                    <text x={labelRoom + cell * (c + 0.5)} y={top + height * (r + 0.5)} className="value" style={{ fill: readableOn(fill, [theme.ink, theme.paper]) }} textAnchor="middle" dominantBaseline="central">
                      {formatShort(value)}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        ))}
      </>
    ),
    targets: rows.flatMap((label, r) =>
      columns.map(({ name, values }, c) => ({
        left: labelRoom + cell * c,
        top: top + height * r,
        width: cell,
        height,
        x: labelRoom + cell * (c + 0.5),
        y: top + height * r,
        title: `${label}, ${name}`,
        values: [{ name: 'Value', value: values[r] === null ? 'No value' : formatNumber(values[r]) }],
      })),
    ),
    highlight: (i) => (
      <rect x={labelRoom + cell * (i % columns.length) + 1} y={top + height * Math.floor(i / columns.length) + 1} width={cell - 2} height={height - 2} className="outline" />
    ),
  };
}
