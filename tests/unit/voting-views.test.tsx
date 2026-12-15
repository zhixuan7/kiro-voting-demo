// @vitest-environment jsdom
import { act, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiProvider } from '@/lib/api-context';
import { ApiError } from '@/lib/errors';
import { PresenterDashboard } from '@/features/voting/PresenterDashboard';
import { MobileVoting } from '@/features/voting/MobileVoting';
import { QrPanel } from '@/features/voting/QrPanel';
import { useLiveResults } from '@/features/voting/useLiveResults';
import { WinnerAnnouncement } from '@/features/voting/WinnerAnnouncement';
import type { AggregateDto, Api } from '@/lib/types';
import { aggregate, createMockApi, renderApp } from '../support/mock-api';

const motionPrefs = vi.hoisted(() => ({ reduce: false }));
vi.mock('motion/react', async (original) => ({
  ...(await original<typeof import('motion/react')>()),
  useReducedMotion: () => motionPrefs.reduce,
}));

const dashboard = (a: AggregateDto | null) =>
  renderApp(<PresenterDashboard />, createMockApi({ getActiveVotingSession: vi.fn(async () => a) }));

beforeEach(() => localStorage.clear());

describe('presenter dashboard display states', () => {
  it('shows the heading and supporting text', async () => {
    dashboard(null);
    expect(await screen.findByRole('heading', { name: 'What should we build next?' })).toBeInTheDocument();
    expect(screen.getByText(/Scan the QR code and vote for your favourite feature/)).toBeInTheDocument();
  });

  it('waiting: no active session', async () => {
    dashboard(null);
    expect(await screen.findByText('Waiting for a voting session')).toBeInTheDocument();
  });

  it('scheduled: countdown to the start', async () => {
    const now = Date.now();
    dashboard(aggregate({ status: 'SCHEDULED', startTime: new Date(now + 60_000).toISOString(), serverNow: new Date(now).toISOString() }));
    expect(await screen.findByText(/Voting starts in/)).toBeInTheDocument();
  });

  it('open: QR code, countdown, totals, percentages and the leading feature', async () => {
    dashboard(aggregate({ totalVotes: 3, counts: { FAVOURITE: 1, DARK_MODE: 2, SHARE: 0 } }));
    expect(await screen.findByTestId('qr-code')).toBeInTheDocument();
    expect(screen.getByTestId('countdown')).toHaveTextContent(/^\d+:\d{2}$/);
    expect(screen.getByTestId('total-votes')).toHaveTextContent('3');
    expect(screen.getByText('33.3%')).toBeInTheDocument();
    expect(screen.getByText('66.7%')).toBeInTheDocument();
    expect(screen.getByTestId('leading')).toHaveTextContent('Add Dark Mode');
    expect(screen.getByText('Reconnecting')).toBeInTheDocument();
  });

  it('open with zero votes: 0% for every candidate', async () => {
    dashboard(aggregate());
    await screen.findByTestId('qr-code');
    expect(screen.getAllByText('0%')).toHaveLength(3);
  });

  it('closed: voting is disabled and no QR code is shown', async () => {
    dashboard(aggregate({ status: 'CLOSED', totalVotes: 2, counts: { FAVOURITE: 1, DARK_MODE: 1, SHARE: 0 } }));
    expect(await screen.findByText('Voting is closed')).toBeInTheDocument();
    expect(screen.queryByTestId('qr-code')).not.toBeInTheDocument();
  });

  it('finalized with a winner: announcement', async () => {
    dashboard(aggregate({ status: 'FINALIZED', totalVotes: 4, counts: { FAVOURITE: 1, DARK_MODE: 3, SHARE: 0 } }));
    expect(await screen.findByText('Voting Complete!')).toBeInTheDocument();
    expect(screen.getByText('The audience has spoken.')).toBeInTheDocument();
    expect(screen.getByText('Selected for development with Kiro Crew')).toBeInTheDocument();
    expect(screen.getByText(/3 votes · 75% of total votes/)).toBeInTheDocument();
  });

  it('finalized tie: lists the tied features and asks for a new round', async () => {
    dashboard(aggregate({ status: 'FINALIZED', totalVotes: 4, counts: { FAVOURITE: 2, DARK_MODE: 2, SHARE: 0 } }));
    const note = await screen.findByText(/It is a tie between/);
    expect(note).toHaveTextContent('Add Favourite Button and Add Dark Mode');
    expect(note).toHaveTextContent('new voting round');
    expect(screen.queryByText('Voting Complete!')).not.toBeInTheDocument();
  });

  it('finalized with no votes: no winner could be determined', async () => {
    dashboard(aggregate({ status: 'FINALIZED' }));
    expect(await screen.findByText(/no winner could be determined/)).toBeInTheDocument();
  });
});

describe('QR panel', () => {
  it('encodes the supplied origin-based URL and is at least 280px', () => {
    const url = 'https://main.example.amplifyapp.com/vote?session=demo-001';
    renderApp(<QrPanel url={url} />, createMockApi());
    expect(screen.getByRole('link', { name: url })).toHaveAttribute('href', url);
    const svg = screen.getByTestId('qr-code').querySelector('svg')!;
    expect(Number(svg.getAttribute('width'))).toBeGreaterThanOrEqual(280);
  });

  it('dashboard URL uses window.location.origin', async () => {
    dashboard(aggregate());
    const link = await screen.findByRole('link', { name: /\/vote\?session=demo-001$/ });
    expect(link).toHaveAttribute('href', `${window.location.origin}/vote?session=demo-001`);
  });

  it('copies the link and shows a notification', async () => {
    const user = userEvent.setup();
    const url = 'https://example.com/vote?session=demo-001';
    renderApp(<QrPanel url={url} />, createMockApi());
    const write = vi.spyOn(navigator.clipboard, 'writeText');
    await user.click(screen.getByRole('button', { name: 'Copy voting link' }));
    expect(write).toHaveBeenCalledWith(url);
    expect(await screen.findByText('Link copied')).toBeInTheDocument();
  });
});

describe('presentation mode', () => {
  afterEach(() => {
    delete (document.documentElement as { requestFullscreen?: unknown }).requestFullscreen;
  });

  it('reports a rejected Fullscreen request and keeps working', async () => {
    document.documentElement.requestFullscreen = vi.fn().mockRejectedValue(new Error('denied'));
    dashboard(aggregate());
    await screen.findByTestId('qr-code');
    await userEvent.click(screen.getByRole('button', { name: 'Presentation mode' }));
    expect(await screen.findByText(/did not allow fullscreen/)).toBeInTheDocument();
    expect(screen.getByTestId('qr-code')).toBeInTheDocument();
  });

  it('reports an unavailable Fullscreen API', async () => {
    dashboard(aggregate());
    await screen.findByTestId('qr-code');
    await userEvent.click(screen.getByRole('button', { name: 'Presentation mode' }));
    expect(await screen.findByText(/Fullscreen is not available/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Exit presentation mode' })).toBeInTheDocument();
  });

  it('enters fullscreen when the browser allows it', async () => {
    const request = vi.fn().mockResolvedValue(undefined);
    document.documentElement.requestFullscreen = request;
    dashboard(aggregate());
    await screen.findByTestId('qr-code');
    await userEvent.click(screen.getByRole('button', { name: 'Presentation mode' }));
    expect(request).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Exit presentation mode' })).toBeInTheDocument();
  });
});

describe('winner announcement', () => {
  const counts = { FAVOURITE: 1, DARK_MODE: 3, SHARE: 0 };

  it('shows the ranking and the distinct Voting Winner state without deployment triggers', () => {
    renderApp(<WinnerAnnouncement counts={counts} winnerId="DARK_MODE" />, createMockApi());
    expect(screen.getByText('Voting Winner')).toBeInTheDocument();
    expect(screen.queryByText('Successfully Deployed Feature')).not.toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('shows the Deployed state only when told deployment is verified', () => {
    renderApp(<WinnerAnnouncement counts={counts} winnerId="DARK_MODE" stage="deployed" />, createMockApi());
    expect(screen.getByText('Successfully Deployed Feature')).toBeInTheDocument();
    expect(screen.queryByText('Voting Winner')).not.toBeInTheDocument();
  });

  it('skips the celebration under reduced motion', () => {
    motionPrefs.reduce = true;
    try {
      renderApp(<WinnerAnnouncement counts={counts} winnerId="DARK_MODE" />, createMockApi());
      expect(screen.queryByTestId('celebration')).not.toBeInTheDocument();
    } finally {
      motionPrefs.reduce = false;
    }
  });

  it('plays the celebration when motion is allowed', () => {
    renderApp(<WinnerAnnouncement counts={counts} winnerId="DARK_MODE" />, createMockApi());
    expect(screen.getByTestId('celebration')).toBeInTheDocument();
  });
});

describe('mobile voting page', () => {
  const page = (api: Api, sessionId: string | null = 'demo-001') => renderApp(<MobileVoting sessionId={sessionId} />, api);

  it('keeps Submit Vote disabled until a feature is selected, with large cards', async () => {
    window.innerWidth = 375;
    page(createMockApi());
    expect(await screen.findByRole('heading', { name: 'Help us build the next feature!' })).toBeInTheDocument();
    expect(screen.getByText('Choose one feature.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit Vote' })).toBeDisabled();
    const cards = screen.getAllByRole('radio');
    expect(cards).toHaveLength(3);
    for (const card of cards) expect(card.className).toContain('min-h-[88px]');
    await userEvent.click(cards[1]);
    expect(cards[1]).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('button', { name: 'Submit Vote' })).toBeEnabled();
  });

  it('submits a vote and shows the confirmation', async () => {
    const api = createMockApi();
    page(api);
    await userEvent.click(await screen.findByRole('radio', { name: /Dark Mode/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Submit Vote' }));
    expect(await screen.findByText('Thank you for voting!')).toBeInTheDocument();
    expect(screen.getByText('Your vote has been recorded.')).toBeInTheDocument();
    expect(screen.getByText('Add Dark Mode')).toBeInTheDocument();
    expect(api.submitVote).toHaveBeenCalledWith({ sessionId: 'demo-001', featureId: 'DARK_MODE', voterId: expect.stringMatching(/^[0-9a-f]{32}$/) });
    expect(localStorage.getItem('bookspace.voterId')).toMatch(/^[0-9a-f]{32}$/);
  });

  it('restores the previous vote on revisit', async () => {
    localStorage.setItem('bookspace.vote.demo-001', 'SHARE');
    page(createMockApi());
    expect(await screen.findByText('Thank you for voting!')).toBeInTheDocument();
    expect(screen.getByText('Add Share Button')).toBeInTheDocument();
  });

  it('shows the existing vote when a duplicate is rejected', async () => {
    const api = createMockApi({ submitVote: vi.fn(async () => Promise.reject(new ApiError('DUPLICATE', { featureId: 'SHARE' }))) });
    page(api);
    await userEvent.click(await screen.findByRole('radio', { name: /Favourite/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Submit Vote' }));
    expect(await screen.findByText(/already voted/)).toBeInTheDocument();
    expect(screen.getByText('Add Share Button')).toBeInTheDocument();
  });

  it('retries after a network error with the same voter id', async () => {
    const submitVote = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(aggregate());
    page(createMockApi({ submitVote }));
    await userEvent.click(await screen.findByRole('radio', { name: /Favourite/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Submit Vote' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not send your vote/);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Thank you for voting!')).toBeInTheDocument();
    expect(submitVote).toHaveBeenCalledTimes(2);
    expect(submitVote.mock.calls[1][0].voterId).toBe(submitVote.mock.calls[0][0].voterId);
  });

  it('disables voting for a closed session', async () => {
    page(createMockApi({ getVotingResults: vi.fn(async () => aggregate({ status: 'CLOSED' })) }));
    expect(await screen.findByText('Voting is closed for this session.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Submit Vote' })).not.toBeInTheDocument();
  });

  it('shows a specific message for an invalid session', async () => {
    page(createMockApi({ getVotingResults: vi.fn(async () => Promise.reject(new ApiError('NOT_FOUND'))) }));
    expect(await screen.findByText(/This voting session does not exist/)).toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });

  it('handles a missing session parameter', async () => {
    page(createMockApi(), null);
    expect(await screen.findByText(/No voting session was specified/)).toBeInTheDocument();
  });

  it('reports a closed session when the vote is rejected as closed', async () => {
    const api = createMockApi({ submitVote: vi.fn(async () => Promise.reject(new ApiError('CLOSED'))) });
    page(api);
    await userEvent.click(await screen.findByRole('radio', { name: /Share/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Submit Vote' }));
    expect(await screen.findByText('Voting is closed for this session.')).toBeInTheDocument();
  });
});

describe('useLiveResults', () => {
  const wrapper = (api: Api) => ({ children }: { children: React.ReactNode }) => <ApiProvider api={api}>{children}</ApiProvider>;

  it('applies subscription events and refetches when the subscription connects', async () => {
    let onData: (a: AggregateDto) => void = () => {};
    let onStatus: (s: 'connected' | 'disconnected') => void = () => {};
    const api = createMockApi({
      getActiveVotingSession: vi.fn(async () => aggregate()),
      subscribeResults: vi.fn((_id, d, s) => {
        onData = d;
        onStatus = s;
        return () => {};
      }),
    });
    const { result } = renderHook(() => useLiveResults(), { wrapper: wrapper(api) });
    await waitFor(() => expect(result.current.aggregate?.totalVotes).toBe(0));
    act(() => onData(aggregate({ totalVotes: 1, counts: { FAVOURITE: 1, DARK_MODE: 0, SHARE: 0 } })));
    expect(result.current.aggregate?.totalVotes).toBe(1);
    const before = (api.getActiveVotingSession as ReturnType<typeof vi.fn>).mock.calls.length;
    act(() => onStatus('connected'));
    await waitFor(() => expect((api.getActiveVotingSession as ReturnType<typeof vi.fn>).mock.calls.length).toBeGreaterThan(before));
    expect(result.current.connected).toBe(true);
  });

  it('polls every 5 seconds while disconnected', async () => {
    vi.useFakeTimers();
    try {
      const api = createMockApi({ getVotingResults: vi.fn(async () => aggregate()) });
      renderHook(() => useLiveResults('demo-001'), { wrapper: wrapper(api) });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      const initial = (api.getVotingResults as ReturnType<typeof vi.fn>).mock.calls.length;
      await act(async () => {
        await vi.advanceTimersByTimeAsync(5000);
      });
      expect((api.getVotingResults as ReturnType<typeof vi.fn>).mock.calls.length).toBe(initial + 1);
    } finally {
      vi.useRealTimers();
    }
  });
});

it('does not mistake failed session requests for an empty session', async () => {
  renderApp(<PresenterDashboard />, createMockApi({ getActiveVotingSession: vi.fn().mockRejectedValue(new Error('offline')) }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not load voting results');
  expect(screen.queryByText('Waiting for a voting session')).not.toBeInTheDocument();
});
