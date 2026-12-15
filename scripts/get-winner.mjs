#!/usr/bin/env node
// Usage: npm run get-winner -- <sessionId> | --latest   [--table <name>] [--region <r>]
// Reads the Finalized_Result with the default AWS credential chain. Read-only: GetItem and Query only.
import { pathToFileURL } from 'node:url';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { CloudFormationClient } from '@aws-sdk/client-cloudformation';
import { CREDENTIAL_HELP, EXIT, isCredentialError, parseArgs, regionOf } from './lib/cli.mjs';
import { readAmplifyOutputs, resolveTable } from './lib/discover.mjs';
import { fetchLatestResult, fetchResult, validateResult } from './lib/winner.mjs';
const SESSION_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
const USAGE = 'Usage: npm run get-winner -- <sessionId> | --latest [--table <name>] [--region <region>]';
export async function run(argv, env = process.env, deps = {}) {
  const out = deps.out ?? ((o) => console.log(JSON.stringify(o, null, 2)));
  const err = deps.err ?? ((m) => console.error(m));
  const args = parseArgs(argv);
  const sessionId = args._[0];
  if (!args.latest && !sessionId) {
    err(USAGE);
    out({ implementationReady: false, reason: 'A session ID or --latest is required.' });
    return EXIT.USAGE;
  }
  if (sessionId && !SESSION_ID.test(sessionId)) {
    err('The session ID may contain only letters, digits, hyphens and underscores (up to 64 characters).');
    out({ implementationReady: false, reason: 'Invalid session ID.' });
    return EXIT.USAGE;
  }
  const region = args.region || regionOf(env);
  try {
    const doc = deps.doc ?? DynamoDBDocumentClient.from(new DynamoDBClient({ region }));
    const { name: table } = await resolveTable({
      explicit: args.table || env.FINALIZED_RESULTS_TABLE,
      outputsKey: 'finalizedVotingResult',
      cfnKey: 'FinalizedVotingResultTableName',
      outputs: deps.outputs ?? (await readAmplifyOutputs()),
      cfn: deps.cfn ?? new CloudFormationClient({ region }),
    });
    if (!table) {
      err('Results table not found. Set FINALIZED_RESULTS_TABLE, pass --table, or run: npm run discover-config');
      out({ implementationReady: false, reason: 'Results table is not configured.' });
      return EXIT.USAGE;
    }
    const record = args.latest ? await fetchLatestResult(doc, table) : await fetchResult(doc, table, sessionId);
    const result = validateResult(record);
    out(result);
    return result.implementationReady ? EXIT.OK : EXIT.FAILED;
  } catch (error) {
    if (isCredentialError(error)) {
      err(CREDENTIAL_HELP);
      out({ implementationReady: false, reason: 'AWS credentials are missing or invalid.' });
      return EXIT.CREDENTIALS;
    }
    err(`AWS request failed: ${error?.name ?? 'Error'}: ${error?.message ?? error}`);
    out({ implementationReady: false, reason: 'The AWS request failed.' });
    return EXIT.AWS;
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await run(process.argv.slice(2));
}
