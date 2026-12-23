/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { brand } from '../brand.config';

const money = new Intl.NumberFormat(brand.locale, {
  style: 'currency',
  currency: brand.currency,
  // $429 for whole amounts, $429.50 when there are cents.
  trailingZeroDisplay: 'stripIfInteger',
} as Intl.NumberFormatOptions);

export const formatMoney = (amount: number) => money.format(amount);

const day = new Intl.DateTimeFormat(brand.locale, { dateStyle: 'long', timeZone: 'UTC' });

export const formatDate = (isoDate: string) => day.format(new Date(`${isoDate}T00:00:00Z`));
