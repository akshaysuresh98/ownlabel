/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** The data that somebody adds. It stays in the browser until an analysis starts. */

import { type Table, decodeText, parseCsv } from '../../lib/csv';
import { MAX_FILES, MAX_FILE_BYTES } from '../../lib/limits';
import { formatSize } from './format';

export interface DataFile {
  name: string;
  size?: number;
  content?: string;
  table?: Table;
  /** For a file that the analysis reads from Google Cloud Storage. */
  gsUri?: string;
}

const isSpreadsheet = /\.(xlsx?|xlsm|xlsb|ods|numbers)$/i;

/** Reads the files that can be used, and says what is wrong with the others. */
export async function readFiles(picked: File[], existing: DataFile[]): Promise<{ files: DataFile[]; problems: string[] }> {
  const problems: string[] = [];
  let files = existing;
  for (const file of picked) {
    const result = await readFile(file);
    if (typeof result === 'string') problems.push(result);
    else files = addFile(files, result);
  }
  if (files.length > MAX_FILES) problems.push(`You can add up to ${MAX_FILES} files. The last ${files.length - MAX_FILES} were left out.`);
  return { files: files.slice(0, MAX_FILES), problems };
}

async function readFile(file: File): Promise<DataFile | string> {
  if (isSpreadsheet.test(file.name)) return `${file.name} is a spreadsheet file. Open it, save the sheet as CSV, and add that.`;
  if (!/\.(csv|tsv|txt)$/i.test(file.name) && !/csv|tab-separated/.test(file.type)) return `${file.name} is not a CSV file.`;
  if (file.size > MAX_FILE_BYTES) {
    return `${file.name} is ${formatSize(file.size)}. Files over ${formatSize(MAX_FILE_BYTES)} have to come from Google Cloud Storage.`;
  }
  let content: string;
  try {
    content = decodeText(await file.arrayBuffer());
  } catch {
    return `${file.name} could not be read. If it is open in another program, close it and try again.`;
  }
  const table = parseCsv(content);
  if (!table.rows.length) return `${file.name} has no rows.`;
  return { name: file.name.replace(/\.(tsv|txt)$/i, '.csv'), size: file.size, content, table };
}

/** A file with the same name takes the place of the old one. */
export function addFile(files: DataFile[], file: DataFile): DataFile[] {
  return files.some(({ name }) => name === file.name) ? files.map((old) => (old.name === file.name ? file : old)) : [...files, file];
}

/** Reads an address like gs://my-bucket/folder/sales.csv. */
export function readCloudAddress(address: string): DataFile | string {
  const uri = address.trim();
  if (!/^gs:\/\/[^/\s]+\/\S.*[^/]$/.test(uri)) return 'Write the address like this: gs://my-bucket/folder/sales.csv';
  const name = uri.split('/').at(-1)!;
  return { name: /\.csv$/i.test(name) ? name : `${name}.csv`, gsUri: uri };
}

export function nameOfData(files: DataFile[]): string {
  return files.length === 1 ? files[0].name.replace(/\.csv$/i, '') : files.length ? `${files.length} files` : 'Dataset';
}
