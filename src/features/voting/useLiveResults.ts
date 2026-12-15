import { useCallback, useEffect, useRef, useState } from 'react';
import { useApi } from '@/lib/api-context';
import type { AggregateDto } from '@/lib/types';

export const POLL_INTERVAL_MS = 5000;

export interface LiveResults {
  aggregate: AggregateDto | null;
  loading: boolean;
  error: boolean;
  /** True while the AppSync subscription is connected. */
  connected: boolean;
  /** Server time in epoch milliseconds, derived from the last response. Use it for display-only countdowns. */
  serverNow: () => number;
  refetch: () => Promise<void>;
}

/**
 * Live aggregate results. Without `sessionId` it follows the active (most recent) session.
 * Updates arrive through the AppSync subscription. The authoritative aggregate is refetched whenever the subscription
 * (re)connects, and polled every 5 seconds while it is disconnected.
 */
export function useLiveResults(sessionId?: string): LiveResults {
  const api = useApi();
  const [aggregate, setAggregate] = useState<AggregateDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [connected, setConnected] = useState(false);
  const offset = useRef(0);
  const latest = useRef<AggregateDto | null>(null);
  const connectedRef = useRef(false);

  const apply = useCallback((next: AggregateDto) => {
    offset.current = Date.parse(next.serverNow) - Date.now();
    const prev = latest.current;
    // A slow refetch must not overwrite a newer subscription event: counts only grow within one status.
    if (prev && prev.sessionId === next.sessionId && prev.status === next.status && next.totalVotes < prev.totalVotes) return;
    latest.current = next;
    setAggregate(next);
  }, []);

  const refetch = useCallback(async () => {
    try {
      const next = sessionId ? await api.getVotingResults(sessionId) : await api.getActiveVotingSession();
      if (next) apply(next);
      else {
        latest.current = null;
        setAggregate(null);
      }
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [api, sessionId, apply]);

  useEffect(() => {
    latest.current = null;
    setAggregate(null);
    setLoading(true);
    void refetch();
  }, [refetch]);

  const activeId = aggregate?.sessionId ?? sessionId;
  useEffect(() => {
    if (!activeId) return;
    return api.subscribeResults(
      activeId,
      (next) => {
        if (next.sessionId === activeId) apply(next);
      },
      (status) => {
        const isConnected = status === 'connected';
        connectedRef.current = isConnected;
        setConnected(isConnected);
        if (isConnected) void refetch();
      },
    );
  }, [api, activeId, apply, refetch]);

  useEffect(() => {
    const id = setInterval(() => {
      const a = latest.current;
      const serverMs = Date.now() + offset.current;
      const live =
        connectedRef.current &&
        a !== null &&
        (a.status === 'SCHEDULED' || (a.status === 'OPEN' && serverMs < Date.parse(a.endTime)));
      // Following the active session always polls, so a newly created session is noticed. A fixed session polls
      // only when the subscription cannot be relied on.
      if (!sessionId || !live) void refetch();
    }, POLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, [sessionId, refetch]);

  const serverNow = useCallback(() => Date.now() + offset.current, []);
  return { aggregate, loading, error, connected, serverNow, refetch };
}

/** Re-renders once per second and returns the current server-aligned time in milliseconds. */
export function useTicker(serverNow: () => number): number {
  const [now, setNow] = useState(serverNow());
  useEffect(() => {
    const id = setInterval(() => setNow(serverNow()), 1000);
    return () => clearInterval(id);
  }, [serverNow]);
  return now;
}
