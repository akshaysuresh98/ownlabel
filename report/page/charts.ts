/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** The charts that are plain HTML. The four that need drawing are in src/charts. */

import * as data from '../content/data.ts';
import { answered, habit, looking, priority, spend, trusting } from '../content/report.ts';
import { columns } from '../lib/columns.ts';
import { number, percent, signed } from '../lib/format.ts';
import { type Html, html } from '../lib/html.ts';
import { partAt, sum } from '../lib/stats.ts';
import { cell, says, sortHead } from './parts.ts';

/** One bar in parts. The parts are as wide as their shares, or as tall on a narrow screen. */
export function partsBar(
  parts: { name: string; share: number; least?: number }[],
  { label, look, textSize = 14 }: { label: string; look: string; textSize?: number },
): Html {
  // On a tablet the bar is about 640 pixels wide, and a letter is about half as wide as the text is high.
  const isTooLong = parts.some(({ name, share, least = share }) => name.length * textSize * 0.52 > (least / 100) * 640);
  return html`<div class="parts ${look}${isTooLong && ' is-stacked'}" role="group" aria-label="${label}" data-marks>
    ${parts.map(
      ({ name, share }) => html`<div class="part" style="--share:${share};--letters:${percent(share).length}" ${says(name, percent(share))}>
        <span class="part-name">${name}</span>
        <b class="part-share">${percent(share)}</b>
      </div>`,
    )}
  </div>`;
}

/** The highest value on the scale of the arrows: 62 gives 70. */
const arrowsEnd = Math.ceil(Math.max(...data.priorities.items.flatMap((item) => [item.from, item.to])) / 10) * 10;

export function arrows(): Html {
  const place = (value: number) => `${((value / arrowsEnd) * 100).toFixed(2)}%`;
  const ticks = Array.from({ length: Math.floor(arrowsEnd / 20) + 1 }, (_, i) => i * 20);
  const { from: before, to: after } = data.priorities;

  return html`<div class="arrows" role="group" aria-label="${priority.figure.title}" data-marks>
    <div class="arrows-scale" aria-hidden="true"><span>${ticks.map((t) => html`<i style="left:${place(t)}">${percent(t)}</i>`)}</span></div>
    ${data.priorities.items.map(({ name, from, to }) => {
      const change = priority.figure.points(signed(to - from));
      return html`<div class="arrow-row" data-from="${from}" data-to="${to}"
        ${says(name, `${percent(from)} (${before}), ${percent(to)} (${after})`, change)}>
        <span class="arrow-name">${name}</span>
        <span class="arrow-track">
          <span class="arrow${to < from && ' is-falling'}" style="left:${place(Math.min(from, to))};width:${place(Math.abs(to - from))}"
            ><i class="arrow-low">${number(Math.min(from, to))}</i><i class="arrow-high">${number(Math.max(from, to))}</i></span>
        </span>
        <b class="arrow-change">${signed(to - from)}</b>
      </div>`;
    })}
  </div>`;
}

export function regionTable(): Html {
  const total = sum(data.wall.region.map((region) => region.count));
  const largest = Math.max(...data.wall.region.map((region) => region.count));
  const [name, count, share, hours] = answered.regions.columns;

  return html`<div class="table-scroll" tabindex="0" role="region" aria-label="${answered.regions.title}">
    <table class="data" data-sortable>
      <thead><tr>
        ${sortHead(name)}${sortHead(count, { number: true, sorted: 'descending' })}
        ${sortHead(share, { number: true })}${sortHead(hours, { number: true })}
      </tr></thead>
      <tbody>${data.wall.region.map(
        (region, i) => html`<tr>
          <th scope="row"><a href="#s01" data-find="${region.name}">${region.name}</a></th>
          ${cell(region.count, { label: count })}
          <td class="is-number" data-value="${((region.count / total) * 100).toFixed(1)}"><span class="meter"
            style="--share:${((region.count / largest) * 100).toFixed(1)}%"></span>${percent((region.count / total) * 100, 1)}</td>
          ${cell(data.hoursSaved[i], { label: hours, digits: 1 })}
        </tr>`,
      )}</tbody>
      <tfoot><tr>
        <th scope="row">${answered.regions.total}</th>
        <td class="is-number">${number(total)}</td><td class="is-number">${percent(100, 1)}</td><td></td>
      </tr></tfoot>
    </table>
  </div>`;
}

export function spendingColumns(): Html {
  const { series } = data.spending;
  const { scale, years } = columns(data.spending, series.map((_, i) => i), 'amount');
  const [first] = spend.steps;

  return html`<div class="columns" id="spending-chart">
    <div class="columns-scale" aria-hidden="true">${scale.map(({ place, label }) => html`<i style="bottom:${place}%"><span>${label}</span></i>`)}</div>
    <div class="columns-plot" data-marks role="group" aria-label="${spend.figure.title}">
      ${years.map(
        ({ year, isEstimate, heights, height, total, says: words }, i) => html`<div class="column${isEstimate && ' is-estimate'}"
          ${says(words.title, words.value, words.note)}>
          <b class="column-total" style="bottom:${height}%">${total}</b>
          <span class="column-bar">${heights.map(
            (part, i) => html`<i class="column-part${first.series.includes(i) && ' is-lit'}" style="height:${part}%;--color:var(--series-${i + 1});--on-color:var(--on-series-${i + 1})" data-letter="${letter(i)}"></i>`,
          )}</span>
          <span class="column-year">${shortYear(year, i)}${isEstimate && html`<small>${spend.figure.estimate}</small>`}</span>
        </div>`,
      )}
    </div>
  </div>`;
}

/** On a phone, only the first year is written in full: 2019, 20, 21. */
const shortYear = (year: string, i: number): Html | string =>
  i > 0 && /^\d{4}$/.test(year) ? html`<i>${year.slice(0, 2)}</i>${year.slice(2)}` : year;

/** Each series has a letter as well as a colour, like the lines of a metro. */
export const letter = (series: number): string => String.fromCharCode(65 + series);

/** The step of the heatmap that a value falls into, from 1 to 6. */
const HEAT_LIMITS = [10, 25, 45, 65, 80];
const heatStep = (value: number) => HEAT_LIMITS.filter((limit) => value >= limit).length + 1;

export function heatTable(): Html {
  const { columns, rows } = data.habits;
  const average = columns.length - 1;

  return html`<div class="table-scroll" tabindex="0" role="region" aria-label="${habit.figure.title}">
      <table class="heat" data-sortable data-marks>
        <thead><tr>
          <th scope="col">${habit.figure.column}</th>
          ${columns.map((column) => sortHead(column, { number: true }))}
        </tr></thead>
        <tbody>${rows.map(
          ({ name, values }) => html`<tr>
            <th scope="row">${name}</th>
            ${values.map((value, i) => {
              const note =
                i === average ? habit.figure.average : habit.figure.difference(signed(value - values[average]));
              return html`<td data-value="${value}"><span class="heat-cell" style="--heat:var(--heat-${heatStep(value)});--on-heat:var(--on-heat-${heatStep(value)})"
                ${says(`${name}, ${columns[i]}`, percent(value), note)}>${number(value)}</span></td>`;
            })}
          </tr>`,
        )}</tbody>
      </table>
    </div>
    <ul class="heat-key" aria-hidden="true">
      ${[0, ...HEAT_LIMITS].map((from, i) => {
        const to = HEAT_LIMITS[i];
        return html`<li style="--heat:var(--heat-${i + 1})">${to ? `${number(from)}–${percent(to - 1)}` : `${percent(from)}+`}</li>`;
      })}
    </ul>`;
}

export function waffle(): Html {
  const [first] = data.trust.groups;
  return html`<div class="waffle" data-waffle>
    ${Array.from({ length: 100 }, (_, i) => html`<i class="is-${partAt(first.values, i)}"></i>`)}
  </div>`;
}

export function opinionRows(): Html {
  /** The widest bar on either side of the middle sets the scale for all of them. */
  const sides = data.opinions.items.flatMap(({ values: [a, b, c, d, e] }) => [a + b + c / 2, c / 2 + d + e]);
  const width = Math.max(...sides) * 2;

  return html`<div class="opinions" data-marks>
    ${data.opinions.items.map(({ text, values }, order) => {
      const disagree = values[0] + values[1];
      const agree = values[3] + values[4];
      const start = 50 - ((disagree + values[2] / 2) / width) * 100;
      return html`<div class="opinion" data-order="${order}" data-agree="${agree}">
        <p>${text}</p>
        <div class="opinion-bar" style="--start:${start.toFixed(2)}%;--width:${((sum(values) / width) * 100).toFixed(2)}%">
          <span class="opinion-parts">${values.map(
            (value, i) => html`<span class="opinion-part" style="--share:${value};--color:var(--opinion-${i + 1})"
              ${says(data.opinions.scale[i], percent(value), text)}></span>`,
          )}</span>
        </div>
        <p class="opinion-sum"><span>${trusting.opinions.disagree(percent(disagree))}</span><span>${trusting.opinions.agree(percent(agree))}</span></p>
      </div>`;
    })}
  </div>
  <ul class="key" aria-hidden="true">${data.opinions.scale.map(
    (name, i) => html`<li><i style="background:var(--opinion-${i + 1})"></i>${name}</li>`,
  )}</ul>`;
}

/** A small line for a table row. All rows share one scale, so their heights can be compared. */
function sparkline(values: number[], highest: number): Html {
  const [width, height, edge] = [104, 28, 4];
  const x = (i: number) => edge + (i * (width - edge * 2)) / (values.length - 1);
  const y = (value: number) => height - edge - (value * (height - edge * 2)) / highest;
  const points = values.map((value, i) => `${x(i).toFixed(1)},${y(value).toFixed(1)}`).join(' ');
  const last = values.length - 1;

  return html`<svg class="sparkline" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img"
    aria-label="${values.map((value, i) => `${data.marketYears[i]}: ${percent(value, 1)}`).join(', ')}"><polyline points="${points}"/><circle
    cx="${x(last).toFixed(1)}" cy="${y(values[last]).toFixed(1)}" r="4"/></svg>`;
}

export function marketTable(): Html {
  const { columns, table } = looking.markets;
  const { markets, marketYears } = data;
  const last = marketYears.length - 1;
  const highest = Math.max(...markets.flatMap((market) => market.trend));
  const byShare = [...markets].sort((a, b) => b.trend[last] - a.trend[last]);

  return html`<div class="table-scroll" tabindex="0" role="region" aria-label="${table}">
    <table class="data markets" data-sortable id="markets">
      <thead><tr>
        ${sortHead(columns.name)}${sortHead(columns.region)}${sortHead(columns.count, { number: true })}
        ${sortHead(columns.policy, { number: true })}${sortHead(columns.share, { number: true, sorted: 'descending' })}
        ${sortHead(columns.gain, { number: true })}${sortHead(columns.change, { number: true })}
        <th scope="col">${columns.trend(marketYears[0], marketYears[last])}</th>
      </tr></thead>
      <tbody>${byShare.map(
        ({ name, region, count, policy, gain, trend }) => html`<tr data-name="${name}" data-region="${region}" data-trend="${trend.join(' ')}">
          <th scope="row">${name}</th>
          <td>${region}</td>
          ${cell(count, { label: '' })}
          <td class="is-number" data-value="${policy}"><span class="meter" style="--share:${policy}%"></span>${number(policy)}</td>
          <td class="is-number" data-value="${trend[last]}"><span class="meter" style="--share:${((trend[last] / highest) * 100).toFixed(1)}%"></span>${number(trend[last], 1)}</td>
          ${cell(gain, { label: '' })}
          ${cell(Number((trend[last] - trend[last - 1]).toFixed(1)), { label: '', as: 'signed', digits: 1 })}
          <td>${sparkline(trend, highest)}</td>
        </tr>`,
      )}</tbody>
    </table>
  </div>`;
}
