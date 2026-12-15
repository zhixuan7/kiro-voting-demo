import type { Page } from '@playwright/test';
/** Injects a mock API into the e2e build (mode "e2e") before the app loads. No network or AWS access is used. */
export async function injectMockApi(page: Page, opts: { sessionClosed?: boolean } = {}) {
  await page.addInitScript((o) => {
    const now = () => new Date().toISOString();
    const agg = (status: string, counts = { FAVOURITE: 0, DARK_MODE: 0, SHARE: 0 }) => ({
      sessionId: 'demo-001',
      sessionName: 'Demo vote',
      status,
      startTime: new Date(Date.now() - 30_000).toISOString(),
      endTime: new Date(Date.now() + 300_000).toISOString(),
      serverNow: now(),
      totalVotes: counts.FAVOURITE + counts.DARK_MODE + counts.SHARE,
      counts,
    });
    const status = o.sessionClosed ? 'CLOSED' : 'OPEN';
    (window as unknown as Record<string, unknown>).__BOOKSPACE_E2E_API__ = {
      listRooms: async () => [],
      getRoomAvailability: async () => [],
      createBooking: async () => {
        throw new Error('not used');
      },
      getMyBookings: async () => [],
      getBookingConfirmation: async () => {
        throw new Error(JSON.stringify({ code: 'NOT_FOUND' }));
      },
      getActiveVotingSession: async () => agg(status),
      getVotingResults: async () => agg(status),
      submitVote: async (a: { featureId: 'FAVOURITE' | 'DARK_MODE' | 'SHARE' }) => agg('OPEN', { FAVOURITE: 0, DARK_MODE: 0, SHARE: 0, [a.featureId]: 1 }),
      subscribeResults: (_id: string, _d: unknown, onStatus: (s: string) => void) => {
        onStatus('connected');
        return () => {};
      },
      admin: {
        createVotingSession: async () => agg('SCHEDULED'),
        startVoting: async () => agg('OPEN'),
        closeVoting: async () => agg('CLOSED'),
        finalizeVoting: async () => agg('FINALIZED'),
        listVotingSessions: async () => [],
      },
    };
  }, opts);
}
