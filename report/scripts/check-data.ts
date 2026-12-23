/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** Looks for slips in content/data.ts: numbers that don't add up, or lists that don't fit together. */

import * as data from '../content/data.ts';
import { spend } from '../content/report.ts';
import { sum } from '../lib/stats.ts';

const problems: string[] = [];
let count = 0;
const check = (isRight: boolean, problem: string) => {
  count++;
  if (!isRight) problems.push(problem);
};

const adds = (where: string, values: number[]) =>
  check(Math.abs(sum(values) - 100) < 0.05, `${where}: the shares add up to ${Number(sum(values).toFixed(2))}, not 100`);
const fits = (where: string, values: unknown[], names: unknown[]) =>
  check(values.length === names.length, `${where}: ${values.length} values for ${names.length} names`);
const rises = (where: string, values: number[]) =>
  check(values.every((value, i) => i === 0 || value >= values[i - 1]), `${where}: not in order of time`);
const differ = (where: string, names: string[]) =>
  check(new Set(names).size === names.length, `${where}: a name is used twice`);

// 1 Overview
const { region, size, type, perSquare } = data.wall;
const everyone = sum(region.map((group) => group.count));
const filled = sum(region.map((group) => group.yes));
for (const [view, groups] of Object.entries({ region, size, type })) {
  const [all, yes] = [sum(groups.map((group) => group.count)), sum(groups.map((group) => group.yes))];
  check(all === everyone, `Wall by ${view}: the groups add up to ${all}, but by region to ${everyone}`);
  check(yes === filled, `Wall by ${view}: ${yes} squares are filled, but by region ${filled}`);
  differ(`Wall by ${view}`, groups.map((group) => group.name));
  for (const { name, count: all, yes } of groups) check(yes >= 0 && yes <= all, `Wall, ${name}: ${yes} filled of ${all}`);
}
check(everyone / perSquare <= 1500, `Wall: ${Math.round(everyone / perSquare)} squares are too many. Raise perSquare.`);

// 2 Who answered, 4 Budgets, 8 Trust, 10 Outlook
adds('Roles', data.roles.map((role) => role.share));
adds('Outlook', data.outlook.map((plan) => plan.share));
fits('Hours saved', data.hoursSaved, region);
for (const [name, { parts, groups }] of Object.entries({ Budgets: data.budgets, Trust: data.trust })) {
  for (const group of groups) {
    adds(`${name}, ${group.name}`, group.values);
    fits(`${name}, ${group.name}`, group.values, parts);
  }
}
check(data.trust.parts.length === 3, 'Trust: the hundred squares have three patterns, so there must be three parts');
for (const { text, values } of data.opinions.items) {
  adds(`Opinions, "${text}"`, values);
  fits(`Opinions, "${text}"`, values, data.opinions.scale);
}

// 5 Adoption
const last = data.adoption[data.adoption.length - 1];
rises('Adoption', data.adoption.map((point) => point.year));
rises('Milestones', data.milestones.map((stop) => stop.at));
for (const { at, title } of data.milestones) {
  check(at >= data.adoption[0].year && at <= last.year, `Milestone "${title}": ${at.toFixed(1)} is outside the years of the chart`);
}
check(
  Math.round((filled / everyone) * 100) === Math.round(last.value),
  `Adoption ends at ${last.value}%, but ${Math.round((filled / everyone) * 100)}% of the wall is filled`,
);

// 6 Spending
const { series, years } = data.spending;
check(series.length <= 4, `Spending: ${series.length} series, but the themes have colours for 4`);
for (const { year, values } of years) fits(`Spending, ${year}`, values, series);
for (const step of spend.steps) {
  check(step.series.every((i) => i in series), `Spending, step "${step.title}": points to a series that isn't there`);
}

// 3 Priorities, 7 Old ways, 9 Costs, 10 Markets
const shares = [
  ...data.priorities.items.flatMap((item) => [item.from, item.to]),
  ...data.habits.rows.flatMap((row) => row.values),
  ...data.markets.flatMap((market) => [market.policy, ...market.trend]),
];
check(shares.every((share) => share >= 0 && share <= 100), 'A share is below 0 or above 100');
for (const { name, values } of data.habits.rows) fits(`Old ways, ${name}`, values, data.habits.columns);
for (const { name, points } of data.costs) check(points.length > 0, `Costs, ${name}: has no marks`);
for (const { name, trend, region: place } of data.markets) {
  fits(`Markets, ${name}`, trend, data.marketYears);
  check(region.some((group) => group.name === place), `Markets, ${name}: "${place}" is not a region in the wall`);
}
differ('Markets', data.markets.map((market) => market.name));

if (problems.length) {
  for (const problem of problems) console.log(`FAIL  ${problem}`);
  console.error(`\n${problems.length} to look at in content/data.ts.`);
  process.exit(1);
}
console.log(`All ${count} checks pass. The numbers fit together.`);
