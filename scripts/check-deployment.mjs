#!/usr/bin/env node
// Usage: npm run check-deployment -- [--commit <sha>] [--app-id <id>] [--branch <name>] [--wait] [--timeout <seconds>] [--interval <seconds>]
import { pathToFileURL } from 'node:url';
import { AmplifyClient, GetAppCommand, ListJobsCommand } from '@aws-sdk/client-amplify';
import { CREDENTIAL_HELP, EXIT, isCredentialError, parseArgs, regionOf } from './lib/cli.mjs';
import { waitForDeployment, evaluateJobs } from './lib/deployment.mjs';
export async function run(argv, env = process.env, deps = {}) {
  const out = deps.out ?? ((o) => console.log(JSON.stringify(o, null, 2)));
  const err = deps.err ?? ((m) => console.error(m));
  const args = parseArgs(argv);
  const appId = args['app-id'] || env.AMPLIFY_APP_ID;
  const branchName = args.branch || env.AMPLIFY_BRANCH || 'main';
  const commitId = typeof args.commit === 'string' ? args.commit : undefined;
  if (!appId) {
    err('Amplify app ID missing. Set AMPLIFY_APP_ID or pass --app-id. Run npm run discover-config for help.');
    return EXIT.USAGE;
  }
  const timeoutMs = Number(args.timeout ?? env.DEPLOY_TIMEOUT_SECONDS ?? 900) * 1000;
  const intervalMs = Number(args.interval ?? 15) * 1000;
  if (!Number.isFinite(timeoutMs) || !Number.isFinite(intervalMs) || intervalMs <= 0) {
    err('--timeout and --interval must be positive numbers of seconds.');
    return EXIT.USAGE;
  }
  try {
    const client = deps.amplify ?? new AmplifyClient({ region: args.region || regionOf(env) });
    const list = async () => (await client.send(new ListJobsCommand({ appId, branchName, maxResults: 50 }))).jobSummaries ?? [];
    const result = args.wait
      ? await waitForDeployment({ list, commitId, timeoutMs, intervalMs, sleep: deps.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms))), now: deps.now ?? Date.now })
      : evaluateJobs(await list(), commitId);
    let url;
    try {
      const { app } = await client.send(new GetAppCommand({ appId }));
      if (app?.defaultDomain) url = `https://${branchName}.${app.defaultDomain}`;
    } catch {
      // The URL is informational only.
    }
    out({
      appId,
      branch: branchName,
      status: result.job?.status ?? 'NOT_FOUND',
      commitId: result.job?.commitId ?? commitId ?? null,
      jobId: result.job?.jobId ?? null,
      url: url ?? null,
      deployed: result.state === 'success',
      ...(result.reason ? { reason: result.reason } : {}),
    });
    return result.state === 'success' ? EXIT.OK : EXIT.FAILED;
  } catch (error) {
    if (isCredentialError(error)) {
      err(CREDENTIAL_HELP);
      return EXIT.CREDENTIALS;
    }
    err(`AWS request failed: ${error?.name ?? 'Error'}: ${error?.message ?? error}`);
    return EXIT.AWS;
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await run(process.argv.slice(2));
}
