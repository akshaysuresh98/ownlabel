/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

const BLOCK = 512;
const REGULAR_FILE = new Set([0, '0'.charCodeAt(0)]);

/** Reads the files in a tar archive. Folders, links and empty files are left out. */
export function readTar(archive: Buffer): Map<string, Buffer> {
  const files = new Map<string, Buffer>();
  const field = (start: number, length: number) =>
    archive.toString('utf8', start, start + length).split('\0', 1)[0].trim();

  for (let at = 0; at + BLOCK <= archive.length; ) {
    const header = archive.subarray(at, at + BLOCK);
    if (header.every((byte) => byte === 0)) break;

    const size = Number.parseInt(field(at + 124, 12), 8);
    if (Number.isNaN(size)) break;
    // Long paths are split in two: the folder is in the "prefix" field of the ustar format.
    const folder = field(at + 257, 5) === 'ustar' ? field(at + 345, 155) : '';
    const name = field(at, 100);

    at += BLOCK;
    if (name && size > 0 && REGULAR_FILE.has(header[156]) && at + size <= archive.length) {
      files.set(folder ? `${folder}/${name}` : name, archive.subarray(at, at + size));
    }
    at += Math.ceil(size / BLOCK) * BLOCK;
  }
  return files;
}
