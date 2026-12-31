import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { buildAllOutputs, loadCatalog, normalizeTargets, validateCatalog } from './lib.mjs';

function readResource(file) {
  if (!fs.existsSync(file)) return null;
  return fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
}

export function run({ check }) {
  const { values } = parseArgs({
    options: {
      root: { type: 'string' },
      target: { type: 'string', short: 't', multiple: true },
      quiet: { type: 'boolean', short: 'q' },
      check: { type: 'boolean' },
    },
  });
  const catalog = loadCatalog();
  const { errors, messageCount, targetCount } = validateCatalog(catalog);
  if (errors.length) {
    for (const error of errors) console.error('ERROR', error);
    process.exitCode = 1;
    return;
  }
  if (!values.root && !values.target && check) {
    if (!values.quiet) console.log(`OK: ${messageCount} messages, ${targetCount} target mappings.`);
    return;
  }
  if (!values.root?.trim() || !values.target?.length ||
      values.target.some(group => group.split(',').some(t => !t.trim()))) {
    throw Error('Specify the consumer project and targets, e.g. --root . --target go,web');
  }
  const root = fs.realpathSync(values.root);
  if (!fs.statSync(root).isDirectory()) throw Error('Expected a project directory');
  const targets = normalizeTargets(values.target);
  const outputs = buildAllOutputs(catalog, targets, root);
  const stale = [];
  for (const [file, content] of outputs) {
    if (readResource(file) === content.replaceAll('\r\n', '\n')) continue;
    stale.push(path.relative(root, file));
    if (!check && !values.check) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, content, 'utf8');
    }
  }
  if ((check || values.check) && stale.length) {
    console.error('Outdated resources:');
    for (const file of stale) console.error(' -', file);
    process.exitCode = 1;
    return;
  }
  if (!values.quiet) {
    console.log(`OK [${targets.join(', ')}]: ${outputs.size} files, ${stale.length} updated, ${messageCount} messages.`);
  }
}
