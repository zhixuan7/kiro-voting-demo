import { handler } from '../../amplify/functions/finalizer/handler';

it('dispatches flat AppSync payloads instead of running a scheduled sweep', async () => {
  vi.stubEnv('VOTING_SESSION_TABLE', 'sessions');
  vi.stubEnv('FINALIZED_RESULT_TABLE', 'results');
  try {
    for (const fields of [{ fieldName: 'finalizeVoting' }, { info: { fieldName: 'finalizeVoting' } }]) {
      await expect(handler({ ...fields, arguments: { sessionId: 'demo-001' } })).rejects.toThrow('UNAUTHORIZED');
    }
  } finally {
    vi.unstubAllEnvs();
  }
});
