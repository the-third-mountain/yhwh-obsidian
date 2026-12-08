import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { main as plugin } from './cli.mjs';

const [action, destination] = process.argv.slice(2);
const target = resolve(destination);
const marker = '.yhwh-obsidian-install';

async function inventory(root, path = '', checksums = {}) {
  const entries = await readdir(join(root, path), { withFileTypes: true });
  entries.sort((left, right) => left.name.localeCompare(right.name));
  for (const entry of entries) {
    const name = join(path, entry.name);
    if (name === marker) continue;
    if (entry.isDirectory()) await inventory(root, name, checksums);
    else if (entry.isFile()) {
      checksums[name] = createHash('sha256').update(await readFile(join(root, name))).digest('hex');
    } else {
      throw new Error(`Preserved the modified plugin at ${root}.`);
    }
  }
  return checksums;
}

async function existingInstall() {
  let current;
  try {
    current = await inventory(target);
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
  const saved = await readFile(join(target, marker), 'utf8').catch(() => null);
  if (!saved || JSON.stringify(current) !== saved)
    throw new Error(`Preserved the modified or unknown plugin at ${target}.`);
  return true;
}

const existing = await existingInstall();
if (action === 'uninstall') {
  if (existing) await rm(target, { recursive: true });
} else {
  await mkdir(dirname(target), { recursive: true });
  const work = await mkdtemp(join(dirname(target), '.yhwh-obsidian-'));
  const source = join(work, 'plugin'), backup = join(work, 'previous');
  try {
    await plugin(['export', source]);
    await writeFile(join(source, marker), JSON.stringify(await inventory(source)));
    if (existing) await rename(target, backup);
    try {
      await rename(source, target);
    } catch (error) {
      if (existing) await rename(backup, target);
      throw error;
    }
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}
