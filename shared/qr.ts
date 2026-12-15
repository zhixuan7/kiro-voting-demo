/** Voting URL encoded in the QR code: origin + /vote?session=<id>. The origin is never hardcoded. */
export function buildVotingUrl(origin: string, sessionId: string): string {
  const url = new URL('/vote', origin);
  url.searchParams.set('session', sessionId);
  return url.toString();
}
