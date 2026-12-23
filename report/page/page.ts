/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** The whole page as HTML. It is written when the report is built, so it can be read without a script. */

import { brand } from '../brand.config.ts';
import * as data from '../content/data.ts';
import * as words from '../content/report.ts';
import { longestWord, number, percent } from '../lib/format.ts';
import { type Html, html } from '../lib/html.ts';
import { sum } from '../lib/stats.ts';
import { arrows, heatTable, letter, marketTable, opinionRows, partsBar, regionTable, spendingColumns, waffle } from './charts.ts';
import { arrow, chevron, halves, pictograms, shape } from './icons.ts';
import { choices, figure } from './parts.ts';

const { labels, report } = words;

/** In reading order. The keys 1 to 9 and 0 go to them. */
export const sections = (['overview', ...words.order] as const).map((key, i) => ({
  id: `s${String(i + 1).padStart(2, '0')}`,
  number: i + 1,
  name: words[key].name,
  pictogram: pictograms[key],
}));

const paragraphs = (texts: string[]): Html[] => texts.map((text) => html`<p>${text}</p>`);
const names = (groups: { name: string }[]) => Object.fromEntries(groups.map((group) => [group.name, group.name]));

/** One numbered section. Its number hangs from the top edge like a sign, and stays in view. */
function section(position: number, title: string, body: Html, look = ''): Html {
  const { id } = sections[position - 1];
  return html`<section class="stop ${look}" id="${id}" aria-labelledby="${id}-title" data-stop>
    <div class="frame">
      <div class="stop-rail" aria-hidden="true"><p class="stop-number">${position}</p></div>
      <h2 id="${id}-title" tabindex="-1" style="--longest:${longestWord(title)}">${title}</h2>
      ${body}
    </div>
  </section>`;
}

const logo = brand.logo && html`<img src="${brand.logo.src}" width="${brand.logo.width}" height="${brand.logo.height}" alt="${brand.name}" />`;

const bar = (): Html => html`<header class="bar">
  <div class="bar-inner">
    <a class="bar-name${logo && ' is-logo'}" href="#s01">${logo || brand.name}</a>
    <nav class="bar-stops" aria-label="${labels.sections}" aria-keyshortcuts="j k 1 2 3 4 5 6 7 8 9 0">
      <ol>${sections.map(
        (stop, i) =>
          html`<li><a href="#${stop.id}" aria-label="${stop.number}, ${stop.name}" data-name="${stop.name}"
            ${i === 0 && html`aria-current="true"`}>${stop.number}</a></li>`,
      )}</ol>
    </nav>
    <div class="bar-steps">
      <button type="button" class="bar-button is-step" id="previous" aria-label="${labels.previous}">${arrow}</button>
      <button type="button" class="bar-button" id="directory-button" popovertarget="directory">
        <span class="sr">${labels.directory}: </span><span class="bar-position" data-position>${labels.position('1', String(sections.length))}</span>
        <span class="bar-current" data-current>${sections[0].name}</span>${chevron}
      </button>
      <button type="button" class="bar-button is-step is-next" id="next" aria-label="${labels.next}">${arrow}</button>
    </div>
    ${brand.themes.length > 1 && html`<button type="button" class="bar-button" id="colours-button" popovertarget="colours">
      ${halves}<span>${labels.colours}</span>
    </button>`}
  </div>
  <div class="bar-progress" data-progress aria-hidden="true"></div>
</header>

<nav class="directory" id="directory" popover aria-label="${labels.directory}">
  <ol>${sections.map(
    (stop, i) => html`<li><a href="#${stop.id}" ${i === 0 && html`aria-current="true"`}>${stop.pictogram}<b>${stop.number}</b> ${stop.name}</a></li>`,
  )}</ol>
</nav>

${brand.themes.length > 1 && html`<div class="colours" id="colours" popover role="dialog" aria-labelledby="colours-title">
  <h2 id="colours-title">${labels.colours}</h2>
  <p>${labels.coloursHint}</p>
  <fieldset>
    <legend class="sr">${labels.colours}</legend>
    ${brand.themes.map(
      (theme, i) => html`<label class="colour" style="--its-sign:${theme.sign};--its-text:${theme.onSign}">
        <input type="radio" name="theme" value="${theme.id}" ${i === 0 && html`checked`} />
        <span>${theme.name}<i>${[theme.paper, theme.ink, ...theme.series].map((color) => html`<i style="background:${color}"></i>`)}</i></span>
      </label>`,
    )}
  </fieldset>
  <button type="button" class="button" id="colours-reset" disabled>${labels.reset}</button>
  <p class="colours-note" id="colours-note">${labels.saved}</p>
  <label class="check"><input type="checkbox" id="shortcuts" checked />${labels.shortcuts}</label>
</div>`}`;

function hero(): Html {
  const { figure: words1 } = words.overview;
  const rows = (['region', 'size', 'type'] as const).flatMap((view) =>
    data.wall[view].map((group) => [group.name, group.count, group.yes, (group.yes / group.count) * 100]),
  );
  const total = sum(data.wall.region.map((group) => group.count));
  const yes = sum(data.wall.region.map((group) => group.yes));

  return html`<section class="hero" id="s01" aria-labelledby="s01-title" data-stop>
    <div class="frame">
      <h1 id="s01-title" tabindex="-1" style="--longest:${longestWord(report.title)}">${report.title}</h1>
      <p class="hero-intro">${report.intro}</p>
      ${report.notice && html`<p class="notice">${report.notice}</p>`}
      ${figure({
        id: 'wall-figure',
        title: words1.title,
        unit: html`${words1.unit} <span class="wall-keys"><span><i></i>${words1.filled}</span> <span class="is-open"><i></i>${words1.open}</span></span>`,
        controls: choices({ name: 'wall', label: labels.view, values: words1.views, chosen: 'all' }),
        chart: html`<div class="wall" id="wall"></div>`,
        table: {
          columns: [
            { label: words1.columns[0] },
            { label: words1.columns[1], as: 'number' },
            { label: words1.columns[2], as: 'number' },
            { label: words1.columns[3], as: 'percent' },
          ],
          rows: [[words1.views.all, total, yes, (yes / total) * 100], ...rows],
        },
      })}
    </div>
  </section>
  <section class="facts" aria-label="${labels.keyFigures}">
    <dl class="frame">${report.facts.map(({ value, text }) => html`<div><dt>${text}</dt><dd>${value}</dd></div>`)}</dl>
  </section>`;
}

const answered = (position: number) =>
  section(
    position,
    words.answered.title,
    html`<div class="stop-text">${paragraphs(words.answered.text)}</div>
    <div class="stop-chart">
      ${figure({
        id: 'roles',
        title: words.answered.roles.title,
        unit: words.answered.roles.unit,
        chart: partsBar(data.roles, { label: words.answered.roles.title, look: 'is-first' }),
        table: {
          columns: [{ label: words.answered.roles.columns[0] }, { label: words.answered.roles.columns[1], as: 'percent' }],
          rows: data.roles.map((role) => [role.name, role.share]),
        },
      })}
      ${figure({
        id: 'regions',
        title: words.answered.regions.title,
        unit: words.answered.regions.unit,
        chart: regionTable(),
      })}
    </div>`,
  );

function priorities(position: number): Html {
  const { figure: text, title } = words.priority;
  const [name, from, to, change] = text.columns;
  return section(
    position,
    title,
    html`<div class="stop-text">${paragraphs(words.priority.text)}</div>
    <div class="stop-chart">${figure({
      id: 'priorities',
      title: text.title,
      unit: text.unit,
      controls: choices({ name: 'priorities', label: labels.sort, values: text.sort, chosen: 'to' }),
      chart: arrows(),
      table: {
        columns: [{ label: name }, { label: from, as: 'percent' }, { label: to, as: 'percent' }, { label: change, as: 'signed' }],
        rows: data.priorities.items.map((item) => [item.name, item.from, item.to, item.to - item.from]),
      },
    })}</div>`,
  );
}

function budgets(position: number): Html {
  const { figure: text, title } = words.budget;
  const { parts, groups } = data.budgets;
  return section(
    position,
    title,
    html`<div class="stop-text is-wide">${paragraphs(words.budget.text)}</div>
    <div class="stop-chart is-wide">${figure({
      id: 'budgets',
      title: text.title,
      unit: text.unit,
      controls: choices({ name: 'budgets', label: text.groups, values: names(groups), chosen: groups[0].name }),
      chart: html`${partsBar(
        parts.map((name, i) => ({ name, share: groups[0].values[i], least: Math.min(...groups.map((group) => group.values[i])) })),
        { label: text.title, look: 'is-huge', textSize: 22 },
      )}<p class="sr" aria-live="polite" id="budgets-live"></p>`,
      table: {
        columns: text.columns.map((label, i) => (i ? { label, as: 'percent' } : { label })),
        rows: groups.map((group) => [group.name, ...group.values]),
      },
    })}</div>`,
    'is-sign',
  );
}

function adopting(position: number): Html {
  const { figure: text, title, milestones } = words.adopting;
  return section(
    position,
    title,
    html`<div class="stop-text">${paragraphs(words.adopting.text)}</div>
    <div class="stop-chart is-following">${figure({
      id: 'adoption',
      title: text.title,
      unit: text.unit,
      chart: html`<div class="drawing" id="adoption-chart"></div>`,
      table: {
        columns: [{ label: text.columns[0] }, { label: text.columns[1], as: 'percent' }],
        rows: data.adoption.map(({ year, value }) => [String(year), value]),
      },
    })}</div>
    <div class="stop-text stop-more">
      <h3 id="route-title">${milestones}</h3>
      <div class="route" id="route" role="group" aria-labelledby="route-title" style="--half:${Math.ceil(data.milestones.length / 2)}">${data.milestones.map(
        (stop, i) => html`<details name="route" ${i === 1 && html`open`}>
          <summary><span>${stop.date}</span> ${stop.title}</summary>
          <p>${stop.text}</p>
        </details>`,
      )}</div>
    </div>`,
  );
}

function spending(position: number): Html {
  const { figure: text, steps, title } = words.spend;
  const { series, years } = data.spending;
  return section(
    position,
    title,
    html`<div class="stop-text">
      ${paragraphs(words.spend.text)}
      <div class="steps" id="steps">${steps.map(
        (step, i) => html`<button type="button" class="step" aria-pressed="${String(i === 0)}">
          <span class="step-period">${step.period}</span>
          <strong>${step.title}</strong>
          <span>${step.text}</span>
        </button>`,
      )}</div>
    </div>
    <div class="stop-chart is-following">${figure({
      id: 'spending',
      title: text.title,
      unit: html`<span id="spending-unit">${text.unit.amount}</span>`,
      controls: [
        html`<div class="choices" role="group" aria-label="${labels.series}" id="spending-series">
          <span class="choices-label" aria-hidden="true">${labels.series}</span>
          ${series.map(
            (one, i) => html`<button type="button" class="choice" value="${i}" aria-pressed="true"><i
              class="letter" style="--color:var(--series-${i + 1});--on-color:var(--on-series-${i + 1})">${letter(i)}</i>${one}</button>`,
          )}
        </div>`,
        choices({ name: 'spending', label: labels.view, values: text.views, chosen: 'amount' }),
      ],
      chart: spendingColumns(),
      table: {
        columns: [text.columns[0], ...series, text.columns[1]].map((label, i) => (i ? { label, as: 'number' } : { label })),
        rows: years.map(({ year, values, estimate }) => [estimate ? `${year} (${text.estimate})` : year, ...values, sum(values)]),
      },
    })}</div>`,
  );
}

function habits(position: number): Html {
  const { figure: text, title } = words.habit;
  return section(
    position,
    title,
    html`<div class="stop-text is-wide">${paragraphs(words.habit.text)}</div>
    <div class="stop-chart is-wide">${figure({
      id: 'habits',
      title: text.title,
      unit: text.unit,
      controls: html`<label class="slider"><span id="fade-label">${text.fade(percent(0))}</span>
          <input type="range" id="fade" min="0" max="90" step="5" value="0" /></label>
        <p class="unit" id="fade-count" aria-live="polite"></p>`,
      chart: heatTable(),
    })}</div>`,
  );
}

function trusting(position: number): Html {
  const { figure: text, opinions, title } = words.trusting;
  const { groups, parts } = data.trust;
  const [first] = groups;
  return html`${section(
    position,
    title,
    html`<div class="stop-text">${paragraphs(words.trusting.text)}</div>
    <div class="stop-chart">${figure({
      id: 'trust',
      title: text.title,
      unit: text.unit,
      controls: choices({ name: 'trust', label: text.groups, values: names(groups), chosen: first.name }),
      chart: html`<div class="trust">
        ${waffle()}
        <div>
          <p class="trust-number"><b data-verified>${number(first.values[0])}</b> <span>${text.outOf}</span></p>
          <ul class="key is-waffle">${parts.map(
            (part, i) => html`<li><i class="is-${i}"></i>${part} <b data-part>${number(first.values[i])}</b></li>`,
          )}</ul>
          <p class="sr" aria-live="polite" id="trust-live"></p>
        </div>
      </div>`,
      table: {
        columns: text.columns.map((label, i) => (i ? { label, as: 'percent' } : { label })),
        rows: groups.map((group) => [group.name, ...group.values]),
      },
    })}</div>`,
    'is-sign',
  )}
  <section class="stop is-continued" aria-labelledby="opinions-title">
    <div class="frame">
      <h2 class="is-small" id="opinions-title">${opinions.heading}</h2>
      <div class="stop-text"><p>${opinions.text}</p></div>
      <div class="stop-chart">${figure({
        id: 'opinions',
        title: opinions.title,
        unit: opinions.unit,
        controls: choices({ name: 'opinions', label: labels.sort, values: opinions.sort, chosen: 'original' }),
        chart: opinionRows(),
        table: {
          columns: [{ label: opinions.column }, ...data.opinions.scale.map((label) => ({ label, as: 'percent' as const }))],
          rows: data.opinions.items.map((item) => [item.text, ...item.values]),
        },
      })}</div>
    </div>
  </section>`;
}

function costing(position: number): Html {
  const { figure: text, title, slope, fit } = words.costing;
  return section(
    position,
    title,
    html`<div class="stop-text">
      ${paragraphs(words.costing.text)}
      <dl class="readings">
        <div><dt>${slope}</dt><dd id="slope">–</dd></div>
        <div><dt>${fit}</dt><dd id="fit">–</dd></div>
      </dl>
      <p class="unit" id="costs-none" role="status" hidden>${words.costing.none}</p>
    </div>
    <div class="stop-chart">${figure({
      id: 'costs',
      title: text.title,
      unit: text.unit,
      controls: [
        html`<div class="choices" role="group" aria-label="${text.types}" id="cost-types">
          <span class="choices-label" aria-hidden="true">${text.types}</span>
          ${data.costs.map(
            (type) => html`<button type="button" class="choice" value="${type.name}" aria-pressed="true">${shape(type.shape)}${type.name}</button>`,
          )}
        </div>`,
        html`<label class="slider"><span id="lowest-label">${text.lowest(number(0))}</span>
          <input type="range" id="lowest" min="0" max="90" step="5" value="0" /></label>`,
        html`<label class="check"><input type="checkbox" id="trend" checked />${text.trend}</label>`,
      ],
      chart: html`<div class="drawing" id="costs-chart"></div>`,
      table: {
        columns: [{ label: text.columns[0] }, { label: text.columns[1], as: 'number' }, { label: text.columns[2], as: 'number' }],
        rows: data.costs.flatMap((type) => type.points.map(([score, cost]) => [type.name, score, cost])),
      },
    })}</div>`,
  );
}

function looking(position: number): Html {
  const { figure: text, title, markets } = words.looking;
  const regions = [...new Set(data.markets.map((market) => market.region))];
  const all = String(data.markets.length);
  return section(
    position,
    title,
    html`<div class="stop-text">${paragraphs(words.looking.text)}</div>
    <div class="stop-chart">${figure({
      id: 'outlook',
      title: text.title,
      unit: text.unit,
      chart: partsBar(data.outlook, { label: text.title, look: 'is-first is-tall', textSize: 15 }),
      table: {
        columns: [{ label: text.columns[0] }, { label: text.columns[1], as: 'percent' }],
        rows: data.outlook.map((plan) => [plan.name, plan.share]),
      },
    })}</div>
    <div class="stop-table">
      <h3 class="is-large">${markets.heading}</h3>
      <p>${markets.text}</p>
      <div class="controls">
        <label class="search"><span class="sr">${markets.search}</span>
          <input type="search" id="market-search" placeholder="${markets.search}" autocomplete="off" /></label>
        ${choices({ name: 'markets', label: markets.regions, values: { '': markets.all, ...Object.fromEntries(regions.map((r) => [r, r])) }, chosen: '' })}
        <button type="button" class="button" id="market-download">${markets.download}</button>
      </div>
      <p class="unit" id="market-count" aria-live="polite">${markets.count(all, all)}</p>
      ${marketTable()}
      <p class="none" id="market-none" hidden>${markets.none} <button type="button" class="button">${markets.clear}</button></p>
    </div>`,
  );
}

const footer = (): Html => html`<footer class="end">
  <div class="frame">
    <a class="end-name" href="#s01" style="--longest:${longestWord(brand.name)}">${brand.name}</a>
    <p>${brand.footer.text}</p>
    <div class="end-keys">
      <h2>${labels.keyboard}</h2>
      <dl>${labels.keys.map(({ keys, text }) => {
        const shown = keys === 'numbers' ? html`<kbd>1</kbd>–<kbd>${Math.min(sections.length, 10) % 10}</kbd>` : keys.map((key) => html`<kbd>${key}</kbd>`);
        return html`<div><dt>${shown}</dt><dd>${text}</dd></div>`;
      })}</dl>
    </div>
    ${brand.footer.links.length > 0 && html`<ul class="end-links">${brand.footer.links.map((link) => html`<li><a href="${link.href}">${link.label}</a></li>`)}</ul>`}
    <a class="end-start" href="#s01">${arrow}${labels.toStart}</a>
  </div>
</footer>`;

const renderers: Record<words.SectionName, (position: number) => Html> = {
  answered,
  priority: priorities,
  budget: budgets,
  adopting,
  spend: spending,
  habit: habits,
  trusting,
  costing,
  looking,
};

export const renderPage = (): string =>
  html`<a class="skip" href="#main">${labels.skip}</a>
${bar()}
<main id="main" tabindex="-1">
${hero()}
${words.order.map((name, i) => renderers[name](i + 2))}
</main>
${footer()}
<div class="layout-grid" id="layout-grid" aria-hidden="true" hidden><div class="frame">${Array.from({ length: 12 }, () => html`<i></i>`)}</div></div>
<div class="tip" id="tip" role="tooltip" hidden><span></span><b></b><small></small></div>
<p class="sr" id="colours-live" role="status"></p>`.text;
