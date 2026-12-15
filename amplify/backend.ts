import { defineBackend } from '@aws-amplify/backend';
import { Effect, Policy, PolicyStatement } from 'aws-cdk-lib/aws-iam';
import { auth } from './auth/resource';
import { data } from './data/resource';
import { booking } from './functions/booking/resource';
import { finalizer } from './functions/finalizer/resource';
import { voting } from './functions/voting/resource';
import { createBookSpaceTables } from './tables';

/** Default region for every BookSpace resource. Set AWS_REGION/AWS_DEFAULT_REGION to this value when deploying. */
export const BOOKSPACE_REGION = 'ap-southeast-1';

const backend = defineBackend({ auth, data, booking, voting, finalizer });

// Cognito issues a separate role for Admin members. Give that role the same
// public voting operations as guests. Admin mutations still require user-pool auth.
const api = backend.data.resources.graphqlApi;
const votingFields = [
  'Query/fields/getActiveVotingSession',
  'Query/fields/getVotingResults',
  'Query/fields/getFinalizedVotingResult',
  'Mutation/fields/submitVote',
  'Subscription/fields/onVotingResultsChanged',
];
new Policy(api, 'AdminPublicVoting', {
  roles: [backend.auth.resources.groups['Admin'].role],
  statements: [new PolicyStatement({
    actions: ['appsync:GraphQL'],
    resources: votingFields.map((field) => `${api.arn}/types/${field}`),
  })],
});

// Public self-service sign-up is disabled: only administrators create users.
backend.auth.resources.cfnResources.cfnUserPool.adminCreateUserConfig = {
  allowAdminCreateUserOnly: true,
};

// Business tables are owned by CDK in their own stack. Sandbox and branch deployments each get isolated copies.
const isProduction = process.env.AWS_BRANCH === 'main';
const tableStack = backend.createStack('BookSpaceTables');
const tables = createBookSpaceTables(tableStack, isProduction);

// Least privilege: each function receives only the tables and actions its write paths need.
const readWrite = (table: { tableArn: string }) => [table.tableArn, `${table.tableArn}/index/*`];
const allow = (actions: string[], resources: string[]) => new PolicyStatement({ effect: Effect.ALLOW, actions, resources });
const READ = ['dynamodb:GetItem', 'dynamodb:Query', 'dynamodb:BatchGetItem'];
const WRITE = ['dynamodb:PutItem', 'dynamodb:UpdateItem'];

const bookingFn = backend.booking.resources.lambda;
backend.booking.addEnvironment('ROOM_TABLE', tables.room.tableName);
backend.booking.addEnvironment('BOOKING_TABLE', tables.booking.tableName);
backend.booking.addEnvironment('BOOKING_SLOT_TABLE', tables.bookingSlot.tableName);
backend.booking.addEnvironment('IDEMPOTENCY_TABLE', tables.idempotency.tableName);
bookingFn.addToRolePolicy(allow(READ, readWrite(tables.room)));
bookingFn.addToRolePolicy(allow([...READ, ...WRITE], readWrite(tables.booking)));
bookingFn.addToRolePolicy(allow([...READ, ...WRITE], readWrite(tables.bookingSlot)));
bookingFn.addToRolePolicy(allow([...READ, ...WRITE], readWrite(tables.idempotency)));

const votingFn = backend.voting.resources.lambda;
backend.voting.addEnvironment('VOTING_SESSION_TABLE', tables.votingSession.tableName);
backend.voting.addEnvironment('VOTE_TABLE', tables.vote.tableName);
backend.voting.addEnvironment('FINALIZED_RESULT_TABLE', tables.finalizedResult.tableName);
backend.voting.addEnvironment('VOTER_SECRET_ARN', tables.voterSecret.secretArn);
votingFn.addToRolePolicy(allow([...READ, ...WRITE], readWrite(tables.votingSession)));
votingFn.addToRolePolicy(allow([...READ, ...WRITE], readWrite(tables.vote)));
votingFn.addToRolePolicy(allow(['secretsmanager:GetSecretValue'], [tables.voterSecret.secretArn]));

const finalizerFn = backend.finalizer.resources.lambda;
backend.finalizer.addEnvironment('VOTING_SESSION_TABLE', tables.votingSession.tableName);
backend.finalizer.addEnvironment('FINALIZED_RESULT_TABLE', tables.finalizedResult.tableName);
finalizerFn.addToRolePolicy(allow([...READ, ...WRITE], readWrite(tables.votingSession)));
finalizerFn.addToRolePolicy(allow([...READ, ...WRITE], readWrite(tables.finalizedResult)));

// Physical table names for scripts (seed-rooms, get-winner) via amplify_outputs.json custom outputs.
backend.addOutput({
  custom: {
    region: BOOKSPACE_REGION,
    tables: {
      room: tables.room.tableName,
      booking: tables.booking.tableName,
      bookingSlot: tables.bookingSlot.tableName,
      votingSession: tables.votingSession.tableName,
      vote: tables.vote.tableName,
      finalizedVotingResult: tables.finalizedResult.tableName,
      idempotency: tables.idempotency.tableName,
    },
  },
});
