import { Copy, Play, Plus, Square, Trophy } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { QrPanel } from '@/features/voting/QrPanel';
import { useLiveResults, useTicker } from '@/features/voting/useLiveResults';
import { useApi } from '@/lib/api-context';
import { toApiError } from '@/lib/errors';
import { formatCountdown, formatDate } from '@/lib/format';
import type { AggregateDto } from '@/lib/types';
import { FEATURE_CATALOG, FEATURE_IDS, isFeatureId } from '@shared/features';
import { computeOutcome } from '@shared/outcome';
import { percentages } from '@shared/percentages';
import { buildCrewPrompt } from '@shared/prompt';
import { buildVotingUrl } from '@shared/qr';
import { MAX_DURATION_MINUTES, MIN_DURATION_MINUTES, SESSION_ID_PATTERN, SESSION_NAME_MAX } from '@shared/schemas';

const PRESETS = [1, 2, 3, 5, 10] as const;
const ERROR_TEXT: Record<string, string> = {
  SESSION_EXISTS: 'A session with that ID already exists. Choose a different ID.',
  VALIDATION_ERROR: 'Some session details are not valid.',
  INVALID_STATE: 'That action is not available for the session in its current state.',
  FORBIDDEN: 'You do not have permission to do that.',
  UNAUTHORIZED: 'You do not have permission to do that.',
};

export function AdminDashboard() {
  const api = useApi();
  const [sessions, setSessions] = useState<AggregateDto[]>([]);
  const [selectedId, setSelectedId] = useState<string | undefined>();
  const [message, setMessage] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [defaults, setDefaults] = useState({ name: '', preset: 5 as number | 'custom', custom: '' });

  const reload = useCallback(async () => {
    try {
      const list = await api.admin.listVotingSessions();
      setSessions(list);
      setSelectedId((cur) => cur ?? list[0]?.sessionId);
    } catch (e) {
      setMessage({ kind: 'error', text: ERROR_TEXT[toApiError(e).code] ?? 'Could not load voting sessions.' });
    }
  }, [api]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const live = useLiveResults(selectedId);
  const current = live.aggregate ?? sessions.find((s) => s.sessionId === selectedId) ?? null;
  const now = useTicker(live.serverNow);

  const run = async (action: () => Promise<AggregateDto>, then?: (a: AggregateDto) => void) => {
    setBusy(true);
    setMessage(null);
    try {
      const result = await action();
      then?.(result);
      await Promise.all([reload(), live.refetch()]);
    } catch (e) {
      setMessage({ kind: 'error', text: ERROR_TEXT[toApiError(e).code] ?? 'The action failed. Please try again.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <h1 className="text-3xl font-bold">Voting administration</h1>
      {message && (
        <p role={message.kind === 'error' ? 'alert' : 'status'} className="rounded-md bg-brand-50 p-1.5 text-sm font-semibold text-brand-700">
          {message.text}
        </p>
      )}
      <CreateSession
        key={`${defaults.name}|${defaults.preset}|${defaults.custom}`}
        initial={defaults}
        busy={busy}
        onCreate={(args) => run(() => api.admin.createVotingSession(args), (a) => setSelectedId(a.sessionId))}
      />
      {current && (
        <SessionPanel
          session={current}
          now={now}
          busy={busy}
          onStart={() => run(() => api.admin.startVoting(current.sessionId))}
          onStop={() => run(() => api.admin.closeVoting(current.sessionId))}
          onFinalize={() => run(() => api.admin.finalizeVoting(current.sessionId))}
          onNewRound={() => {
            setDefaults({ name: current.sessionName, preset: 5, custom: '' });
            // The form remounts with the previous name, then receives focus.
            setTimeout(() => document.getElementById('session-name')?.focus(), 0);
          }}
        />
      )}
      <History sessions={sessions} selectedId={selectedId} onSelect={setSelectedId} />
    </div>
  );
}

function CreateSession({
  initial,
  busy,
  onCreate,
}: {
  initial: { name: string; preset: number | 'custom'; custom: string };
  busy: boolean;
  onCreate: (args: { sessionId?: string; sessionName: string; durationMinutes: number }) => void;
}) {
  const [name, setName] = useState(initial.name);
  const [sessionId, setSessionId] = useState('');
  const [preset, setPreset] = useState<number | 'custom'>(initial.preset);
  const [custom, setCustom] = useState(initial.custom);
  const [error, setError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const minutes = preset === 'custom' ? Number(custom) : preset;
    if (!name.trim()) return setError('Session name is required.');
    if (sessionId && !SESSION_ID_PATTERN.test(sessionId)) return setError('Session ID may contain letters, numbers, hyphens and underscores.');
    if (!Number.isInteger(minutes) || minutes < MIN_DURATION_MINUTES || minutes > MAX_DURATION_MINUTES) {
      return setError(`Duration must be a whole number from ${MIN_DURATION_MINUTES} to ${MAX_DURATION_MINUTES} minutes.`);
    }
    setError(null);
    onCreate({ ...(sessionId ? { sessionId } : {}), sessionName: name.trim(), durationMinutes: minutes });
  };

  return (
    <form onSubmit={submit} noValidate aria-label="Create voting session" className="rounded-xl border border-line bg-white p-3 shadow-card">
      <h2 className="text-xl font-bold">Create a voting session</h2>
      <div className="mt-1.5 grid gap-2 md:grid-cols-2">
        <label className="flex flex-col gap-0.5 text-sm font-semibold">
          Session name
          <Input id="session-name" value={name} maxLength={SESSION_NAME_MAX} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="flex flex-col gap-0.5 text-sm font-semibold">
          Session ID (optional)
          <Input value={sessionId} placeholder="demo-001" onChange={(e) => setSessionId(e.target.value)} />
        </label>
      </div>
      <fieldset className="mt-2">
        <legend className="text-sm font-semibold">Duration</legend>
        <div className="mt-0.5 flex flex-wrap items-center gap-1">
          {PRESETS.map((m) => (
            <Button key={m} type="button" variant={preset === m ? 'primary' : 'secondary'} aria-pressed={preset === m} onClick={() => setPreset(m)}>
              {m} {m === 1 ? 'minute' : 'minutes'}
            </Button>
          ))}
          <Button type="button" variant={preset === 'custom' ? 'primary' : 'secondary'} aria-pressed={preset === 'custom'} onClick={() => setPreset('custom')}>
            Custom
          </Button>
          {preset === 'custom' && (
            <Input
              type="number"
              aria-label="Custom duration in minutes"
              className="w-[120px]"
              min={MIN_DURATION_MINUTES}
              max={MAX_DURATION_MINUTES}
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
            />
          )}
        </div>
      </fieldset>
      {error && (
        <p role="alert" className="mt-1.5 text-sm font-semibold text-danger">
          {error}
        </p>
      )}
      <Button className="mt-2" type="submit" disabled={busy}>
        <Plus size={16} aria-hidden="true" />
        Create session
      </Button>
    </form>
  );
}

function SessionPanel({
  session,
  now,
  busy,
  onStart,
  onStop,
  onFinalize,
  onNewRound,
}: {
  session: AggregateDto;
  now: number;
  busy: boolean;
  onStart: () => void;
  onStop: () => void;
  onFinalize: () => void;
  onNewRound: () => void;
}) {
  const [copied, setCopied] = useState<string | null>(null);
  const outcome = computeOutcome(session.counts);
  const pct = percentages(session.counts);
  const votingUrl = buildVotingUrl(window.location.origin, session.sessionId);
  const remaining = session.status === 'OPEN' ? formatCountdown(Date.parse(session.endTime) - now) : '0:00';
  const leader =
    outcome.status === 'WINNER' ? FEATURE_CATALOG[outcome.winner!.featureId].title : outcome.status === 'TIE' ? 'Tied' : 'None yet';
  const crewReady = session.status === 'FINALIZED' && outcome.status === 'WINNER';
  const winnerId = outcome.winner?.featureId;

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
    } catch {
      setCopied(null);
    }
  };

  return (
    <section aria-label="Current session" className="grid gap-3 lg:grid-cols-[1fr_auto]">
      <div className="rounded-xl border border-line bg-white p-3 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold">{session.sessionName}</h2>
            <p className="text-sm text-muted">
              Session ID: <code className="font-bold text-ink">{session.sessionId}</code>
            </p>
          </div>
          <span className="rounded-md bg-brand-100 px-1.5 py-0.5 text-sm font-bold text-brand-700" data-testid="session-status">
            {session.status}
          </span>
        </div>
        <dl className="mt-2 grid grid-cols-2 gap-1.5 text-sm md:grid-cols-4">
          <Stat label="Total votes" value={String(session.totalVotes)} />
          <Stat label="Leading feature" value={leader} />
          <Stat label="Time remaining" value={remaining} />
          <Stat label="Status" value={session.status} />
        </dl>
        <ul aria-label="Votes per feature" className="mt-2 space-y-0.5 text-sm">
          {FEATURE_IDS.map((id) => (
            <li key={id} className="flex justify-between border-b border-line py-0.5">
              <span>{FEATURE_CATALOG[id].title}</span>
              <span className="font-semibold tabular">
                {session.counts[id]} votes · {pct[id]}%
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex flex-wrap gap-1">
          <Button onClick={onStart} disabled={busy || session.status !== 'SCHEDULED'}>
            <Play size={16} aria-hidden="true" />
            Start voting
          </Button>
          <Button variant="secondary" onClick={onStop} disabled={busy || session.status !== 'OPEN'}>
            <Square size={16} aria-hidden="true" />
            Stop voting
          </Button>
          <Button variant="secondary" onClick={onFinalize} disabled={busy || session.status === 'SCHEDULED' || session.status === 'FINALIZED'}>
            <Trophy size={16} aria-hidden="true" />
            Finalize voting
          </Button>
          <Button variant="secondary" onClick={onNewRound}>
            New voting round
          </Button>
          <Button variant="ghost" onClick={() => copy(votingUrl, 'link')}>
            <Copy size={16} aria-hidden="true" />
            Copy public voting link
          </Button>
        </div>
        {copied === 'link' && (
          <p role="status" className="mt-1 text-sm text-success">
            Voting link copied.
          </p>
        )}
        {crewReady && winnerId && (
          <section aria-label="Ready for Kiro Crew" className="mt-3 rounded-xl border-2 border-brand-600 bg-brand-50 p-2">
            <h3 className="text-lg font-bold">Ready for Kiro Crew</h3>
            <dl className="mt-1 grid grid-cols-2 gap-1 text-sm md:grid-cols-5">
              <Stat label="Session ID" value={session.sessionId} />
              <Stat label="Feature ID" value={isFeatureId(winnerId) ? winnerId : ''} />
              <Stat label="Feature" value={FEATURE_CATALOG[winnerId].title} />
              <Stat label="Votes" value={String(session.counts[winnerId])} />
              <Stat label="Percentage" value={`${pct[winnerId]}%`} />
            </dl>
            <Button className="mt-1.5" onClick={() => copy(buildCrewPrompt(session.sessionId), 'prompt')}>
              <Copy size={16} aria-hidden="true" />
              Copy Kiro Crew prompt
            </Button>
            {copied === 'prompt' && (
              <p role="status" className="mt-1 text-sm text-success">
                Kiro Crew prompt copied.
              </p>
            )}
          </section>
        )}
      </div>
      <div className="rounded-xl border border-line bg-white p-3 shadow-card">
        <QrPanel url={votingUrl} size={200} heading="Voting QR code" />
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className="font-bold">{value}</dd>
    </div>
  );
}

function History({
  sessions,
  selectedId,
  onSelect,
}: {
  sessions: AggregateDto[];
  selectedId: string | undefined;
  onSelect: (id: string) => void;
}) {
  return (
    <section aria-labelledby="history-heading" className="rounded-xl border border-line bg-white p-3 shadow-card">
      <h2 id="history-heading" className="text-xl font-bold">
        Previous sessions
      </h2>
      {sessions.length === 0 ? (
        <p className="mt-1 text-muted">No voting sessions yet.</p>
      ) : (
        <div className="mt-1 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line text-muted">
                <th className="py-0.5 pr-2">Session ID</th>
                <th className="pr-2">Date</th>
                <th className="pr-2">Total votes</th>
                <th className="pr-2">Winner</th>
                <th className="pr-2">Winning %</th>
                <th>Final status</th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((s) => {
                const outcome = computeOutcome(s.counts);
                const finalized = s.status === 'FINALIZED';
                const winner = finalized && outcome.status === 'WINNER' ? outcome.winner! : null;
                return (
                  <tr key={s.sessionId} className={s.sessionId === selectedId ? 'bg-brand-50' : ''}>
                    <td className="py-0.5 pr-2">
                      <button type="button" className="font-semibold text-brand-700 underline" onClick={() => onSelect(s.sessionId)}>
                        {s.sessionId}
                      </button>
                    </td>
                    <td className="pr-2">{formatDate(s.startTime)}</td>
                    <td className="pr-2 tabular">{s.totalVotes}</td>
                    <td className="pr-2">{winner ? FEATURE_CATALOG[winner.featureId].title : '-'}</td>
                    <td className="pr-2 tabular">{winner ? `${winner.percentage}%` : '-'}</td>
                    <td>{finalized ? outcome.status : s.status}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
