import { CheckCircle2, Clock, Lock } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Logo } from '@/components/Logo';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useApi } from '@/lib/api-context';
import { toApiError } from '@/lib/errors';
import { formatCountdown } from '@/lib/format';
import type { AggregateDto } from '@/lib/types';
import { getStoredChoice, getVoterId, storeChoice } from '@/lib/voter';
import { cn } from '@/lib/utils';
import { FEATURE_CATALOG, FEATURE_IDS, isFeatureId, type FeatureId } from '@shared/features';
import { FEATURE_STYLES } from './featureUi';
import { useTicker } from './useLiveResults';

type Load =
  | { kind: 'loading' }
  | { kind: 'no-session' }
  | { kind: 'not-found' }
  | { kind: 'error' }
  | { kind: 'ready'; aggregate: AggregateDto };

const BLOCKED: Record<string, string> = {
  SCHEDULED: 'Voting has not started yet. Please wait for the presenter to start the session.',
  EXPIRED: 'Voting time has ended for this session.',
  CLOSED: 'Voting is closed for this session.',
  NOT_FOUND: 'This voting session does not exist. Check that you scanned the latest QR code.',
};

export function MobileVoting({ sessionId }: { sessionId: string | null }) {
  const api = useApi();
  const [load, setLoad] = useState<Load>(sessionId ? { kind: 'loading' } : { kind: 'no-session' });
  const [selected, setSelected] = useState<FeatureId | null>(null);
  const [recorded, setRecorded] = useState<FeatureId | null>(null);
  const [alreadyVoted, setAlreadyVoted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<'network' | null>(null);
  const [blocked, setBlocked] = useState<string | null>(null);
  const offset = useRef(0);
  const voterId = useMemo(() => getVoterId(), []);

  const fetchSession = useCallback(async () => {
    if (!sessionId) return;
    setLoad({ kind: 'loading' });
    try {
      const aggregate = await api.getVotingResults(sessionId);
      offset.current = Date.parse(aggregate.serverNow) - Date.now();
      setLoad({ kind: 'ready', aggregate });
    } catch (e) {
      setLoad({ kind: toApiError(e).code === 'NOT_FOUND' ? 'not-found' : 'error' });
    }
  }, [api, sessionId]);

  useEffect(() => {
    void fetchSession();
  }, [fetchSession]);

  useEffect(() => {
    if (!sessionId) return;
    const previous = getStoredChoice(sessionId);
    if (previous && isFeatureId(previous)) setRecorded(previous);
  }, [sessionId]);

  const serverNow = useCallback(() => Date.now() + offset.current, []);
  const now = useTicker(serverNow);

  const submit = async () => {
    if (!sessionId || !selected || submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await api.submitVote({ sessionId, featureId: selected, voterId });
      storeChoice(sessionId, selected);
      setRecorded(selected);
    } catch (e) {
      const err = toApiError(e);
      if (err.code === 'DUPLICATE' && isFeatureId(err.details.featureId)) {
        storeChoice(sessionId, err.details.featureId);
        setAlreadyVoted(true);
        setRecorded(err.details.featureId);
      } else if (err.code === 'NOT_STARTED') setBlocked(BLOCKED.SCHEDULED);
      else if (err.code === 'EXPIRED') setBlocked(BLOCKED.EXPIRED);
      else if (err.code === 'CLOSED') setBlocked(BLOCKED.CLOSED);
      else if (err.code === 'NOT_FOUND') setBlocked(BLOCKED.NOT_FOUND);
      else setSubmitError('network');
    } finally {
      setSubmitting(false);
    }
  };

  const frame = (children: React.ReactNode) => (
    <section className="mx-auto min-h-[calc(100vh-72px)] max-w-[480px] px-2 py-3">
      <div className="mb-2 flex justify-center">
        <Logo />
      </div>
      {children}
    </section>
  );
  const notice = (icon: React.ReactNode, title: string, text: string) => (
    <div role="status" className="rounded-xl border border-line bg-white p-3 text-center shadow-card">
      <div className="mx-auto mb-1 flex justify-center text-muted">{icon}</div>
      <h1 className="text-xl font-bold">{title}</h1>
      <p className="mt-0.5 text-muted">{text}</p>
    </div>
  );

  if (load.kind === 'no-session') {
    return frame(notice(<Lock size={32} aria-hidden="true" />, 'Voting unavailable', 'No voting session was specified. Scan the QR code on the presenter screen again.'));
  }
  if (load.kind === 'loading') return frame(<Skeleton className="h-[320px]" aria-label="Loading voting session" />);
  if (load.kind === 'not-found') {
    return frame(notice(<Lock size={32} aria-hidden="true" />, 'Voting unavailable', BLOCKED.NOT_FOUND));
  }
  if (load.kind === 'error') {
    return frame(
      <div role="alert" className="rounded-xl border border-line bg-white p-3 text-center shadow-card">
        <p className="font-semibold text-danger">We could not load the voting session. Check your connection.</p>
        <Button className="mt-1.5" onClick={() => void fetchSession()}>
          Try again
        </Button>
      </div>,
    );
  }

  const { aggregate } = load;
  const endMs = Date.parse(aggregate.endTime);

  if (recorded) {
    const meta = FEATURE_CATALOG[recorded];
    const style = FEATURE_STYLES[recorded];
    return frame(
      <div role="status" className="rounded-xl border border-line bg-white p-3 text-center shadow-card">
        <CheckCircle2 size={56} className="mx-auto text-success" aria-hidden="true" />
        <h1 className="mt-1 text-2xl font-bold">Thank you for voting!</h1>
        <p className="mt-0.5 text-muted">Your vote has been recorded.</p>
        {alreadyVoted && <p className="mt-1 text-sm font-semibold text-brand-700">You have already voted in this session.</p>}
        <div className={cn('mt-2 flex items-center justify-center gap-1.5 rounded-lg p-2', style.soft, style.text)}>
          <style.Icon size={28} aria-hidden="true" />
          <span className="text-lg font-bold">{meta.title}</span>
        </div>
      </div>,
    );
  }

  let closedMessage: string | null = blocked;
  if (!closedMessage) {
    if (aggregate.status === 'SCHEDULED') closedMessage = BLOCKED.SCHEDULED;
    else if (aggregate.status === 'CLOSED' || aggregate.status === 'FINALIZED') closedMessage = BLOCKED.CLOSED;
    else if (now >= endMs) closedMessage = BLOCKED.EXPIRED;
  }
  if (closedMessage) {
    return frame(notice(<Clock size={32} aria-hidden="true" />, 'Voting unavailable', closedMessage));
  }

  return frame(
    <>
      <p className="mb-1 text-center text-sm font-semibold text-success">
        Voting open · <span className="tabular">{formatCountdown(endMs - now)}</span> left
      </p>
      <h1 className="text-center text-2xl font-extrabold">Help us build the next feature!</h1>
      <p className="mt-0.5 text-center text-muted">Choose one feature.</p>
      <div role="radiogroup" aria-label="Feature choices" className="mt-2 space-y-1.5">
        {FEATURE_IDS.map((id) => {
          const meta = FEATURE_CATALOG[id];
          const style = FEATURE_STYLES[id];
          const on = selected === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setSelected(id)}
              className={cn(
                'flex min-h-[88px] w-full items-center gap-2 rounded-xl border-2 bg-white p-2 text-left',
                on ? 'border-brand-600 bg-brand-50' : 'border-line',
              )}
            >
              <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-lg', style.soft, style.text)}>
                <style.Icon size={28} aria-hidden="true" />
              </span>
              <span className="flex-1">
                <span className="block text-lg font-bold">{meta.title}</span>
                <span className="block text-sm text-muted">{meta.description}</span>
              </span>
              <span
                aria-hidden="true"
                className={cn('flex size-3 shrink-0 items-center justify-center rounded-full border-2', on ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-400')}
              >
                {on && <CheckCircle2 size={16} />}
              </span>
            </button>
          );
        })}
      </div>
      {submitError && (
        <p role="alert" className="mt-2 rounded-md bg-danger-bg p-1.5 text-sm font-semibold text-danger">
          We could not send your vote. Your vote was not counted twice. Please try again.
        </p>
      )}
      <Button size="lg" className="mt-2 h-7 w-full" disabled={!selected || submitting} onClick={() => void submit()}>
        {submitError ? 'Try again' : submitting ? 'Sending…' : 'Submit Vote'}
      </Button>
    </>,
  );
}
