// Called both by the checker and by the terminal while update waits for an answer.
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync, readlinkSync } from 'node:fs';
import path from 'node:path';
import { assertFolder } from '../fleet/guard.mjs';

export const hash = bytes => createHash('sha256').update(bytes).digest('hex');
export const digest = files => hash(JSON.stringify(files));

export function snapshot(root, folder) {
  const files = {};
  function visit(file) {
    const key = path.relative(folder, file);
    const info = lstatSync(file);
    const mode = (info.mode & 0o7777).toString(8);
    if (info.isDirectory()) {
      files[key] = 'dir:' + mode;
      for (const name of readdirSync(file).sort()) visit(path.join(file, name));
    } else if (info.isSymbolicLink()) files[key] = 'link:' + mode + ':' + readlinkSync(file);
    else if (info.isFile()) files[key] = mode + ':' + hash(readFileSync(file));
    else throw new Error('Unexpected file type: ' + key);
  }
  visit(assertFolder(root, folder));
  return files;
}

if (process.argv[1] === import.meta.filename) {
  const [, , root, folder, marker] = process.argv;
  const before = digest(snapshot(root, folder));
  if (marker && lstatSync(marker, { throwIfNoEntry: false })) throw new Error('Installed copy started before Yes');
  console.log(before);
}
