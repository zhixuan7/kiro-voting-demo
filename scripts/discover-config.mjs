#!/usr/bin/env node
// Usage: npm run discover-config -- [--app-id <id>] [--branch <name>] [--region <r>]
// Prints the app URL and the physical table names. Reads CloudFormation and Amplify; hardcodes no generated IDs.
import { pathToFileURL } from 'node:url';
import { AmplifyClient } from '@aws-sdk/client-amplify';
import { CloudFormationClient } from '@aws-sdk/client-cloudformation';
import { CREDENTIAL_HELP, EXIT, isCredentialError, parseArgs, regionOf } from './lib/cli.mjs';
import { readAmplifyOutputs, resolveAppUrl, resolveTable } from './lib/discover.mjs';
export async function run(argv, env = process.env, deps = {}) {
  const out = deps.out ?? ((o) => console.log(JSON.stringify(o, null, 2)));
  const err = deps.err ?? ((m) => console.error(m));
  const args = parseArgs(argv);
  const region = args.region || regionOf(env);
  const appId = args['app-id'] || env.AMPLIFY_APP_ID;
  const branch = args.branch || env.AMPLIFY_BRANCH || 'main';
  try {
    const cfn = deps.cfn ?? new CloudFormationClient({ region });
    const amplify = deps.amplify ?? new AmplifyClient({ region });
    const outputs = deps.outputs ?? (await readAmplifyOutputs());
    const find = (outputsKey, cfnKey) => resolveTable({ outputs, cfn, outputsKey, cfnKey, stackFilter: appId });
    const [results, rooms] = await Promise.all([find('finalizedVotingResult', 'FinalizedVotingResultTableName'), find('room', 'RoomTableName')]);
    const appUrl = appId || args['app-name'] ? await resolveAppUrl(amplify, { appId, branch, appName: args['app-name'] }) : (env.PUBLIC_APP_URL ?? undefined);
    const result = {
      region,
      appUrl: appUrl ?? null,
      finalizedResultsTable: results.name ?? null,
      roomTable: rooms.name ?? null,
      sources: { finalizedResultsTable: results.source ?? null, roomTable: rooms.source ?? null },
    };
    out(result);
    if (!appUrl) err('App URL not resolved. Pass --app-id (or --app-name), or set PUBLIC_APP_URL.');
    return results.name ? EXIT.OK : EXIT.FAILED;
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
