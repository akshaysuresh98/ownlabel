/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** Sets a report as a PDF. This file and its libraries only load when somebody asks for one. */

import boldFont from '@expo-google-fonts/atkinson-hyperlegible-next/700Bold/AtkinsonHyperlegibleNext_700Bold.ttf?url';
import regularFont from '@expo-google-fonts/atkinson-hyperlegible-next/400Regular/AtkinsonHyperlegibleNext_400Regular.ttf?url';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { brand } from '../../brand.config';
import { dotMatrix } from '../../lib/dots';
import type { AnalysisReport, Cell, ReportChart } from '../../lib/report';
import { themeColors } from '../../lib/theme';
import { formatCell, formatColumn, formatDate, isNumeric } from './format';
import { fitTable, leftOut, longestWord } from './paper';
import { pieces, plainText } from './plain-text';
import { headlineOf, isLongHeadline } from './session';

// Millimetres on an A4 page.
const PAGE = { width: 210, height: 297 };
const MARGIN = 17;
const WIDTH = PAGE.width - 2 * MARGIN;
const BOTTOM = PAGE.height - 20;
const POINT = 0.3528;
const MAX_ROWS = 40;
const FONT = 'Report';
const { ink, paper, muted, band, line } = themeColors(brand);

interface Style {
  size?: number;
  bold?: boolean;
  color?: string;
  x?: number;
  width?: number;
  /** Space after the text. */
  gap?: number;
}

export async function makePdf(report: AnalysisReport, question: string): Promise<Blob> {
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  // A PDF page is white by itself, and the text is only readable on the brand's own paper.
  const colorPage = () => pdf.setFillColor(paper).rect(0, 0, PAGE.width, PAGE.height, 'F');
  colorPage();
  pdf.internal.events.subscribe('addPage', colorPage);
  for (const [style, url] of [['normal', regularFont], ['bold', boldFont]]) {
    pdf.addFileToVFS(`${style}.ttf`, await readBase64(url));
    pdf.addFont(`${style}.ttf`, FONT, style);
  }
  pdf.setFont(FONT, 'normal');
  const { codeMap } = (pdf.getFont() as unknown as { metadata: { cmap: { unicode: { codeMap: Record<number, number> } } } }).metadata.cmap.unicode;
  const plain = (text: string) => plainText(text, (character) => Boolean(codeMap[character.codePointAt(0)!]));

  let y = MARGIN;
  const needs = (height: number) => {
    if (y + height <= BOTTOM) return;
    pdf.addPage();
    y = MARGIN;
  };
  const measure = (text: string, { size = 10.5, bold = false, width = WIDTH }: Style): string[] => {
    pdf.setFont(FONT, bold ? 'bold' : 'normal').setFontSize(size);
    return pdf.splitTextToSize(plain(text), width);
  };
  const write = (text: string, style: Style) => {
    const { size = 10.5, color = ink, x = MARGIN, gap = 0 } = style;
    const step = size * POINT * (size > 16 ? 1.15 : 1.45);
    for (const words of measure(text, style)) {
      needs(step);
      pdf.setTextColor(color).text(words, x, y, { baseline: 'top' });
      y += step;
    }
    y += gap;
  };
  const heading = (text: string, following = 30) => {
    y += 5;
    needs(following);
    write(text, { size: 13, bold: true, gap: 2 });
  };
  const table = (columns: string[], rows: Cell[][]) => {
    const head = columns.map((name) => plain(formatColumn(name)));
    const body = rows.slice(0, MAX_ROWS).map((row) => columns.map((name, i) => plain(formatCell(row[i] ?? null, name))));
    const { widths, isSmall } = fitTable(head, body);
    const isNumber = widths.map((_, i) => isNumeric(rows, i));
    autoTable(pdf, {
      startY: y,
      margin: { left: MARGIN, right: MARGIN, bottom: PAGE.height - BOTTOM },
      head: [head.slice(0, widths.length)],
      body: body.map((row) => row.slice(0, widths.length)),
      theme: 'plain',
      rowPageBreak: 'avoid',
      styles: { font: FONT, fontSize: isSmall ? 7 : 9, textColor: ink, cellPadding: { vertical: 1.7, horizontal: isSmall ? 1 : 1.7 }, overflow: 'linebreak' },
      columnStyles: Object.fromEntries(widths.map((width, i) => [i, { cellWidth: width * WIDTH }])),
      headStyles: { fontStyle: 'bold', lineColor: ink, lineWidth: { bottom: 0.4 } },
      // The library numbers its rows from 0, and the first one gets a bar.
      didParseCell: ({ cell, column, row, section }) => {
        if (isNumber[column.index]) cell.styles.halign = 'right';
        if (section === 'body' && row.index % 2 === 0) cell.styles.fillColor = band;
      },
    });
    y = (pdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 2;
    const note = leftOut([body.length, rows.length], [widths.length, columns.length]);
    if (note) write(note, { size: 9, color: muted });
  };
  const writeMarkdown = (text: string, style: Style) => {
    for (const piece of pieces(text)) {
      if (typeof piece === 'string') write(piece, { ...style, gap: 2 });
      else table(piece.columns, piece.rows);
    }
  };

  // The name, and what this is about.
  drawName(pdf, plain);
  pdf.setFont(FONT, 'normal').setFontSize(9).setTextColor(muted);
  const about = measure(`${report.dataset_name}, ${formatDate(report.generated_at)}`, { size: 9, width: WIDTH / 2 - 6 });
  pdf.text(about, PAGE.width - MARGIN, y, { align: 'right', baseline: 'top' });
  y += Math.max(16, about.length * 4 + 8);
  const headline = headlineOf(report, question);
  if (headline !== question) write(question, { color: muted, gap: 1.5 });
  write(headline, { size: isLongHeadline(headline) ? 14 : 25, bold: true, gap: 3 });
  writeMarkdown(report.executive_summary, { size: 12 });
  y += 3;

  report.insights.forEach(({ title, detail, metric = '', value = '' }, i) => {
    const [left, right] = [52, WIDTH - 60];
    // An amount stays in one piece: a long one gets smaller, like on the page.
    const size = Math.max(10.5, Math.min(17, (left - 4) / (0.6 * POINT * longestWord(value))));
    const heights = [
      (value ? measure(value, { size, bold: true, width: left - 4 }).length * 7.4 : 0) + measure(metric, { size: 9, width: left - 4 }).length * 4.6,
      measure(title, { bold: true, width: right }).length * 5.4 + measure(detail, { width: right }).length * 5.4,
    ];
    const height = Math.max(...heights) + 6;
    needs(height);
    const top = y;
    if (i % 2 === 0) pdf.setFillColor(band).rect(MARGIN, top, WIDTH, height, 'F');
    y = top + 3;
    if (value) write(value, { size, bold: true, x: MARGIN + 3, width: left - 4 });
    write(metric, { size: 9, color: muted, x: MARGIN + 3, width: left - 4 });
    y = top + 3;
    write(title, { bold: true, x: MARGIN + left + 3, width: right });
    write(detail, { x: MARGIN + left + 3, width: right });
    y = top + height;
  });

  for (const chart of report.charts) {
    const picture = await readPicture(chart);
    if (picture) {
      const { width, height } = pdf.getImageProperties(picture);
      const size = Math.min(WIDTH / width, 105 / height);
      heading(chart.title, height * size + 12);
      pdf.addImage(picture, MARGIN, y, width * size, height * size, undefined, 'FAST');
      y += height * size + 2;
    } else {
      heading(chart.title);
      if (chart.data) table(chart.data.columns, chart.data.rows);
      else write('The picture of this chart is no longer on the server.', { size: 9, color: muted });
    }
    if (chart.caption) write(chart.caption, { size: 9, color: muted });
  }

  for (const { title, columns, rows, caption } of report.tables) {
    heading(title);
    table(columns, rows);
    if (caption) write(caption, { size: 9, color: muted });
  }

  if (report.recommendations.length) {
    heading('What to do next');
    for (const item of report.recommendations) {
      needs(8);
      pdf.setFillColor(ink).rect(MARGIN, y + 1.4, 1.7, 1.7, 'F');
      write(item, { x: MARGIN + 5, width: WIDTH - 5, gap: 1.5 });
    }
  }
  if (report.methodology) {
    heading('How this was worked out');
    writeMarkdown(report.methodology, {});
  }

  const pages = pdf.getNumberOfPages();
  const [footer, ...rest] = measure(headline, { size: 9, width: WIDTH - 40 });
  for (let page = 1; page <= pages; page++) {
    pdf.setPage(page);
    pdf.setDrawColor(line).setLineWidth(0.2).line(MARGIN, PAGE.height - 14, PAGE.width - MARGIN, PAGE.height - 14);
    pdf.setFont(FONT, 'normal').setFontSize(9).setTextColor(muted);
    pdf.text(rest.length ? `${footer}...` : footer, MARGIN, PAGE.height - 9);
    pdf.text(`Page ${page} of ${pages}`, PAGE.width - MARGIN, PAGE.height - 9, { align: 'right' });
  }
  pdf.setProperties({ title: headline, subject: question, creator: brand.name });
  return pdf.output('blob');
}

function drawName(pdf: jsPDF, plain: (text: string) => string): void {
  const matrix = dotMatrix(brand.name);
  if (!matrix) {
    pdf.setFont(FONT, 'bold').setFontSize(16).setTextColor(ink).text(plain(brand.name), MARGIN, MARGIN, { baseline: 'top' });
    return;
  }
  const step = Math.min(1, (WIDTH * 0.5) / matrix.width);
  pdf.setFillColor(ink);
  for (const [x, y] of matrix.dots) pdf.circle(MARGIN + (x + 0.5) * step, MARGIN + (y + 0.5) * step, step * 0.45, 'F');
}

/** The picture that the analysis drew, if the server still has it. */
async function readPicture({ image }: ReportChart): Promise<Uint8Array | null> {
  if (!image) return null;
  try {
    const response = await fetch(image);
    return response.ok ? new Uint8Array(await response.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

async function readBase64(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}
