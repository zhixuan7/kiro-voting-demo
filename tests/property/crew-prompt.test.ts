import fc from 'fast-check';
import { describe, it, expect } from 'vitest';
import { buildCrewPrompt } from '../../shared/prompt';
import { SESSION_ID_PATTERN } from '../../shared/schemas';

// Feature: bookspace, Property 18: Crew prompt contents
// Validates: Requirements 15.10
const sessionIdArb = fc.stringMatching(/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/).filter((s) => SESSION_ID_PATTERN.test(s));

describe('Property 18: Crew prompt contents', () => {
  it('contains the session id and retrieval instruction and no credential patterns', () => {
    fc.assert(
      fc.property(sessionIdArb, (id) => {
        const prompt = buildCrewPrompt(id);
        expect(prompt).toContain(id);
        expect(prompt).toContain('npm run get-winner');
        // The session id itself may legitimately look like a 40-character token, so scan the prompt without it.
        const scanned = prompt.split(id).join('');
        expect(scanned).not.toMatch(/AKIA[0-9A-Z]{16}/);
        expect(scanned).not.toMatch(/ASIA[0-9A-Z]{16}/);
        expect(scanned).not.toMatch(/[A-Za-z0-9/+=]{40}/);
        expect(prompt.toLowerCase()).not.toContain('aws_secret_access_key');
        if (!/AKIA|ASIA/.test(id)) expect(prompt).not.toMatch(/AKIA[0-9A-Z]{16}|ASIA[0-9A-Z]{16}/);
      }),
      { numRuns: 200 },
    );
  });
});
