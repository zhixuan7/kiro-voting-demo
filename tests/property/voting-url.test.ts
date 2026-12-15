import fc from 'fast-check';
import { describe, it, expect } from 'vitest';
import { buildVotingUrl } from '../../shared/qr';

// Feature: bookspace, Property 9: Voting URL round trip
// Validates: Requirements 8.4, 8.5
const hostArb = fc
  .tuple(fc.stringMatching(/^[a-z][a-z0-9]{0,10}$/), fc.constantFrom('com', 'org', 'amplifyapp.com'))
  .map(([h, t]) => `${h}.${t}`);
const sessionArb = fc.string({ minLength: 1, maxLength: 40 });

describe('Property 9: Voting URL round trip', () => {
  it('preserves origin, /vote path and session id', () => {
    fc.assert(
      fc.property(hostArb, fc.option(fc.integer({ min: 1025, max: 65535 }), { nil: undefined }), sessionArb, (host, port, id) => {
        const origin = `https://${host}${port ? `:${port}` : ''}`;
        const parsed = new URL(buildVotingUrl(origin, id));
        expect(parsed.origin).toBe(origin);
        expect(parsed.pathname).toBe('/vote');
        expect(parsed.searchParams.get('session')).toBe(id);
        expect(buildVotingUrl(origin, id).includes('localhost')).toBe(origin.includes('localhost'));
      }),
      { numRuns: 200 },
    );
  });

  it('contains localhost only when the origin does', () => {
    expect(buildVotingUrl('http://localhost:5173', 'demo-001')).toContain('localhost');
    expect(buildVotingUrl('https://main.d1.amplifyapp.com', 'demo-001')).not.toContain('localhost');
  });
});
