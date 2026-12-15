/** Prompt copied from the Admin dashboard for Kiro Crew. Contains the session ID and instructions only, never credentials. */
export function buildCrewPrompt(sessionId: string): string {
  return [
    `A BookSpace feature vote has finished. The voting session ID is ${sessionId}.`,
    '',
    'Steps:',
    `1. Retrieve the finalized result from AWS by running: npm run get-winner -- ${sessionId}`,
    '2. Continue only if the JSON output has "implementationReady": true. Otherwise report the reason and stop.',
    '3. Read docs/FEATURE_CATALOG.md and implement only the winning feature, preserving booking functionality.',
    '4. Run lint, tests and build. Commit. Push only if the user has authorised it.',
    '5. Verify deployment with npm run check-deployment and npm run verify-production, then report status.',
    '',
    'Use your own read-only AWS profile. Do not ask for, print or store AWS credentials.',
  ].join('\n');
}
