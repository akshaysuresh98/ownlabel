/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { type KeyboardEvent, type PointerEvent, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ChartData, ReportChart } from '../../lib/report';
import { DataTable } from '../components/DataTable';
import { Dialog } from '../components/Dialog';
import { type Drawing, draw } from './draw';
import { readSeries, toNumber } from './scale';

/** Without any number there is nothing to draw, so the picture is shown. */
const canDraw = (data: ChartData | undefined): data is ChartData =>
  data !== undefined && (data.type === 'scatter' ? data.rows.some((row) => toNumber(row[data.columns.indexOf(data.y[0])]) !== null) : readSeries(data).series.some(({ values }) => values.some((value) => value !== null)));

/** A chart with its title, the numbers behind it, and a larger view. */
export function Chart({ chart }: { chart: ReportChart }) {
  const { title, caption, data } = chart;
  const [hasNumbers, setHasNumbers] = useState(false);
  const [isLarge, setIsLarge] = useState(false);
  const numbersId = useId();
  const isDrawn = canDraw(data);

  return (
    <figure className="chart">
      <figcaption>
        <h3>{title}</h3>
        {caption && <p>{caption}</p>}
      </figcaption>
      {isDrawn ? <Drawn data={data} title={title} /> : <Picture chart={chart} />}
      <div className="chart-actions">
        {data && (
          <button type="button" className="link" aria-expanded={hasNumbers} aria-controls={numbersId} onClick={() => setHasNumbers(!hasNumbers)}>
            {hasNumbers ? 'Hide the numbers' : 'Show the numbers'}
          </button>
        )}
        {(isDrawn || chart.image) && (
          <button type="button" className="link" onClick={() => setIsLarge(true)}>
            Enlarge
          </button>
        )}
      </div>
      <div id={numbersId} hidden={!hasNumbers}>
        {hasNumbers && data && <DataTable label={`The numbers behind ${title}`} columns={data.columns} rows={data.rows} />}
      </div>
      {isLarge && (
        <Dialog title={title} onClose={() => setIsLarge(false)}>
          {isDrawn ? <Drawn data={data} title={title} isLarge /> : <Picture chart={chart} />}
        </Dialog>
      )}
    </figure>
  );
}

/** For paper: no tooltips, and always the same width. */
export function PrintedChart({ chart }: { chart: ReportChart }) {
  const { title, caption, data } = chart;
  return (
    <figure className="chart">
      <figcaption>
        <h3>{title}</h3>
        {caption && <p>{caption}</p>}
      </figcaption>
      {canDraw(data) ? <Marks drawing={draw(data, 680, { isPaper: true })} label={title} isPaper /> : <Picture chart={chart} />}
    </figure>
  );
}

function Picture({ chart }: { chart: ReportChart }) {
  const [isGone, setIsGone] = useState(false);
  if (!chart.image || isGone) return <p className="note">This picture is no longer on the server. Run the analysis again to get it back.</p>;
  return <img src={chart.image} width={1170} height={650} alt={chart.caption || chart.title} onError={() => setIsGone(true)} />;
}

function Legend({ items }: { items: Drawing['legend'] }) {
  if (!items.length) return null;
  return (
    <ul className="legend">
      {items.map(({ name, color }) => (
        <li key={name}>
          <span className="swatch" style={{ background: color }} />
          {name}
        </li>
      ))}
    </ul>
  );
}

function Marks({ drawing, label, active, isPaper }: { drawing: Drawing; label: string; active?: number | null; isPaper?: boolean }) {
  const { width, height, marks, legend, note, kind } = drawing;
  return (
    <>
      <Legend items={legend} />
      <svg className="plot" width={width} height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMinYMin" role="img" aria-label={`${kind}: ${label}`}>
        {marks}
        {active != null && drawing.highlight(active)}
      </svg>
      {note && (
        <p className="note">
          {note}
          {!isPaper && ' The numbers have all of them.'}
        </p>
      )}
    </>
  );
}

/** Draws the chart as wide as the page allows, and shows its values to a pointer or the arrow keys. */
function Drawn({ data, title, isLarge }: { data: ChartData; title: string; isLarge?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  const hintId = useId();

  useLayoutEffect(() => {
    const element = box.current!;
    const measure = () => setWidth(Math.floor(element.clientWidth));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const drawing = useMemo(() => {
    if (!width) return null;
    return draw(data, width, { height: isLarge ? Math.max(320, Math.min(620, window.innerHeight * 0.62)) : undefined });
  }, [data, width, isLarge]);
  const target = active !== null ? drawing?.targets[active] : undefined;

  const point = (event: PointerEvent) => {
    const { left, top } = box.current!.querySelector('svg')!.getBoundingClientRect();
    setActive(findTarget(drawing!, event.clientX - left, event.clientY - top));
  };

  const move = (event: KeyboardEvent) => {
    const { targets, perRow = 1 } = drawing!;
    const steps: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: perRow, ArrowUp: -perRow, Home: -targets.length, End: targets.length };
    if (event.key === 'Escape' && active !== null) {
      event.stopPropagation();
      event.preventDefault();
      setActive(null);
    } else if (event.key in steps) {
      event.preventDefault();
      const next = active === null ? 0 : active + steps[event.key];
      setActive(Math.max(0, Math.min(targets.length - 1, next)));
    }
  };

  return (
    <div
      ref={box}
      className="drawn"
      tabIndex={0}
      role="group"
      aria-label={title}
      aria-describedby={hintId}
      onKeyDown={drawing ? move : undefined}
      onBlur={() => setActive(null)}
      onPointerMove={drawing ? point : undefined}
      onPointerDown={drawing ? point : undefined}
      onPointerLeave={(event) => event.pointerType === 'mouse' && setActive(null)}
    >
      <span id={hintId} className="hidden">
        Use the arrow keys to read the values.
      </span>
      {drawing && <Marks drawing={drawing} label={title} active={active} />}
      {target && drawing && <Tooltip target={target} width={drawing.width} box={box.current!} />}
      <span className="hidden" aria-live="polite">
        {target && `${target.title && `${target.title}: `}${target.values.map(({ name, value }) => `${name} ${value}`).join(', ')}`}
      </span>
    </div>
  );
}

/** The part of the chart under the pointer, or a point close to it. */
function findTarget({ targets }: Drawing, x: number, y: number): number | null {
  let best: number | null = null;
  let bestDistance = 20;
  targets.forEach(({ left, top, width, height }, i) => {
    const distance = Math.hypot(Math.max(left - x, 0, x - left - width), Math.max(top - y, 0, y - top - height));
    // Where areas meet or overlap, the one whose middle is closest wins.
    const score = distance + Math.hypot(x - left - width / 2, y - top - height / 2) / 10_000;
    if (score < bestDistance) [best, bestDistance] = [i, score];
  });
  return best;
}

function Tooltip({ target, width, box }: { target: Drawing['targets'][number]; width: number; box: HTMLElement }) {
  const { x, y, title, values } = target;
  const plotTop = box.querySelector('svg')!.getBoundingClientRect().top - box.getBoundingClientRect().top;
  const isLeft = x > width / 2;
  const above = plotTop + y - 10;
  const room = 44 + values.length * 24;
  // Beside the pointer when there is no room above it.
  const style = above > room ? { top: above, transform: `translate(${isLeft ? '-100%' : '0'}, -100%)` } : { top: plotTop + y + 14, transform: isLeft ? 'translateX(-100%)' : undefined };
  return (
    <div className="tooltip" style={{ left: isLeft ? x - 12 : x + 12, ...style }} aria-hidden="true">
      {title && <p>{title}</p>}
      <dl>
        {values.map(({ name, value, color }) => (
          <div key={name}>
            <dt>
              {color && <span className="swatch" style={{ background: color }} />}
              {name}
            </dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
