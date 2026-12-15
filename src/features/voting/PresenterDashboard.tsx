import { Maximize2, Minimize2, Radio, WifiOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { usePresentation } from '@/app/presentation';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { formatCountdown } from '@/lib/format';
import type { AggregateDto } from '@/lib/types';
import { FEATURE_CATALOG, FEATURE_IDS } from '@shared/features';
import { computeOutcome } from '@shared/outcome';
import { percentages } from '@shared/percentages';
import { buildVotingUrl } from '@shared/qr';
import { displayState } from './featureUi';
import { QrPanel } from './QrPanel';
import { useLiveResults, useTicker } from './useLiveResults';
import { VoteBar } from './VoteBar';
import { WinnerAnnouncement } from './WinnerAnnouncement';

export function PresenterDashboard() {
  const live = useLiveResults();
  const { aggregate, loading, error, connected, serverNow } = live;
  const now = useTicker(serverNow);
  const state = displayState(aggregate);
  const { active, setActive } = usePresentation();
  const [fullscreenMessage, setFullscreenMessage] = useState<string | null>(null);
  const enteredFullscreen = useRef(false);

  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement && enteredFullscreen.current) {
        enteredFullscreen.current = false;
        setActive(false);
      }
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      setActive(false);
      if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => {});
    };
  }, [setActive]);

  const togglePresentation = async () => {
    if (active) {
      setActive(false);
      setFullscreenMessage(null);
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
      return;
    }
    // Navigation is reduced even when fullscreen is unavailable, so the dashboard keeps working either way.
    setActive(true);
    const root = document.documentElement;
    if (typeof root.requestFullscreen !== 'function') {
      setFullscreenMessage('Fullscreen is not available in this browser. Presentation mode is on without fullscreen.');
      return;
    }
    try {
      await root.requestFullscreen();
      enteredFullscreen.current = true;
      setFullscreenMessage(null);
    } catch {
      setFullscreenMessage('The browser did not allow fullscreen. Presentation mode is on without fullscreen.');
    }
  };

  return (
    <section className="mx-auto max-w-page px-2 py-4 md:px-3">
      <header className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-4xl font-extrabold">What should we build next?</h1>
          <p className="mt-0.5 text-lg text-muted">
            Scan the QR code and vote for your favourite feature. Watch the winning idea come to life.
          </p>
        </div>
        <Button variant="secondary" onClick={togglePresentation}>
          {active ? <Minimize2 size={16} aria-hidden="true" /> : <Maximize2 size={16} aria-hidden="true" />}
          {active ? 'Exit presentation mode' : 'Presentation mode'}
        </Button>
      </header>
      {fullscreenMessage && (
        <p role="status" className="mb-2 rounded-md bg-brand-50 p-1.5 text-sm font-semibold text-brand-700">
          {fullscreenMessage}
        </p>
      )}
      {error && !aggregate && (
        <p role="alert" className="mb-2 rounded-md bg-danger-bg p-1.5 text-sm font-semibold text-danger">
          Could not load voting results. Retrying every few seconds.
        </p>
      )}
      {error && !aggregate ? null : loading ? (
        <Skeleton className="h-[420px]" aria-label="Loading voting session" />
      ) : (
        <Body aggregate={aggregate} state={state} now={now} connected={connected} />
      )}
    </section>
  );
}

function Body({
  aggregate,
  state,
  now,
  connected,
}: {
  aggregate: AggregateDto | null;
  state: ReturnType<typeof displayState>;
  now: number;
  connected: boolean;
}) {
  if (!aggregate || state === 'waiting') {
    return (
      <div role="status" className="rounded-xl border border-dashed border-line bg-white p-6 text-center">
        <h2 className="text-2xl font-bold">Waiting for a voting session</h2>
        <p className="mt-1 text-muted">The host has not started a voting session yet. This screen updates by itself.</p>
      </div>
    );
  }

  const counts = aggregate.counts;
  const pct = percentages(counts);
  const outcome = computeOutcome(counts);
  const leaders = outcome.status === 'WINNER' ? [outcome.winner!.featureId] : outcome.status === 'TIE' ? (outcome.tied ?? []) : [];
  const showQr = state === 'scheduled' || state === 'open';
  const votingUrl = buildVotingUrl(window.location.origin, aggregate.sessionId);
  const startMs = Date.parse(aggregate.startTime);
  const endMs = Date.parse(aggregate.endTime);

  return (
    <div className="grid gap-3 lg:grid-cols-[35%_1fr]">
      <aside className="rounded-xl border border-line bg-white p-3 shadow-card">
        {showQr ? (
          <QrPanel url={votingUrl} />
        ) : (
          <div role="status" className="text-center">
            <h2 className="text-2xl font-bold">Voting is closed</h2>
            <p className="mt-1 text-muted">Voting is disabled for this session. No more votes can be submitted.</p>
          </div>
        )}
      </aside>
      <div className="space-y-2">
        {state === 'winner' ? (
          <WinnerAnnouncement counts={counts} winnerId={outcome.winner!.featureId} />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white p-2 shadow-card">
              <span className="inline-flex items-center gap-1 font-bold" data-testid="live-indicator">
                {connected ? (
                  <>
                    <Radio size={18} className="text-success" aria-hidden="true" /> Live
                  </>
                ) : (
                  <>
                    <WifiOff size={18} className="text-muted" aria-hidden="true" /> Reconnecting
                  </>
                )}
              </span>
              <span className="text-lg font-bold tabular">
                Total votes: <span data-testid="total-votes">{aggregate.totalVotes}</span>
              </span>
              {state === 'open' && (
                <span className="text-lg font-bold tabular">
                  Time remaining: <span data-testid="countdown">{formatCountdown(endMs - now)}</span>
                </span>
              )}
              {state === 'scheduled' && (
                <span className="text-lg font-bold" data-testid="countdown">
                  {startMs > now ? `Voting starts in ${formatCountdown(startMs - now)}` : 'Voting starts soon'}
                </span>
              )}
              {(state === 'closed' || state === 'tie' || state === 'no-votes') && (
                <span className="text-lg font-bold">Voting closed</span>
              )}
            </div>
            {state === 'tie' && (
              <p role="status" className="rounded-xl bg-brand-50 p-2 font-semibold text-brand-700">
                It is a tie between {leaders.map((id) => FEATURE_CATALOG[id].title).join(' and ')}. No winner was selected. Start a
                new voting round to break the tie.
              </p>
            )}
            {state === 'no-votes' && (
              <p role="status" className="rounded-xl bg-brand-50 p-2 font-semibold text-brand-700">
                No votes were cast, so no winner could be determined. Start a new voting round.
              </p>
            )}
            {state === 'open' && outcome.status === 'WINNER' && (
              <p className="font-bold text-brand-700" data-testid="leading">
                Leading: {FEATURE_CATALOG[outcome.winner!.featureId].title}
              </p>
            )}
            {state === 'open' && outcome.status === 'TIE' && (
              <p className="font-bold text-brand-700" data-testid="leading">
                Currently tied
              </p>
            )}
            <ul aria-label="Voting results" className="space-y-1.5">
              {FEATURE_IDS.map((id) => (
                <VoteBar key={id} featureId={id} votes={counts[id]} percentage={pct[id]} leading={state === 'open' && leaders.length === 1 && leaders[0] === id} />
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
