// AWS-sandbox integration tests. Excluded from `npm test`. Run with `npm run test:integration` against a deployed
// Amplify sandbox (billable). Requires amplify_outputs.json in the repository root, an Admin user and temporary AWS
// credentials in the environment. Set TEST_ADMIN_EMAIL and TEST_ADMIN_PASSWORD for the admin cases. Nothing here
// runs without those, so the suite skips cleanly when no sandbox is available.
import { existsSync, readFileSync } from 'node:fs';
import { Amplify } from 'aws-amplify';
import { generateClient } from 'aws-amplify/api';
import { fetchAuthSession, signIn, signOut } from 'aws-amplify/auth';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
const hasOutputs = existsSync('amplify_outputs.json');
const adminEmail = process.env.TEST_ADMIN_EMAIL;
const adminPassword = process.env.TEST_ADMIN_PASSWORD;
const suite = hasOutputs ? describe : describe.skip;
type Op = (args?: unknown, options?: { authMode?: 'identityPool' | 'userPool' }) => Promise<{ data?: any; errors?: Array<{ message: string }> }>; // eslint-disable-line @typescript-eslint/no-explicit-any
let ops: { queries: Record<string, Op>; mutations: Record<string, Op>; subscriptions: Record<string, (a: unknown) => { subscribe(h: { next(v: unknown): void; error(e: unknown): void }): { unsubscribe(): void } }> };
let config: any; // eslint-disable-line @typescript-eslint/no-explicit-any
const guest = { authMode: 'identityPool' as const };
const admin = { authMode: 'userPool' as const };
const sessionId = `it-${Date.now().toString(36)}`;
const voter = (n: number) => `voter-${sessionId}-${n}`;
const startOfNextWeek = () => {
  const d = new Date(Date.now() + 7 * 86_400_000);
  return d;
};
suite('AWS sandbox integration', () => {
  beforeAll(() => {
    config = JSON.parse(readFileSync('amplify_outputs.json', 'utf8'));
    Amplify.configure(config);
    ops = generateClient() as unknown as typeof ops;
  });
  afterAll(async () => {
    await signOut().catch(() => undefined);
  });
  it('rejects session administration from a guest', async () => {
    const res = await ops.mutations.createVotingSession({ sessionId, sessionName: 'Guest attempt', durationMinutes: 5 }, guest).catch((e) => ({ errors: [{ message: String(e?.message ?? e) }], data: undefined }));
    expect(res.errors?.length ?? 0).toBeGreaterThan(0);
  });
  it('gives guests no direct access to the vote or result tables', async () => {
    const session = await fetchAuthSession();
    const creds = session.credentials;
    if (!creds) return;
    const doc = DynamoDBDocumentClient.from(new DynamoDBClient({ region: config.custom.region, credentials: creds }));
    await expect(doc.send(new ScanCommand({ TableName: config.custom.tables.vote }))).rejects.toBeTruthy();
    await expect(doc.send(new GetCommand({ TableName: config.custom.tables.finalizedVotingResult, Key: { sessionId } }))).rejects.toBeTruthy();
  });
  it('allows only one concurrent booking for the same slot', async () => {
    // 10:00 in Asia/Kuala_Lumpur (UTC+8) next week.
    const startTime = `${startOfNextWeek().toISOString().slice(0, 10)}T02:00:00.000Z`;
    const attempt = (i: number) =>
      ops.mutations.createBooking(
        { roomId: 'ocean-room', meetingTitle: `Concurrent ${i}`, customerName: 'Tester', customerEmail: 'tester@example.com', startTime, durationMin: 60, attendees: 2, idempotencyKey: `${sessionId}-book-${i}` },
        guest,
      ).catch((e) => ({ errors: [{ message: String(e?.message ?? e) }], data: undefined }));
    const results = await Promise.all([attempt(1), attempt(2), attempt(3), attempt(4), attempt(5)]);
    const ok = results.filter((r) => r.data && !r.errors?.length);
    expect(ok.length).toBe(1);
  });
  const adminSuite = adminEmail && adminPassword ? describe : describe.skip;
  adminSuite('administrator workflow', () => {
    beforeAll(async () => {
      await signIn({ username: adminEmail!, password: adminPassword! });
    });
    it('creates, runs, votes on and finalizes a session', async () => {
      const events: any[] = []; // eslint-disable-line @typescript-eslint/no-explicit-any
      const created = await ops.mutations.createVotingSession({ sessionId, sessionName: 'Integration', durationMinutes: 5 }, admin);
      expect(created.errors).toBeUndefined();
      await ops.mutations.startVoting({ sessionId }, admin);
      const sub = ops.subscriptions.onVotingResultsChanged({ sessionId }).subscribe({ next: (v) => events.push(v), error: () => undefined });
      await new Promise((r) => setTimeout(r, 2000));
      for (let i = 0; i < 3; i += 1) await ops.mutations.submitVote({ sessionId, featureId: 'FAVOURITE', voterId: voter(i) }, guest);
      await ops.mutations.submitVote({ sessionId, featureId: 'SHARE', voterId: voter(9) }, guest);
      const duplicate = await ops.mutations.submitVote({ sessionId, featureId: 'SHARE', voterId: voter(9) }, guest).catch((e) => ({ errors: [{ message: String(e?.message ?? e) }] }));
      expect(JSON.stringify(duplicate)).toMatch(/DUPLICATE|already/i);
      await new Promise((r) => setTimeout(r, 3000));
      sub.unsubscribe();
      expect(events.length).toBeGreaterThan(0);
      const results = await ops.queries.getVotingResults({ sessionId }, guest);
      expect(results.data.totalVotes).toBe(4);
      const first = await ops.mutations.finalizeVoting({ sessionId }, admin);
      const second = await ops.mutations.finalizeVoting({ sessionId }, admin);
      expect(second.data).toEqual(first.data);
    });
    it('finalizes an expired session on the schedule', async () => {
      const id = `${sessionId}-sched`;
      await ops.mutations.createVotingSession({ sessionId: id, sessionName: 'Scheduled', durationMinutes: 1 }, admin);
      await ops.mutations.startVoting({ sessionId: id }, admin);
      const deadline = Date.now() + 4 * 60_000;
      let status = 'OPEN';
      while (Date.now() < deadline && status !== 'FINALIZED') {
        await new Promise((r) => setTimeout(r, 15_000));
        status = (await ops.queries.getVotingResults({ sessionId: id }, guest)).data?.status ?? status;
      }
      expect(status).toBe('FINALIZED');
    }, 300_000);
  });
});
