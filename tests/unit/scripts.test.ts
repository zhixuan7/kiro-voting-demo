import { mockClient } from 'aws-sdk-client-mock';
import { AmplifyClient, GetAppCommand, ListJobsCommand } from '@aws-sdk/client-amplify';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { run as getWinner } from '../../scripts/get-winner.mjs';
import { run as checkDeployment } from '../../scripts/check-deployment.mjs';
import { run as verifyProduction } from '../../scripts/verify-production.mjs';
import { run as seedRooms } from '../../scripts/seed-rooms.mjs';
import { ROOMS } from '../../scripts/lib/rooms.mjs';
import { waitForDeployment } from '../../scripts/lib/deployment.mjs';
const ddb = mockClient(DynamoDBDocumentClient);
const amplify = mockClient(AmplifyClient);
const doc = DynamoDBDocumentClient.from(new DynamoDBClient({ region: 'ap-southeast-1' }));
const base = { FINALIZED_RESULTS_TABLE: 'results-table', AWS_REGION: 'ap-southeast-1' };
const record = (over: Record<string, unknown> = {}) => ({
  sessionId: 'demo-001', status: 'WINNER', totalVotes: 10, results: { FAVOURITE: 6, DARK_MODE: 3, SHARE: 1 },
  winningFeatureId: 'FAVOURITE', winningFeatureName: 'Add Favourite Button', winningVotes: 6, winningPercentage: 60,
  finalizedAt: '2025-01-01T00:00:00.000Z', entity: 'RESULT', ...over,
});
async function winner(argv: string[], item?: unknown) {
  ddb.on(GetCommand).resolves({ Item: item as never });
  const out: unknown[] = [];
  const err: string[] = [];
  const code = await getWinner(argv, base, { doc, out: (o: unknown) => out.push(o), err: (m: string) => err.push(m), outputs: {}, cfn: undefined });
  return { code, out: out[0] as Record<string, unknown>, err };
}
beforeEach(() => {
  ddb.reset();
  amplify.reset();
});
describe('get-winner', () => {
  it('prints a valid winner with exit 0 and a strongly consistent read', async () => {
    const r = await winner(['demo-001'], record());
    expect(r.code).toBe(0);
    expect(r.out).toMatchObject({ implementationReady: true, winningFeatureId: 'FAVOURITE', totalVotes: 10, winningVotes: 6, winningPercentage: 60 });
    const input = ddb.commandCalls(GetCommand)[0].args[0].input;
    expect(input.ConsistentRead).toBe(true);
    expect(input.TableName).toBe('results-table');
  });
  it('fails for a missing session', async () => {
    const r = await winner(['nope'], undefined);
    expect(r.code).toBe(1);
    expect(r.out.implementationReady).toBe(false);
  });
  it('fails for an open session', async () => {
    expect((await winner(['demo-001'], record({ status: 'OPEN' }))).code).toBe(1);
  });
  it('fails for an unknown feature', async () => {
    const r = await winner(['demo-001'], record({ winningFeatureId: 'DELETE_ALL' }));
    expect(r.code).toBe(1);
    expect(r.out.implementationReady).toBe(false);
  });
  it('fails for a tie', async () => {
    const r = await winner(['demo-001'], record({ status: 'TIE', results: { FAVOURITE: 4, DARK_MODE: 4, SHARE: 2 }, winningFeatureId: undefined }));
    expect(r.code).toBe(1);
    expect(r.out.implementationReady).toBe(false);
  });
  it('fails for inconsistent data', async () => {
    expect((await winner(['demo-001'], record({ totalVotes: 99 }))).code).toBe(1);
  });
  it('prints remediation and exits non-zero when credentials are missing', async () => {
    const error = Object.assign(new Error('Could not load credentials from any providers'), { name: 'CredentialsProviderError' });
    ddb.on(GetCommand).rejects(error);
    const out: unknown[] = [];
    const err: string[] = [];
    const code = await getWinner(['demo-001'], base, { doc, out: (o: unknown) => out.push(o), err: (m: string) => err.push(m), outputs: {} });
    expect(code).toBe(3);
    expect(err.join(' ')).toMatch(/aws sso login/);
    expect(out[0]).toMatchObject({ implementationReady: false });
  });
  it('rejects a missing or malformed session id', async () => {
    expect((await winner([])).code).toBe(2);
    expect((await winner(['bad id; rm -rf /'])).code).toBe(2);
  });
  it('--latest uses the entity-finalizedAt index', async () => {
    ddb.on(QueryCommand).resolves({ Items: [record()] });
    const out: unknown[] = [];
    const code = await getWinner(['--latest'], base, { doc, out: (o: unknown) => out.push(o), err: () => {}, outputs: {} });
    expect(code).toBe(0);
    const input = ddb.commandCalls(QueryCommand)[0].args[0].input;
    expect(input.IndexName).toBe('entity-finalizedAt');
    expect(input.ScanIndexForward).toBe(false);
  });
});
describe('check-deployment', () => {
  const client = () => new AmplifyClient({ region: 'ap-southeast-1' });
  const env = { AMPLIFY_APP_ID: 'app123', AMPLIFY_BRANCH: 'main' };
  it('reports success for the target commit and prints status, commit and url', async () => {
    amplify.on(ListJobsCommand).resolves({ jobSummaries: [{ jobId: '2', commitId: 'abc', status: 'SUCCEED' }, { jobId: '1', commitId: 'old', status: 'SUCCEED' }] as never });
    amplify.on(GetAppCommand).resolves({ app: { defaultDomain: 'abc.amplifyapp.com' } as never });
    const out: Record<string, unknown>[] = [];
    const code = await checkDeployment(['--commit', 'abc'], env, { amplify: client(), out: (o: Record<string, unknown>) => out.push(o), err: () => {} });
    expect(code).toBe(0);
    expect(out[0]).toMatchObject({ status: 'SUCCEED', commitId: 'abc', url: 'https://main.abc.amplifyapp.com' });
  });
  it('does not accept an older successful job for another commit', async () => {
    amplify.on(ListJobsCommand).resolves({ jobSummaries: [{ jobId: '1', commitId: 'old', status: 'SUCCEED' }] as never });
    amplify.on(GetAppCommand).resolves({});
    expect(await checkDeployment(['--commit', 'abc'], env, { amplify: client(), out: () => {}, err: () => {} })).toBe(1);
  });
  it('exits non-zero when the job failed', async () => {
    amplify.on(ListJobsCommand).resolves({ jobSummaries: [{ jobId: '2', commitId: 'abc', status: 'FAILED' }] as never });
    amplify.on(GetAppCommand).resolves({});
    expect(await checkDeployment(['--commit', 'abc'], env, { amplify: client(), out: () => {}, err: () => {} })).toBe(1);
  });
  it('polls until success and times out otherwise', async () => {
    const statuses = ['RUNNING', 'RUNNING', 'SUCCEED'];
    let i = 0;
    const list = async () => [{ jobId: '1', commitId: 'abc', status: statuses[Math.min(i++, 2)] }];
    let t = 0;
    const ok = await waitForDeployment({ list, commitId: 'abc', timeoutMs: 100_000, intervalMs: 1000, sleep: async () => void (t += 1000), now: () => t });
    expect(ok.state).toBe('success');
    t = 0;
    const slow = await waitForDeployment({ list: async () => [{ jobId: '1', commitId: 'abc', status: 'RUNNING' }], commitId: 'abc', timeoutMs: 5000, intervalMs: 1000, sleep: async () => void (t += 1000), now: () => t });
    expect(slow.state).toBe('timeout');
  });
  it('requires an app id', async () => {
    expect(await checkDeployment([], {}, { amplify: client(), out: () => {}, err: () => {} })).toBe(2);
  });
});
describe('verify-production', () => {
  const html = '<html><body><div id="root"></div><script type="module" src="/assets/index-1.js"></script></body></html>';
  const bundle = ROOMS.map((r: { name: string }) => r.name).join(' ');
  const makeFetch = (extra = '') =>
    vi.fn(async (url: string) => {
      const isJs = url.endsWith('.js');
      return { ok: true, status: 200, text: async () => (isJs ? bundle + extra : html) } as unknown as Response;
    });
  it('passes on a healthy site using only GET requests', async () => {
    const f = makeFetch();
    const out: Record<string, unknown>[] = [];
    const code = await verifyProduction(['--url', 'https://x.amplifyapp.com'], {}, { fetch: f, out: (o: Record<string, unknown>) => out.push(o), err: () => {} });
    expect(code).toBe(0);
    expect(out[0].ok).toBe(true);
    for (const call of f.mock.calls) expect((call as unknown[])[1]).toMatchObject({ method: 'GET' });
    expect(f.mock.calls.map((c) => c[0])).toEqual(expect.arrayContaining(['https://x.amplifyapp.com/voting', 'https://x.amplifyapp.com/vote?session=verify']));
  });
  it('fails when a route returns an error', async () => {
    const f = vi.fn(async (url: string) => ({ ok: !url.includes('/voting'), status: url.includes('/voting') ? 404 : 200, text: async () => (url.endsWith('.js') ? bundle : html) }) as unknown as Response);
    expect(await verifyProduction(['--url', 'https://x.amplifyapp.com'], {}, { fetch: f, out: () => {}, err: () => {} })).toBe(1);
  });
  it('runs feature checks only when requested', async () => {
    expect(await verifyProduction(['--url', 'https://x', '--feature', 'DARK_MODE'], {}, { fetch: makeFetch(), out: () => {}, err: () => {} })).toBe(1);
    expect(await verifyProduction(['--url', 'https://x', '--feature', 'DARK_MODE'], {}, { fetch: makeFetch('Switch to dark mode'), out: () => {}, err: () => {} })).toBe(0);
    expect(await verifyProduction(['--url', 'https://x', '--feature', 'NOPE'], {}, { fetch: makeFetch(), out: () => {}, err: () => {} })).toBe(2);
  });
});
describe('seed-rooms', () => {
  it('puts the six rooms and refuses fixtures without a local prefix', async () => {
    ddb.on(PutCommand).resolves({});
    const code = await seedRooms(['--table', 'rooms'], {}, { doc, out: () => {}, err: () => {} });
    expect(code).toBe(0);
    expect(ddb.commandCalls(PutCommand)).toHaveLength(6);
    ddb.reset();
    ddb.on(PutCommand).resolves({});
    expect(await seedRooms(['--table', 'rooms', '--local-fixtures'], {}, { doc, out: () => {}, err: () => {} })).toBe(2);
    expect(ddb.commandCalls(PutCommand)).toHaveLength(0);
  });
});
