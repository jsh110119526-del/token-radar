// A working token-radar-01 entry (Node 22, standard library only).
//
// The program reads the sealed snapshot from /input/snapshot.json (or --input <file|dir>), scores every
// pre-token protocol with the model in lib/model.ts, writes the ranked board to /output/board.json, and
// copies this repository's dashboard/ and screenshots/ to /output. Last, it writes /output/dossier.json,
// the summary the judge reads, with the vendored make.fun library.
//
// The static dashboard reads the same board from /output/data.js. Its HTML also includes a compact
// snapshot preview for readers who cannot run JavaScript.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   MAKEFUN_OUTPUT_DIR=out node main.ts --input input/snapshot.json

import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const here = fileURLToPath(new URL('.', import.meta.url));

/** The scorer's own caps (reference/gate.json): the text cap shapes the bytes, the rest refuse. */
const TEXT_MAX_BYTES = 65_536;
const SHOT_NAMES = ['1-board.png', '2-detail.png', '3-filtered.png'];
const SCREENSHOT_CAPS = { max: SHOT_NAMES.length, max_bytes: 524_288 };
const DASHBOARD_NAMES = ['app.css', 'app.js', 'index.html'];

/** --name <value> out of the arguments, or the fallback. */
function arg(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < process.argv.length) return process.argv[at + 1]!;
  const withEquals = process.argv.find((a) => a.startsWith(`--${name}=`));
  return withEquals === undefined ? fallback : withEquals.slice(name.length + 3);
}

const inputArg = arg('input', process.env.MAKEFUN_INPUT_DIR ?? '/input');
const inputFile = inputArg.endsWith('.json') ? inputArg : join(inputArg, 'snapshot.json');
if (!existsSync(inputFile)) {
  process.stderr.write(`token radar: no snapshot at ${inputFile}: pass --input <snapshot.json|directory> or mount the sealed /input\n`);
  process.exit(2);
}
const out = arg('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const snapshot = parseSnapshot(readFileSync(inputFile, 'utf8'));
const { board, radar } = buildRadar(snapshot);
const issue = boardIssue(board, snapshot);
if (issue !== null) {
  process.stderr.write(`token radar: the model wrote a board the gate refuses: ${issue}\n`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'board.json'), `${JSON.stringify({ rows: board })}\n`);
writeFileSync(join(out, 'data.js'), dataScript(radar));

function copyFiles(directory: string, expected: string[]) {
  const source = join(here, directory);
  const dest = join(out, directory);
  const names = readdirSync(source).filter((name) => !name.startsWith('.')).sort();
  if (names.join('/') !== expected.join('/') || names.some((name) => !statSync(join(source, name)).isFile())) {
    throw new Error(`${directory}/ must contain exactly ${expected.join(', ')}`);
  }
  mkdirSync(dest, { recursive: true });
  chmodSync(dest, 0o755);
  for (const name of names) {
    copyFileSync(join(source, name), join(dest, name));
    chmodSync(join(dest, name), 0o644);
  }
}

copyFiles('dashboard', DASHBOARD_NAMES);
copyFiles('screenshots', SHOT_NAMES);

const escapeHtml = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const usd = (value: number) => `$${String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
const rowsPreview = board.slice(0, 5).map((row) =>
  `        <tr><th scope="row">${row.rank}. ${escapeHtml(row.name)}</th><td>${usd(row.implied_value_usd)}</td><td>${row.confidence_score}/100</td><td>${usd(row.implied_airdrop_pool_usd)}</td></tr>`,
).join('\n');
const bestFarm = board.reduce((best, row) => row.farm_score > best.farm_score ? row : best);
const sampleSteps = bestFarm.farm_plan.steps.map((step) => `          <li>${escapeHtml(step.text)} ${escapeHtml(step.cost)} · ${step.minutes} min${step.title === 'Review weekly' ? '/week' : ''}.</li>`).join('\n');
const preview = [
  `      <p>${escapeHtml(snapshot.as_of)} snapshot · ${radar.protocols_scanned} protocols scanned · ${radar.watchlist_coverage}/${radar.watchlist_size} watchlist entries · ${radar.board_size} ranked.</p>`,
  '      <div class="table-scroll"><table><thead><tr><th scope="col">Rank and protocol</th><th scope="col">Implied FDV</th><th scope="col">Confidence</th><th scope="col">Airdrop pool</th></tr></thead><tbody>',
  rowsPreview,
  '      </tbody></table></div>',
  `      <details><summary>${escapeHtml(bestFarm.name)} · highest farm score (${bestFarm.farm_score}/100)</summary><ol>`,
  sampleSteps,
  `      </ol><p>${escapeHtml(bestFarm.farm_plan.risks.join(' '))}</p></details>`,
  `      <p>Excluded records: ${radar.exclusions.token_recorded} token recorded, ${radar.exclusions.product_or_exchange} product or exchange, ${radar.exclusions.version_suffix} version suffix, ${radar.exclusions.outside_official_watchlist} above floor outside the official watchlist.</p>`,
].join('\n');
const categoryTable = radar.category_models.map((profile) =>
  `              <tr><th scope="row">${escapeHtml(profile.label)}</th><td>${profile.multiple}×</td><td>${Math.round(profile.allocation * 100)}%</td><td>${escapeHtml(profile.reason)}</td></tr>`,
).join('\n');
const index = join(out, 'dashboard', 'index.html');
const html = readFileSync(index, 'utf8')
  .replace('<!-- SNAPSHOT_PREVIEW -->', () => preview)
  .replace('<!-- CATEGORY_ASSUMPTIONS -->', () => categoryTable);
writeFileSync(index, html);

// The dossier is written last: the scorer rebuilds it from this /output and compares bytes.
writeFileSync(join(out, 'dossier.json'), buildDossier(out, { text_max_bytes: TEXT_MAX_BYTES, screenshots: SCREENSHOT_CAPS, dashboard: { max_files: DASHBOARD_NAMES.length, max_bytes: 55_000 } }));

process.stdout.write(
  `token radar: ${radar.protocols_scanned} protocols, ${radar.watchlist_coverage}/${radar.watchlist_size} watchlist coverage, ${board.length} rows (${radar.early_size} below floor)\n` +
    `token radar: wrote ${join(out, 'board.json')}, ${join(out, 'data.js')}, ${join(out, 'dashboard')} (3 files), ${join(out, 'screenshots')} (${SHOT_NAMES.length} PNGs) and ${join(out, 'dossier.json')}\n`,
);
