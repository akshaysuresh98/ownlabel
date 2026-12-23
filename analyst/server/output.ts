/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * This file has been changed from its original version.
 */

import { randomUUID } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { deserialize, serialize } from 'node:v8';
import type { RequestHandler } from 'express';

/** What an analysis leaves on this server, for a day: the pictures of its report and the files behind it. */

const ROOT = path.resolve('output');
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const FOLDER = /^gen-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const SAVED = /^(gen-[0-9a-f-]{36}|workspace-[0-9a-f-]{36}\.bin)$/i;
const PICTURE = /^[A-Za-z0-9_.-]+\.(png|jpe?g)$/i;
const DAY = 24 * 60 * 60 * 1000;

/** Saves the pictures of one report and returns the address of each. The folder name cannot be guessed. */
export function saveCharts(pictures: Map<string, Buffer>): Map<string, string> {
  const addresses = new Map<string, string>();
  if (!pictures.size) return addresses;
  const folder = `gen-${randomUUID()}`;
  mkdirSync(path.join(ROOT, folder, 'charts'), { recursive: true });
  for (const [name, picture] of pictures) {
    const safeName = PICTURE.test(name) ? name : `chart-${addresses.size + 1}${path.extname(name) || '.png'}`;
    writeFileSync(path.join(ROOT, folder, 'charts', safeName), picture);
    addresses.set(name, `/output/${folder}/charts/${safeName}`);
  }
  return addresses;
}

/** Serves /output/:folder/charts/:file. */
export const serveChart: RequestHandler<{ folder: string; file: string }> = (req, res) => {
  const { folder, file } = req.params;
  const target = path.join(ROOT, folder, 'charts', file);
  const isAllowed = FOLDER.test(folder) && PICTURE.test(file) && !file.includes('..');
  if (!isAllowed || !existsSync(target) || !lstatSync(target).isFile()) {
    res.status(404).end();
    return;
  }
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'private, no-store',
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'Content-Type': file.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg',
  });
  res.send(readFileSync(target));
};

const workspaceFile = (id: string) => path.join(ROOT, `workspace-${id}.bin`);

/** Keeps the files of an analysis for a follow-up question. They stay in one file, so their names cannot point anywhere. */
export function saveWorkspace(id: string, files: Map<string, Buffer>): void {
  mkdirSync(ROOT, { recursive: true });
  writeFileSync(workspaceFile(id), serialize(files));
}

export function loadWorkspace(id: string): Map<string, Buffer> | null {
  return UUID.test(id) && existsSync(workspaceFile(id)) ? deserialize(readFileSync(workspaceFile(id))) : null;
}

/** Everything is kept for a day. Reports that are still open after that draw their charts from the data. */
export function removeOldOutput(now = Date.now()): void {
  if (!existsSync(ROOT)) return;
  for (const name of readdirSync(ROOT)) {
    const target = path.join(ROOT, name);
    try {
      if (SAVED.test(name) && now - statSync(target).mtimeMs > DAY) rmSync(target, { recursive: true });
    } catch (error) {
      console.warn(`[analyst] Could not remove ${target}:`, error);
    }
  }
}
