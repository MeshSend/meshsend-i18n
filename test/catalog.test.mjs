import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadCatalog, validateCatalog } from '../scripts/lib.mjs';

test('missing named arguments are reported with locale and message ID', () => {
  const catalog = loadCatalog();
  catalog.messages['android.common_item_count'].en = 'Items';
  const { errors } = validateCatalog(catalog);
  assert.ok(errors.includes('android.common_item_count: missing placeholder {count} in en'));
});

test('relay generation is independent of the working directory and checks are read-only', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'meshsend-i18n-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const generate = fileURLToPath(new URL('../scripts/generate.mjs', import.meta.url));
  const check = fileURLToPath(new URL('../scripts/check.mjs', import.meta.url));
  const args = ['--root', root, '--target', 'go,web'];
  const options = { cwd: root, encoding: 'utf8' };
  execFileSync(process.execPath, [generate, ...args], options);
  execFileSync(process.execPath, [check, ...args], options);
  assert.deepEqual(fs.readdirSync(root).sort(), ['apps', 'server']);
  const file = path.join(root, 'server/relay-go/internal/i18n/catalog.json');
  const original = fs.readFileSync(file, 'utf8');
  assert.ok(Object.keys(JSON.parse(original).en).length > 0);
  fs.writeFileSync(file, '{}');
  const result = spawnSync(process.execPath, [check, ...args], options);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /catalog\.json/);
  assert.equal(fs.readFileSync(file, 'utf8'), '{}');
  execFileSync(process.execPath, [generate, ...args], options);
  assert.equal(fs.readFileSync(file, 'utf8'), original);
});
