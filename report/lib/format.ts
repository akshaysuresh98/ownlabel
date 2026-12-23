/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { brand } from '../brand.config.ts';

const formats = new Map<string, Intl.NumberFormat>();

function format(value: number, digits: number, options: Intl.NumberFormatOptions = {}): string {
  const key = `${digits} ${JSON.stringify(options)}`;
  let numberFormat = formats.get(key);
  if (!numberFormat) {
    numberFormat = new Intl.NumberFormat(brand.locale, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
      ...options,
    });
    formats.set(key, numberFormat);
  }
  // A hyphen is shorter than a plus sign. A real minus is as wide.
  return numberFormat.format(value).replace('-', '−');
}

export const number = (value: number, digits = 0): string => format(value, digits);

export const signed = (value: number, digits = 0): string => format(value, digits, { signDisplay: 'exceptZero' });

/** 58 becomes 58%, or 58 % where that is the custom. */
export const percent = (value: number, digits = 0): string => format(value / 100, digits, { style: 'percent' });

/** The name as part of a file name or a storage key: "Kestrel & Töchter" becomes kestrel-tochter. */
export function slug(name: string): string {
  const plain = name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  return plain.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'report';
}

/** How many letters the longest word has. Titles use it to find a size at which every word fits. */
export const longestWord = (text: string): number =>
  Math.max(...text.split(/[\s\u2010-\u2015-]+/).map((word) => [...word].length));
