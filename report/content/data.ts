/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * The numbers of the report. All of them are invented.
 *
 * After changing them, run `npm run check:data`. It finds shares that don't add
 * up to 100, groups that don't add up to the total, and other slips.
 * Shares, totals and yearly changes that can be worked out aren't stored here.
 *
 * A section that isn't in the report doesn't need numbers, so its lists can be empty.
 */

export interface Group {
  name: string;
  count: number;
  /** How many of them are filled in the wall of squares. */
  yes: number;
}

/** A name and its share in percent. */
export interface Share {
  name: string;
  share: number;
}

/** Groups that are divided into the same parts. The values are shares in percent. */
export interface Divided {
  parts: string[];
  groups: { name: string; values: number[] }[];
}

export interface Milestone {
  /** Where it is on the time line: 2023.5 is the middle of 2023. */
  at: number;
  date: string;
  title: string;
  text: string;
}

/** Each year has one value for each series. */
export interface Spending {
  series: string[];
  years: { year: string; values: number[]; estimate?: boolean }[];
}

export interface Market {
  name: string;
  region: string;
  /** Organisations that answered. */
  count: number;
  /** Share with a policy, in percent. */
  policy: number;
  /** Efficiency gain, in basis points. */
  gain: number;
  /** Share of work that is automated, in percent, one value for each year in marketYears. */
  trend: number[];
}

export type Shape = 'circle' | 'square' | 'triangle' | 'diamond' | 'ring';

/** 1 Overview. One square stands for `perSquare` organisations. Keep it under about 1,500 squares. */
export const wall: { perSquare: number; region: Group[]; size: Group[]; type: Group[] } = {
  perSquare: 1,
  region: [
    { name: 'Europe', count: 148, yes: 94 },
    { name: 'Asia-Pacific', count: 121, yes: 67 },
    { name: 'Americas', count: 87, yes: 45 },
    { name: 'Middle East & Africa', count: 56, yes: 21 },
  ],
  size: [
    { name: 'Over $500m', count: 62, yes: 48 },
    { name: '$100m to $500m', count: 139, yes: 86 },
    { name: '$20m to $100m', count: 128, yes: 63 },
    { name: 'Under $20m', count: 83, yes: 30 },
  ],
  type: [
    { name: 'Global platform', count: 74, yes: 52 },
    { name: 'Regional provider', count: 196, yes: 94 },
    { name: 'Public sector', count: 41, yes: 14 },
    { name: 'Digital only', count: 101, yes: 67 },
  ],
};

/** 2 Who answered. Shares in percent. */
export const roles: Share[] = [
  { name: 'Leadership', share: 34 },
  { name: 'Operations', share: 27 },
  { name: 'Strategy', share: 21 },
  { name: 'Analytics', share: 12 },
  { name: 'Other', share: 6 },
];

/** Hours saved each week, for the regions in the wall above and in the same order. */
export const hoursSaved: number[] = [42, 37.5, 28.4, 12.9];

/** 3 Priorities. Shares in percent. */
export const priorities: { from: string; to: string; items: { name: string; from: number; to: number }[] } = {
  from: '2024',
  to: '2026',
  items: [
    { name: 'Workflow automation', from: 31, to: 62 },
    { name: 'Real-time data', from: 44, to: 57 },
    { name: 'Vendor risk', from: 22, to: 54 },
    { name: 'Supply chain tracing', from: 18, to: 41 },
    { name: 'Automated audits', from: 29, to: 38 },
    { name: 'Exports from older systems', from: 47, to: 36 },
    { name: 'Scenario tests', from: 26, to: 33 },
    { name: 'Forecasting', from: 6, to: 19 },
  ],
};

/** 4 Budgets. Shares in percent. The first group is compared with the others. */
export const budgets: Divided = {
  parts: ['More', 'The same', 'Less'],
  groups: [
    { name: 'All regions', values: [18, 58, 24] },
    { name: 'Europe', values: [12, 49, 39] },
    { name: 'Asia-Pacific', values: [21, 63, 16] },
    { name: 'Americas', values: [24, 60, 16] },
    { name: 'Middle East & Africa', values: [19, 66, 15] },
  ],
};

/**
 * 5 Adoption. Shares in percent. The wall of squares also shows the first and the
 * last year, and plays them all when the page opens. Leave the list empty if your
 * survey was held only once.
 */
export const adoption: { year: number; value: number }[] = [
  { year: 2021, value: 23 },
  { year: 2022, value: 29 },
  { year: 2023, value: 38 },
  { year: 2024, value: 46 },
  { year: 2025, value: 51 },
  { year: 2026, value: 55 },
];

export const milestones: Milestone[] = [
  {
    at: 2021 + 10 / 12,
    date: 'Nov 2021',
    title: 'Open reporting format published',
    text: 'For the first time, organisations could describe their processes in the same way and compare them.',
  },
  {
    at: 2023,
    date: 'Jan 2023',
    title: 'First audit rules arrive',
    text: 'Large organisations had to show how decisions are made. Many replaced spreadsheets to do it.',
  },
  {
    at: 2023 + 5 / 12,
    date: 'Jun 2023',
    title: 'Shared data schema released',
    text: 'Suppliers and buyers began to exchange the same fields, which removed much of the retyping.',
  },
  {
    at: 2023 + 5 / 12,
    date: 'Jun 2023',
    title: 'Proof of origin required',
    text: 'Goods needed a record of where they came from. Tracing moved from paper to software.',
  },
  {
    at: 2024 + 2 / 12,
    date: 'Mar 2024',
    title: 'Governance rules updated',
    text: 'Regional teams adopted one standard for who may change an automated process.',
  },
  {
    at: 2024 + 6 / 12,
    date: 'Jul 2024',
    title: 'Supplier checks extended',
    text: 'The checks now cover the suppliers of suppliers, which few could do by hand.',
  },
  {
    at: 2025 + 2 / 12,
    date: 'Early 2025',
    title: 'First yearly data sets published',
    text: 'Results could be compared across markets, and the pace of new adopters began to level off.',
  },
];

/** 6 Spending. In billion US dollars, one value for each series. */
export const spending: Spending = {
  series: ['Core platforms', 'Cloud infrastructure', 'Analytics tools', 'AI workflows'],
  years: [
    { year: '2019', values: [112, 64, 38, 0] },
    { year: '2020', values: [138, 71, 52, 0] },
    { year: '2021', values: [241, 96, 88, 0] },
    { year: '2022', values: [318, 122, 141, 0] },
    { year: '2023', values: [402, 158, 214, 36] },
    { year: '2024', values: [488, 197, 296, 92] },
    { year: '2025', values: [571, 236, 372, 168] },
    { year: '2026', values: [702, 298, 541, 299], estimate: true },
  ],
};

/** 7 Old ways. Shares in percent. The last column is the average that the others are compared with. */
export const habits: { columns: string[]; rows: { name: string; values: number[] }[] } = {
  columns: ['Europe', 'Asia-Pacific', 'Americas', 'Middle East & Africa', 'All regions'],
  rows: [
    { name: 'Legacy infrastructure', values: [88, 61, 72, 44, 71] },
    { name: 'Audits by hand', values: [58, 39, 41, 27, 45] },
    { name: 'Unchecked vendor feeds', values: [71, 46, 38, 22, 50] },
    { name: 'Data kept on site', values: [54, 28, 31, 12, 36] },
    { name: 'Nightly CSV files', values: [49, 21, 33, 14, 33] },
    { name: 'Paper reports', values: [37, 24, 19, 11, 26] },
    { name: 'Devices no one monitors', values: [31, 18, 15, 9, 21] },
    { name: 'Reports sent as PDF', values: [23, 9, 14, 6, 15] },
    { name: 'One-off spreadsheets', values: [19, 7, 11, 5, 12] },
    { name: 'Home-made scripts', values: [14, 6, 9, 4, 9] },
  ],
};

/** 8 Trust. Of every 100 data sets. */
export const trust: Divided = {
  parts: ['Verified', 'Estimated', 'Not checked'],
  groups: [
    { name: 'All sizes', values: [23, 41, 36] },
    { name: 'Small', values: [8, 38, 54] },
    { name: 'Medium', values: [21, 45, 34] },
    { name: 'Large', values: [52, 37, 11] },
  ],
};

/** Shares in percent, from strongly disagree to strongly agree. */
export const opinions: { scale: string[]; items: { text: string; values: number[] }[] } = {
  scale: ['Strongly disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly agree'],
  items: [
    { text: 'Charts make complex data easier to understand', values: [4, 9, 17, 41, 29] },
    { text: 'Spreadsheets alone are enough for leadership reports', values: [21, 38, 22, 15, 4] },
    { text: 'Teams agree on shared data formats fast enough', values: [9, 27, 31, 26, 7] },
    { text: 'Unchecked data holds up automated decisions', values: [6, 14, 25, 36, 19] },
    { text: 'Every public chart should come with a table', values: [3, 8, 19, 38, 32] },
  ],
};

/** 9 Costs. One pair for each organisation: readiness score, cost index. */
export const costs: { name: string; shape: Shape; points: [number, number][] }[] = [
  { name: 'Retail', shape: 'circle', points: [[22, 188], [35, 171], [48, 160], [61, 141], [74, 128], [83, 116]] },
  { name: 'Logistics', shape: 'square', points: [[18, 205], [29, 192], [44, 167], [57, 158], [66, 139], [79, 131]] },
  { name: 'Energy', shape: 'triangle', points: [[12, 214], [25, 199], [39, 181], [52, 170], [68, 149], [88, 122]] },
  { name: 'Software', shape: 'diamond', points: [[31, 176], [42, 158], [55, 146], [63, 137], [77, 119], [91, 104]] },
  { name: 'Media', shape: 'ring', points: [[27, 169], [38, 162], [50, 151], [64, 133], [72, 121], [86, 109]] },
];

/** 10 Outlook. Shares in percent. */
export const outlook: Share[] = [
  { name: 'Do more', share: 41 },
  { name: 'Keep as it is', share: 47 },
  { name: 'Cut back', share: 12 },
];

export const marketYears: string[] = ['2021', '2022', '2023', '2024', '2025', '2026'];

export const markets: Market[] = [
  { name: 'United Kingdom', region: 'Europe', count: 31, policy: 84, gain: 14, trend: [6.2, 8.9, 11.8, 14.6, 16.3, 21.4] },
  { name: 'Germany', region: 'Europe', count: 27, policy: 81, gain: 12, trend: [5.1, 7.4, 10.2, 12.9, 15.2, 19.8] },
  { name: 'France', region: 'Europe', count: 22, policy: 86, gain: 16, trend: [6.8, 9.6, 12.7, 15.5, 17.8, 22.7] },
  { name: 'Netherlands', region: 'Europe', count: 14, policy: 89, gain: 18, trend: [7.9, 10.8, 14.1, 17.2, 19.6, 24.9] },
  { name: 'Switzerland', region: 'Europe', count: 11, policy: 77, gain: 11, trend: [4.4, 6.3, 8.8, 11.5, 13.3, 17.1] },
  { name: 'Singapore', region: 'Asia-Pacific', count: 19, policy: 79, gain: 13, trend: [3.9, 6.1, 8.7, 10.4, 12.9, 18.6] },
  { name: 'Hong Kong SAR', region: 'Asia-Pacific', count: 17, policy: 64, gain: 9, trend: [2.8, 4.2, 6.0, 8.1, 9.8, 13.2] },
  { name: 'Japan', region: 'Asia-Pacific', count: 21, policy: 71, gain: 8, trend: [3.0, 4.4, 6.2, 7.9, 9.4, 12.5] },
  { name: 'Mainland China', region: 'Asia-Pacific', count: 24, policy: 58, gain: 7, trend: [1.9, 3.1, 4.8, 6.0, 7.7, 11.9] },
  { name: 'India', region: 'Asia-Pacific', count: 16, policy: 46, gain: 5, trend: [1.1, 1.9, 3.0, 4.1, 5.2, 7.8] },
  { name: 'United States', region: 'Americas', count: 34, policy: 62, gain: 6, trend: [3.4, 4.9, 6.6, 7.8, 8.5, 10.4] },
  { name: 'Canada', region: 'Americas', count: 12, policy: 74, gain: 9, trend: [3.7, 5.2, 7.1, 8.9, 10.5, 13.7] },
  { name: 'Brazil', region: 'Americas', count: 15, policy: 53, gain: 7, trend: [2.0, 3.2, 4.6, 5.5, 6.6, 9.6] },
  { name: 'United Arab Emirates', region: 'Middle East & Africa', count: 13, policy: 57, gain: 6, trend: [1.2, 2.0, 3.1, 4.2, 5.6, 8.9] },
  { name: 'Saudi Arabia', region: 'Middle East & Africa', count: 10, policy: 41, gain: 4, trend: [0.6, 1.1, 1.9, 2.6, 3.4, 5.2] },
  { name: 'South Africa', region: 'Middle East & Africa', count: 9, policy: 66, gain: 8, trend: [3.1, 4.4, 5.9, 7.2, 8.4, 11.3] },
];
