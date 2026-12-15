#!/usr/bin/env node
// Usage: npm run verify-production -- [--url <https://app>] [--feature FAVOURITE|DARK_MODE|SHARE]
// Read-only: only issues GET requests. Never creates bookings or votes.
import { pathToFileURL } from 'node:url';
import { isFeatureId } from './lib/catalog.mjs';
import { EXIT, parseArgs } from './lib/cli.mjs';
import { ROOMS } from './lib/rooms.mjs';
/** Text that must appear in the shipped JavaScript once the feature exists. */
const FEATURE_MARKERS = {
  FAVOURITE: ['Favourites only'],
  DARK_MODE: ['Switch to dark mode'],
  SHARE: ['Share'],
};
async function get(fetchFn, url) {
  const res = await fetchFn(url, { method: 'GET', redirect: 'follow' });
  return { ok: res.ok, status: res.status, text: await res.text() };
}
export async function runChecks(baseUrl, fetchFn, feature) {
  const base = baseUrl.replace(/\/+$/, '');
  const checks = [];
  const add = (name, ok, detail) => checks.push({ name, ok, ...(detail ? { detail } : {}) });
  const bundles = [];
  const page = async (name, path) => {
    try {
      const r = await get(fetchFn, `${base}${path}`);
      add(name, r.ok && /<div id="root">/.test(r.text), `HTTP ${r.status}`);
      return r;
    } catch (e) {
      add(name, false, String(e?.message ?? e));
      return undefined;
    }
  };
  const home = await page('home page', '/');
  await page('voting dashboard route /voting', '/voting');
  await page('direct vote route /vote', '/vote?session=verify');
  if (home?.ok) {
    for (const m of home.text.matchAll(/<script[^>]+src="([^"]+\.js)"/g)) {
      try {
        const r = await get(fetchFn, new URL(m[1], `${base}/`).toString());
        if (r.ok) bundles.push(r.text);
      } catch {
        // Reported below as a missing bundle.
      }
    }
  }
  const code = bundles.join('\n');
  add('application bundle loads', bundles.length > 0);
  add('room data (six rooms)', ROOMS.every((r) => code.includes(r.name)));
  if (feature) {
    const markers = FEATURE_MARKERS[feature];
    add(`feature ${feature}`, markers.every((t) => code.includes(t)), `expects: ${markers.join(', ')}`);
  }
  return { ok: checks.every((c) => c.ok), url: base, checks };
}
export async function run(argv, env = process.env, deps = {}) {
  const out = deps.out ?? ((o) => console.log(JSON.stringify(o, null, 2)));
  const err = deps.err ?? ((m) => console.error(m));
  const args = parseArgs(argv);
  const url = args.url || env.PUBLIC_APP_URL;
  if (!url || typeof url !== 'string' || !/^https?:\/\//.test(url)) {
    err('App URL missing. Set PUBLIC_APP_URL or pass --url https://<branch>.<app-id>.amplifyapp.com');
    return EXIT.USAGE;
  }
  const feature = args.feature;
  if (feature !== undefined && !isFeatureId(feature)) {
    err('--feature must be one of FAVOURITE, DARK_MODE, SHARE.');
    return EXIT.USAGE;
  }
  const result = await runChecks(url, deps.fetch ?? fetch, feature);
  out(result);
  return result.ok ? EXIT.OK : EXIT.FAILED;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await run(process.argv.slice(2));
}
