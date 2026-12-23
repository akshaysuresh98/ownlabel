/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * The words of the report. The numbers are in data.ts.
 *
 * Each headline says what its chart shows, so change the two together.
 */

export const report = {
  title: 'Over half of organisations now automate',
  intro:
    'We asked 412 organisations in 64 markets how they work. In 2021, 23% had automated part of it. Today it is 55%, and what they automate is changing.',
  /** Shown below the introduction. Set it to null once the numbers are real. */
  notice: 'Sample data: every number in this report is invented.' as string | null,
  /** Under every chart. */
  source: 'Sample data, 412 organisations',

  /** Below the wall of squares. */
  facts: [
    { value: '412', text: 'organisations answered, one square each in the wall above' },
    { value: '64', text: 'markets in four regions' },
    { value: '$1.84tn', text: 'expected spending on automation in 2026' },
    { value: '14.1%', text: 'of all work is now automated, up from 9.6% a year ago' },
  ],
};

export type SectionName = 'answered' | 'priority' | 'budget' | 'adopting' | 'spend' | 'habit' | 'trusting' | 'costing' | 'looking';

/**
 * The sections after the overview, by the names of their texts below. To leave
 * one out, take it from this list. To move it, change its place. The numbers, the
 * bar at the top and the directory follow.
 */
export const order: SectionName[] = ['answered', 'priority', 'budget', 'adopting', 'spend', 'habit', 'trusting', 'costing', 'looking'];

/** The names are used in the bar at the top and in the directory. Keep them short. */
export const overview = {
  name: 'Overview',
  figure: {
    title: 'Who automates part of their work',
    unit: 'One square is one organisation.',
    filled: 'Automates',
    open: 'Does not',
    views: { all: 'All', region: 'By region', size: 'By revenue', type: 'By type' },
    describe: (yes: string, count: string) => `${yes} of ${count} automate`,
    columns: ['Group', 'Organisations', 'Automate', 'Share'],
  },
};

export const answered = {
  name: 'Who answered',
  title: 'One in three answers came from leadership',
  text: [
    'Leaders gave 34% of the answers and operations teams 27%. The people closest to the numbers, in analytics, make up 12%.',
    'Europe is the largest group, with 148 of the 412 organisations. It also saves the most time: 42 hours in a typical week, against 12.9 in the Middle East and Africa.',
  ],
  roles: { title: 'Role of the person who answered', unit: 'Share of all answers', columns: ['Role', 'Share'] },
  regions: {
    title: 'Answers by region',
    unit: 'Choose a region to find it in the wall of squares',
    columns: ['Region', 'Answers', 'Share', 'Hours saved a week (median)'],
    total: 'Total',
  },
};

export const priority = {
  name: 'Priorities',
  title: 'Workflow automation doubled and now comes first',
  text: [
    'In 2024 the most common priority was exporting reports from older systems. It is now sixth of eight, and the only one that fell.',
    'Vendor risk rose the most, by 32 points. Forecasting tripled from a low start.',
  ],
  figure: {
    title: 'What organisations put first',
    unit: 'Share that names it as a priority. Each arrow runs from 2024 to 2026.',
    sort: { to: '2026', change: 'Change', from: '2024' },
    columns: ['Priority', '2024', '2026', 'Change in points'],
    points: (change: string) => `${change} points`,
  },
};

export const budget = {
  name: 'Budgets',
  title: 'Most budgets hold steady, but Europe is cutting',
  text: [
    'Across all regions, 58% leave their automation budget as it is this quarter. 18% spend more and 24% spend less.',
    'In Europe 39% are cutting, more than twice the share in any other region.',
  ],
  figure: {
    title: 'Automation budgets this quarter',
    unit: 'Share of organisations that spend more, the same or less',
    groups: 'Region',
    columns: ['Region', 'More', 'The same', 'Less'],
    /** Compares the chosen region with the first one. */
    difference: (points: string) => `${points} points against all regions`,
    noDifference: 'as in all regions',
  },
};

export const adopting = {
  name: 'Adoption',
  title: 'Adoption more than doubled in five years',
  text: [
    'Growth was fastest from 2022 to 2023, when the first audit rules arrived. It has slowed each year since.',
  ],
  milestones: 'Milestones',
  figure: {
    title: 'Organisations that automate part of their work',
    unit: 'Share of all organisations, by year. The stops on the line are the milestones.',
    columns: ['Year', 'Share'],
  },
};

export const spend = {
  name: 'Spending',
  title: 'Spending passed a trillion dollars in 2024',
  text: ['All spending on automation in the 64 markets, by type. The figures for 2026 are estimates.'],
  /** One view of the chart each. `series` lists what stands out: 0 is the first series. */
  steps: [
    {
      period: '2019 to 2021',
      title: 'Core platforms led',
      text: 'Over half of all money went into core platforms, which grew from $112bn to $241bn.',
      series: [0],
    },
    {
      period: '2022 to 2024',
      title: 'Analytics tools doubled',
      text: 'Spending on them went from $141bn to $296bn as teams connected the systems they had bought.',
      series: [2],
    },
    {
      period: 'From 2023',
      title: 'AI workflows arrived',
      text: 'They started at $36bn and are expected to reach $299bn in 2026. By then the four types together come to $1,840bn.',
      series: [0, 1, 2, 3],
    },
  ],
  figure: {
    title: 'Spending on automation',
    unit: { amount: 'Billion US dollars', share: 'Share of the total' },
    views: { amount: 'Amount', share: 'Share' },
    amount: (value: string) => `$${value}bn`,
    estimate: 'estimate',
    change: (percent: string) => `${percent} on the year before`,
    columns: ['Year', 'Total'],
  },
};

export const habit = {
  name: 'Old ways',
  title: 'Europe holds on to old ways the longest',
  text: [
    'We asked who still relies on ten older ways of working. Europe has the highest share for all ten, and 88% there still run legacy infrastructure.',
    'Sort by a region to see its order, or fade the lower values to see where the old ways concentrate.',
  ],
  figure: {
    title: 'Older ways of working that are still in use',
    unit: 'Share of organisations, in percent',
    column: 'Way of working',
    fade: (value: string) => `Fade values below ${value}`,
    count: (shown: string, all: string) => `${shown} of ${all} values stand out`,
    difference: (points: string) => `${points} points against all regions`,
    average: 'Average of all regions',
  },
};

export const trusting = {
  name: 'Trust',
  title: 'Only 23 in 100 data sets are verified',
  text: [
    'Another 41 rest on estimates, and 36 have not been checked at all.',
    'Size makes the difference: large companies verify 52 in 100, small ones 8.',
  ],
  figure: {
    title: 'How data sets are checked',
    unit: 'One square is one data set in 100',
    groups: 'Company size',
    outOf: 'in 100 are verified',
    columns: ['Company size', 'Verified', 'Estimated', 'Not checked'],
  },
  opinions: {
    heading: 'Seven in ten want a table with every chart',
    text: 'Just as many say that charts make data easier to understand. Only 19% think that spreadsheets alone are enough.',
    title: 'What people think',
    unit: 'Share of answers. The bars are lined up at the middle of neutral.',
    sort: { original: 'As asked', agree: 'Most agreement' },
    column: 'Statement',
    disagree: (value: string) => `${value} disagree`,
    agree: (value: string) => `${value} agree`,
  },
};

export const costing = {
  name: 'Costs',
  title: 'The better prepared, the lower the cost',
  text: [
    'Each mark is one organisation. The line shows the trend for the marks that are switched on, and both numbers below follow it.',
    'Switch types on and off, or set a lowest score, to see whether the trend holds.',
  ],
  slope: 'cost points for each point of readiness',
  fit: 'fit of the line, where 1 is perfect',
  none: 'Too few marks for a line',
  figure: {
    title: 'Readiness and cost',
    unit: 'Cost index (100 is the market average) by readiness score',
    x: 'Readiness score',
    y: 'Cost index',
    types: 'Types',
    lowest: (value: string) => `Lowest score ${value}`,
    trend: 'Show the trend',
    columns: ['Type', 'Readiness score', 'Cost index'],
    describe: (score: string, cost: string) => `Readiness ${score}, cost ${cost}`,
  },
};

export const looking = {
  name: 'Outlook',
  title: 'Four in ten plan to do more next year',
  text: ['41% want to automate more in the next 12 months and 47% will keep things as they are. Only 12% plan to cut back.'],
  figure: { title: 'Plans for the next 12 months', unit: 'Share of organisations', columns: ['Plan', 'Share'] },
  markets: {
    heading: 'Sixteen markets in detail',
    text: 'The Netherlands leads, with 24.9% of work automated. Singapore gained the most in a year.',
    search: 'Find a market',
    regions: 'Region',
    all: 'All',
    count: (shown: string, all: string) => `${shown} of ${all} markets`,
    none: 'No market matches.',
    clear: 'Show all markets',
    download: 'Download as CSV',
    table: 'Markets',
    columns: {
      name: 'Market',
      region: 'Region',
      count: 'Answers',
      policy: 'With a policy (%)',
      share: 'Work automated (%)',
      gain: 'Efficiency gain (bps)',
      change: 'Change in a year (points)',
      trend: (from: string, to: string) => `${from} to ${to}`,
    },
  },
};

export const labels = {
  skip: 'Skip to the report',
  sections: 'Sections',
  directory: 'All sections',
  position: (section: string, all: string) => `${section} of ${all}`,
  previous: 'Previous section',
  next: 'Next section',
  sort: 'Sort by',
  view: 'View',
  series: 'Series',
  table: 'Show as table',
  download: 'Download as CSV',
  keyFigures: 'Key figures',
  toStart: 'Back to the start',

  colours: 'Colours',
  coloursHint: 'Changes the signs, the charts and the pages.',
  reset: 'Back to the default',
  saved: 'Your choice is kept on this device.',
  notSaved: 'Your browser does not allow this page to keep your choice.',
  chosen: (name: string) => `Colours: ${name}`,
  shortcuts: 'Single-key shortcuts',

  keyboard: 'Keyboard',
  keys: [
    { keys: ['J', 'K'], text: 'next and previous section' },
    { keys: 'numbers', text: 'section with that number' },
    { keys: ['G'], text: 'layout grid' },
    { keys: ['←', '→', '↑', '↓'], text: 'move inside a chart' },
  ] as { keys: string[] | 'numbers'; text: string }[],
};
