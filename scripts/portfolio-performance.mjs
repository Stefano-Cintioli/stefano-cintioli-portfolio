// node scripts/portfolio-performance.mjs [url] [prior-report.json]
// LIGHTHOUSE_BIN overrides the pinned copy under scripts/review-tools.
// Stdout is a reusable JSON baseline. Failed measurements exit nonzero.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const lighthouse = process.env.LIGHTHOUSE_BIN ||
  fileURLToPath(new URL('./review-tools/node_modules/.bin/lighthouse', import.meta.url));

const categories = ['performance', 'accessibility', 'best-practices', 'seo'];
const metrics = {
  lcpMs: 'largest-contentful-paint',
  tbtMs: 'total-blocking-time',
  cls: 'cumulative-layout-shift',
};
const readReport = path => JSON.parse(readFileSync(path, 'utf8'));

function numeric(value, name) {
  if (!Number.isFinite(value)) throw new Error(`Missing or invalid ${name} in Lighthouse report`);
  return value;
}

function measure(url, path) {
  execFileSync(lighthouse, [
    url, '--quiet', '--output=json', `--output-path=${path}`,
    `--only-categories=${categories.join(',')}`,
    '--chrome-flags=--headless=new --disable-gpu --no-first-run',
  ], { timeout: 120_000, stdio: ['ignore', 'ignore', 'inherit'] });
  const report = readReport(path);
  if (report.runtimeError || report.audits['http-status-code']?.score !== 1 ||
      report.finalDisplayedUrl !== url || report.configSettings.formFactor !== 'mobile') {
    throw new Error('Mobile audit failed, returned an HTTP error, or landed on a different page');
  }
  const scores = {};
  for (const name of categories) {
    scores[name] = Math.round(100 * numeric(report.categories[name]?.score, name));
  }
  const { fetchTime, lighthouseVersion } = report;
  const run = { url, fetchTime, lighthouseVersion, scores };
  for (const [name, audit] of Object.entries(metrics)) {
    run[name] = numeric(report.audits[audit]?.numericValue, name);
  }
  return run;
}

function summarize(runs, reduce) {
  const summary = { scores: {} };
  for (const name of categories) {
    summary.scores[name] = reduce(runs.map(run => numeric(run.scores?.[name], name)));
  }
  for (const name of Object.keys(metrics)) {
    summary[name] = reduce(runs.map(run => numeric(run[name], name)));
  }
  return summary;
}

function main() {
  const [, , target = 'https://stefanocintioli.vercel.app/', baselinePath] = process.argv;
  const url = new URL(target);
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error('Use a plain HTTP(S) page URL without credentials, query or fragment');
  }
  const previous = baselinePath && readReport(baselinePath);
  if (previous) {
    const priorUrl = previous.mobileRuns?.[0]?.url ?? previous.afterLocal?.runs?.[0]?.url;
    if (priorUrl !== url.href) throw new Error('The previous report must cover the same page');
  }
  const directory = mkdtempSync(join(tmpdir(), 'portfolio-lighthouse-'));
  try {
    const mobileRuns = [];
    for (let i = 0; i < 3; i++) {
      mobileRuns.push(measure(url.href, join(directory, `run-${i}.json`)));
    }
    const mobileMedians = summarize(mobileRuns, values => values.sort((a, b) => a - b)[1]);
    const { scores, lcpMs, tbtMs, cls } = mobileMedians;
    const checks = {
      performance: scores.performance >= 90,
      accessibility: scores.accessibility === 100,
      'best-practices': scores['best-practices'] === 100,
      seo: scores.seo === 100,
      lcp: lcpMs < 2500,
      tbt: tbtMs < 200,
      cls: cls <= 0.1,
    };
    // Positive deltas mean a higher measured value, in the original units.
    const delta = previous && summarize(
      [mobileMedians, previous.mobileMedians ?? previous.afterLocal.medians],
      ([current, prior]) => Number((current - prior).toFixed(5)),
    );
    const status = Object.values(checks).every(Boolean) ? 'pass' : 'attention';
    console.log(JSON.stringify({ status, checks, mobileMedians, delta, mobileRuns }, null, 2));
    if (status === 'attention') process.exitCode = 2;
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

try {
  main();
} catch (error) {
  console.error(error.code === 'ENOENT' && error.syscall?.startsWith('spawn')
    ? 'Lighthouse missing. Install the pinned review tools or set LIGHTHOUSE_BIN.'
    : error.message);
  process.exitCode = 1;
}
