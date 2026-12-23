/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { mountAdoption } from './charts/adoption.ts';
import { mountCosts } from './charts/costs.ts';
import { mountSpending } from './charts/spending.ts';
import {
  mountBudgets,
  mountHabits,
  mountMarkets,
  mountOpinions,
  mountPriorities,
  mountTrust,
} from './charts/switches.ts';
import { mountWall } from './charts/wall.ts';
import { setUpColours } from './colours.ts';
import { setUpMarks } from './marks.ts';
import { setUpNavigation } from './navigation.ts';
import { setUpTables } from './tables.ts';

/** By an element that each of them needs. A section that was left out has none, so its chart isn't started. */
const charts: Record<string, () => void> = {
  wall: mountWall,
  priorities: mountPriorities,
  budgets: mountBudgets,
  adoption: mountAdoption,
  spending: mountSpending,
  habits: mountHabits,
  trust: mountTrust,
  opinions: mountOpinions,
  costs: mountCosts,
  'market-search': mountMarkets,
};
const chartsInPage = Object.keys(charts).filter((id) => document.getElementById(id));

for (const start of [setUpColours, ...chartsInPage.map((id) => charts[id]), setUpTables, setUpMarks, setUpNavigation]) {
  try {
    start();
  } catch (error) {
    // The rest of the report, and the tables, still work.
    console.error(error);
  }
}
