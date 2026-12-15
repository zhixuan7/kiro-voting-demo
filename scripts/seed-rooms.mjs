#!/usr/bin/env node
// Usage: npm run seed:rooms -- [--table <name>] [--region <r>]
//        npm run seed:rooms -- --local-fixtures --table-prefix local- [--endpoint http://localhost:8000]
// Writes the six rooms with PutItem and deterministic ids, so repeated runs change nothing.
// Never writes votes to a real deployment: fixtures require a "local-" or "test-" table prefix.
import { pathToFileURL } from 'node:url';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { CloudFormationClient } from '@aws-sdk/client-cloudformation';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';
import { CREDENTIAL_HELP, EXIT, isCredentialError, parseArgs, regionOf } from './lib/cli.mjs';
import { readAmplifyOutputs, resolveTable } from './lib/discover.mjs';
import { seedRooms } from './lib/rooms.mjs';
const FIXTURE_PREFIX = /^(local|test)-/;
export async function run(argv, env = process.env, deps = {}) {
  const out = deps.out ?? ((o) => console.log(JSON.stringify(o, null, 2)));
  const err = deps.err ?? ((m) => console.error(m));
  const args = parseArgs(argv);
  const region = args.region || regionOf(env);
  const fixtures = Boolean(args['local-fixtures']);
  const prefix = typeof args['table-prefix'] === 'string' ? args['table-prefix'] : '';
  if (fixtures && !FIXTURE_PREFIX.test(prefix)) {
    err('Test voting fixtures are only allowed with --table-prefix starting with "local-" or "test-". Nothing was written.');
    return EXIT.USAGE;
  }
  try {
    const doc =
      deps.doc ??
      DynamoDBDocumentClient.from(new DynamoDBClient({ region, ...(typeof args.endpoint === 'string' ? { endpoint: args.endpoint } : {}) }));
    let table = prefix ? `${prefix}Room` : args.table || env.ROOM_TABLE;
    if (!table) {
      ({ name: table } = await resolveTable({
        outputsKey: 'room',
        cfnKey: 'RoomTableName',
        outputs: deps.outputs ?? (await readAmplifyOutputs()),
        cfn: deps.cfn ?? new CloudFormationClient({ region }),
      }));
    }
    if (!table) {
      err('Room table not found. Pass --table, set ROOM_TABLE, or run: npm run discover-config');
      return EXIT.USAGE;
    }
    const count = await seedRooms((Item) => doc.send(new PutCommand({ TableName: table, Item })));
    const summary = { table, rooms: count };
    if (fixtures) {
      const now = '2025-01-01T00:00:00.000Z';
      await doc.send(
        new PutCommand({
          TableName: `${prefix}VotingSession`,
          Item: { sessionId: 'local-fixture', sessionName: 'Local fixture', status: 'CLOSED', startTime: now, endTime: now, durationMinutes: 0, totalVotes: 3, favouriteVotes: 2, darkModeVotes: 1, shareVotes: 0, entity: 'SESSION', createdAt: now, updatedAt: now, version: 1 },
        }),
      );
      summary.fixtureSession = 'local-fixture';
    }
    out(summary);
    return EXIT.OK;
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
