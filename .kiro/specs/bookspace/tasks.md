# Implementation Plan: BookSpace

## Overview

Implementation language is TypeScript throughout (frontend, Amplify Gen 2 backend, Lambda handlers, shared modules). Scripts under `scripts/` are Node ESM (`.mjs`) as specified. No cloud resources are deployed and nothing is pushed during these tasks. Property tests use fast-check with at least 100 runs each. Candidate features (Favourite, Dark Mode, Share) must not be implemented.

## Tasks

- [x] 1. Initialise the project
  - [x] 1.1 Scaffold the React, TypeScript, Vite and Amplify Gen 2 project
    - Create `package.json`, Vite config, `tsconfig`, Tailwind CSS, shadcn/ui, Lucide React, React Router, Motion, React Hook Form, Zod, qrcode.react, Recharts-free custom vote bars dependencies
    - Create `amplify/backend.ts`, `amplify/auth/resource.ts`, `amplify/data/resource.ts` skeletons with region ap-southeast-1
    - _Requirements: 1.1, 1.2, 1.6_
  - [x] 1.2 Configure tooling and scripts
    - Add npm scripts dev, build, lint, typecheck, test, test:integration, test:e2e, seed:rooms, get-winner, check-deployment, verify-production
    - Configure ESLint, Vitest, React Testing Library, fast-check, aws-sdk-client-mock and Playwright
    - Add `.env.example` with documented placeholders and a `.gitignore` excluding `.env`, `amplify_outputs.json` and credentials
    - _Requirements: 1.3, 1.4, 1.5, 21.3_

- [x] 2. Implement shared pure modules
  - [x] 2.1 Implement `shared/time.ts`, `shared/slots.ts` and `shared/schemas.ts`
    - Asia/Kuala_Lumpur helpers, operating-hours check, 30-minute start options, slot expansion
    - Zod schemas for booking, vote and session input, shared by frontend and Lambdas
    - _Requirements: 5.2, 5.3, 5.4, 5.5, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 15.1, 15.3_
  - [x]* 2.2 Write property test for booking window validity
    - **Property 1: Booking window validity**
    - **Validates: Requirements 5.2, 5.4, 5.5, 6.4, 6.5**
  - [x]* 2.3 Write property test for booking input validation
    - **Property 2: Booking input validation**
    - **Validates: Requirements 6.2, 6.3, 6.6, 6.7**
  - [x]* 2.4 Write property test for slot expansion
    - **Property 3: Slot expansion**
    - **Validates: Requirements 6.8**
  - [x] 2.5 Implement `shared/percentages.ts`, `outcome.ts`, `features.ts`, `qr.ts` and `prompt.ts`
    - Feature catalog metadata only (id, title, description, icon name, colour)
    - `computeOutcome` with WINNER, TIE and NO_VOTES; `buildVotingUrl`; `buildCrewPrompt` without credentials
    - _Requirements: 8.4, 8.5, 8.7, 9.5, 9.6, 13.1, 13.3, 13.4, 13.8, 15.10_
  - [x]* 2.6 Write property test for voting URL round trip
    - **Property 9: Voting URL round trip**
    - **Validates: Requirements 8.4, 8.5**
  - [x]* 2.7 Write property test for percentage calculation
    - **Property 10: Percentage calculation**
    - **Validates: Requirements 9.5, 9.6**
  - [x]* 2.8 Write property test for outcome computation
    - **Property 14: Outcome computation**
    - **Validates: Requirements 13.1, 13.3, 13.4, 13.8**
  - [x]* 2.9 Write property test for duration validation
    - **Property 17: Duration validation**
    - **Validates: Requirements 15.1, 15.3**
  - [x]* 2.10 Write property test for Crew prompt contents
    - **Property 18: Crew prompt contents**
    - **Validates: Requirements 15.10**

- [x] 3. Checkpoint - Shared modules
  - Ensure all tests pass, ask the user if questions arise.

- [x] 4. Implement the design system and application shell
  - [x] 4.1 Implement design tokens, fonts, logo and shadcn/ui components
    - Tailwind theme with the specified palette, 8px spacing, radii, shadows, focus rings, tabular numerals, reduced-motion handling
    - Custom BookSpace logo component; Button, Dialog, Sheet, Skeleton, Toast, Input, Select, Card components
    - _Requirements: 2.1, 2.2, 2.3, 2.5, 2.6, 2.7, 2.8_
  - [x] 4.2 Implement routing and `AppShell`
    - Routes /, /voting, /vote, /admin, /booking/:id and a not-found page
    - Sticky header with logo, Home and Feature Voting tabs with active highlight, My Bookings button; admin excluded from navigation
    - Page transitions; hide navigation in Presentation_Mode
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.7, 3.8_
  - [x] 4.3 Add locally stored room photographs and a fallback image
    - Six distinct licensed images under `src/assets/rooms/` with a licence note, plus `fallback-room.jpg`
    - _Requirements: 5.9, 5.11_

- [x] 5. Implement the home page
  - [x] 5.1 Implement hero and voting banner
    - Required headings, supporting text, hero photograph with AA contrast, "Vote for a Feature" button navigating to /voting
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_
  - [x] 5.2 Implement `BookingFilters`
    - Date, start time, duration, attendees, Find Rooms; no keyword field; past and out-of-hours options disabled with explanation
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_
  - [x] 5.3 Implement `RoomGrid` and `RoomCard`
    - Six cards in 3/2/1 columns with photograph, name, location, capacity, amenities, availability status and Book Now; image fallback; loading skeletons
    - _Requirements: 5.6, 5.7, 5.8, 5.9, 2.7_

- [x] 6. Implement the AWS backend
  - [x] 6.1 Define Cognito auth
    - User pool with `Admin` group, self-sign-up disabled, identity pool with guest access
    - _Requirements: 14.5, 14.6, 16.7_
  - [x] 6.2 Define the data layer and tables
    - Custom queries, mutations and subscription in `amplify/data/resource.ts`
    - CDK tables with the keys and GSIs from the design (Room, Booking, BookingSlot, VotingSession, Vote, FinalizedVotingResult, Idempotency), PITR and exported physical names
    - Deny public direct writes to counters, votes and results
    - _Requirements: 12.8, 12.9, 16.1, 16.2, 16.3, 16.4, 16.5, 16.7, 19.4_
  - [x] 6.3 Implement the Booking Lambda
    - `listRooms`, `getRoomAvailability`, `createBooking` with transactional slot reservation and idempotency, `getMyBookings`, `getBookingConfirmation`
    - Derive owner identity from the auth context; return availability without private fields; log without PII
    - _Requirements: 5.6, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 6.9, 6.10, 6.11, 6.12, 7.1, 7.2, 7.3, 7.4, 7.5, 16.6_
  - [x]* 6.4 Write property test for availability and capacity filtering
    - **Property 4: Availability and capacity filtering**
    - **Validates: Requirements 5.6**
  - [x]* 6.5 Write property test for atomic and exclusive booking reservation
    - Use an in-memory store modelling transaction and conditional-put semantics
    - **Property 5: Booking reservation is atomic and exclusive**
    - **Validates: Requirements 6.9, 6.10, 6.11**
  - [x]* 6.6 Write property test for booking submission idempotence
    - **Property 6: Booking submission idempotence**
    - **Validates: Requirements 6.12**
  - [x]* 6.7 Write property test for booking ownership isolation
    - **Property 7: Booking ownership isolation**
    - **Validates: Requirements 7.1, 7.2, 7.3, 7.5**
  - [x]* 6.8 Write property test for availability privacy
    - **Property 8: Availability responses are private**
    - **Validates: Requirements 7.4**
  - [x] 6.9 Implement the Voting Lambda
    - `createVotingSession` (demo-001 with three candidates, zero votes), `startVoting`, `closeVoting`, `getActiveVotingSession`, `getVotingResults`, `listVotingSessions`, `submitVote`
    - Server-time window checks, HMAC voter hash, transactional vote write, aggregate returned from mutations for subscription publishing
    - Admin operations verify the `Admin` group claim in code
    - _Requirements: 11.5, 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7, 14.3, 14.4, 15.1, 15.2, 15.3, 15.8, 16.2_
  - [x]* 6.10 Write property test for vote acceptance rule
    - **Property 11: Vote acceptance rule**
    - **Validates: Requirements 12.1, 12.2, 12.3**
  - [x]* 6.11 Write property test for one vote per voter
    - **Property 12: One vote per voter**
    - **Validates: Requirements 12.4**
  - [x]* 6.12 Write property test for counter consistency
    - **Property 13: Counter consistency**
    - **Validates: Requirements 12.5**
  - [x] 6.13 Implement the Finalizer Lambda and schedule
    - `finalizeVoting` and `getFinalizedVotingResult`; conditional write of the Finalized_Result; EventBridge one-minute schedule finalizing expired sessions via the `status-endTime` index
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5, 13.6, 13.7, 13.8, 16.2_
  - [x]* 6.14 Write property test for finalization idempotence and immutability
    - **Property 15: Finalization is idempotent and immutable**
    - **Validates: Requirements 13.5, 13.6, 13.7**
  - [x]* 6.15 Write property test for administrative authorization
    - **Property 16: Administrative authorization**
    - **Validates: Requirements 14.3, 14.4**

- [x] 7. Checkpoint - Backend
  - Ensure all tests pass, run typecheck on the Amplify backend, ask the user if questions arise.

- [x] 8. Implement the booking experience
  - [x] 8.1 Implement `BookingModal`
    - React Hook Form with the shared Zod schema, idempotency key per open, disabled submit while pending, error display with values preserved, success view with Booking_Reference
    - _Requirements: 6.1, 6.2, 6.13, 6.14, 6.15_
  - [x] 8.2 Implement My Bookings drawer and booking confirmation page
    - Owner-scoped list, empty state, protected /booking/:id with not-found handling
    - _Requirements: 3.5, 7.1, 7.2, 7.3, 7.6_
  - [x] 8.3 Write component tests for the booking flow
    - Six rooms displayed, capacity and availability filtering, valid booking, invalid input, overlap error, empty My Bookings
    - _Requirements: 5.6, 5.7, 5.8, 6.1, 6.13, 6.15, 7.6_

- [x] 9. Implement feature voting
  - [x] 9.1 Implement `useLiveResults`
    - AppSync subscription, refetch on reconnect, polling every 5 seconds or less while disconnected, server clock offset for countdown
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.13_
  - [x] 9.2 Implement the presenter dashboard
    - Two-column layout, `QrPanel` (at least 280px, quiet zone, origin-based URL, copy link), animated `VoteBar`s, live indicator, total, countdown, leading indicator, all six display states, presentation mode with Fullscreen API and failure handling
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8, 8.9, 8.10, 8.11, 9.5, 9.6, 9.7, 9.8, 9.9, 9.10, 9.11, 9.12_
  - [x] 9.3 Implement `WinnerAnnouncement`
    - Winner text, icon, votes, percentage, ranking, subtle celebration with reduced-motion support, separate Voting Winner, Implemented Feature and Deployed Feature states with no public deployment triggers
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5_
  - [x] 9.4 Implement the mobile voting page
    - Session validation states, large selectable cards, disabled Submit Vote until selection, confirmation screen, previous-vote restore, duplicate and network-error handling with safe retry, localStorage voter id
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.8, 11.9, 11.10_
  - [x] 9.5 Write component tests for voting views
    - One test per display state, QR URL, vote submission, duplicate, closed, invalid session, Fullscreen failure, mobile viewport
    - _Requirements: 8.3, 9.7, 9.8, 9.9, 9.10, 9.11, 9.12, 10.1, 11.3, 11.4, 11.6, 11.7, 11.8_

- [x] 10. Implement the administrator dashboard
  - [x] 10.1 Implement Cognito sign-in and `RequireAdmin`
    - Authenticator-based sign-in, access-denied view for non-admins, no public sign-up
    - _Requirements: 14.1, 14.2, 14.5, 14.6_
  - [x] 10.2 Implement session management
    - Name, duration presets and custom duration, create, start, stop, finalize, new round, session ID, copy link, QR view
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5_
  - [x] 10.3 Implement live statistics, history and Kiro Crew panel
    - Live stats, previous sessions table, "Ready for Kiro Crew" panel and Copy Kiro Crew prompt button
    - _Requirements: 15.6, 15.7, 15.9, 15.10_
  - [x] 10.4 Write component tests for the administrator dashboard
    - Non-admin denial, session creation, Crew panel visible only after valid Winner, prompt content
    - _Requirements: 14.2, 15.1, 15.9, 15.10_

- [x] 11. Checkpoint - Application features
  - Ensure all tests pass, ask the user if questions arise.

- [x] 12. Implement Kiro Crew and operations scripts
  - [x] 12.1 Implement `scripts/get-winner.mjs`
    - AWS SDK v3 with default credential chain, strongly consistent `GetItem`, explicit session ID, optional `--latest` via the `entity-finalizedAt` index, catalog and consistency validation, JSON output and non-zero exit codes, clear missing-credentials message
    - _Requirements: 17.1, 17.2, 17.3, 17.4, 17.5, 17.6, 17.7_
  - [x]* 12.2 Write property test for winner result validation
    - **Property 19: Winner result validation**
    - **Validates: Requirements 17.2, 17.3, 17.5**
  - [x] 12.3 Implement `scripts/check-deployment.mjs`
    - Amplify SDK job lookup for app and branch, optional commit filter, wait with configurable timeout, status, commit ID and URL output, non-zero on failure or timeout
    - _Requirements: 20.1, 20.2, 20.3, 20.4_
  - [x]* 12.4 Write property test for deployment job selection
    - **Property 20: Deployment job selection**
    - **Validates: Requirements 20.2, 20.4**
  - [x] 12.5 Implement `scripts/verify-production.mjs`
    - Read-only HTTP checks of home, room data, /voting and /vote routes; optional feature-specific checks; never writes
    - _Requirements: 20.5, 20.6, 20.7_
  - [x] 12.6 Implement `scripts/seed-rooms.mjs`
    - Idempotent `PutItem` of the six rooms with deterministic ids; local-mode fixtures isolated by table prefix; no production fake votes
    - _Requirements: 5.10, 22.1, 22.2, 22.3_
  - [x]* 12.7 Write property test for room seeding idempotence
    - **Property 21: Room seeding idempotence**
    - **Validates: Requirements 22.1**
  - [x] 12.8 Implement `scripts/discover-config.mjs`
    - Resolve app URL and physical Finalized_Results_Table name from CloudFormation or Amplify outputs without hardcoded IDs
    - _Requirements: 19.3, 19.4_
  - [x] 12.9 Write script unit tests with mocked AWS clients
    - get-winner: valid winner, open session, unknown feature, tie, inconsistent data, missing credentials, `ConsistentRead` set; check-deployment and verify-production with mocks
    - _Requirements: 17.1, 17.3, 17.4, 20.1, 20.3, 20.5, 20.6_

- [x] 13. Configure deployment and IAM
  - [x] 13.1 Create `amplify.yml` and the SPA rewrite configuration
    - `npm ci`, backend pipeline deploy, `amplify_outputs.json` generation, Vite build to `dist`, caching, rewrite rule that excludes static assets
    - _Requirements: 3.6, 19.1, 19.2_
  - [x] 13.2 Create IAM policy templates
    - Kiro Crew read-only policy (table `GetItem`/`Query`, index, Amplify `GetJob`/`ListJobs`/`GetBranch`/`GetApp`) with resource ARN placeholders, plus sandbox and Amplify service-role guidance
    - _Requirements: 17.7, 21.1, 21.2_

- [x] 14. Write steering and documentation
  - [x] 14.1 Create steering documents and `AGENTS.md`
    - `.kiro/steering/product.md`, `tech.md`, `structure.md`, `development-rules.md`, root `AGENTS.md`, with the 12-step agent workflow and the explicit load-instructions note for Kiro Crew
    - _Requirements: 18.1, 18.2, 18.4, 18.5_
  - [x] 14.2 Create `docs/FEATURE_CATALOG.md`
    - Specifications only for FAVOURITE, DARK_MODE and SHARE, no implementation code
    - _Requirements: 18.3_
  - [x] 14.3 Create the remaining documentation
    - `README.md` (Mermaid architecture), `docs/DEPLOYMENT.md`, `KIRO_CREW_SETUP.md`, `KIRO_CREW_PROMPTS.md`, `DEMO_RUNBOOK.md`, `SECURITY.md`, including the guest-voting limitation and test-tier separation
    - _Requirements: 11.11, 19.5, 21.2, 21.4, 23.2, 24.1, 24.2, 24.3, 24.4, 24.5_

- [x] 15. Add end-to-end, smoke and integration tests
  - [x] 15.1 Add smoke scans
    - Fail if candidate feature controls exist in the initial UI, if credentials appear in source or the built bundle, or if VITE_ variables hold sensitive values
    - _Requirements: 1.5, 8.8, 10.5, 21.5, 23.3, 23.4_
  - [x] 15.2 Add Playwright tests
    - Every route resolves on direct load and refresh, responsive layouts at 375, 768, 1366 and 1920 widths, axe checks, mobile voting flow with a mocked API
    - _Requirements: 2.4, 2.6, 3.1, 23.5_
  - [x]* 15.3 Add AWS-sandbox integration tests
    - Admin authorization, real transactions, concurrent booking, subscription events, scheduled finalization, no public access to votes and results
    - _Requirements: 9.2, 12.7, 12.8, 12.9, 13.2, 14.3, 14.4, 23.2_

- [x] 16. Verify and report
  - [x] 16.1 Run lint, typecheck, unit and property tests, production build and available Playwright tests
    - Fix failures; record exact results
    - _Requirements: 23.1_
  - [x] 16.2 Review and refine the visual design at 375, 768, 1366 and 1920 widths
    - Fix overflow, missing images, broken routes and non-functional controls
    - _Requirements: 2.4_
  - [x] 16.3 Produce the completion report
    - Files, structure, features, AWS resources defined, tests run and results, deployment readiness, environment variables, remaining manual AWS setup, next commands, unverified items; no claim of deployment or passing tests that did not occur
    - _Requirements: 19.5, 24.6_

## Notes

- Tasks marked with `*` are optional (property tests and AWS-sandbox integration tests). Integration tests need an Amplify sandbox and are not part of `npm run test`.
- Each property test references its design property and the requirements it validates.
- Do not deploy, push or create billable resources unless the user explicitly authorizes it.

## Task Dependency Graph

```json
{
"waves": [
  { "id": 0, "tasks": ["1.1"] },
  { "id": 1, "tasks": ["1.2"] },
  { "id": 2, "tasks": ["2.1", "2.5", "4.1", "4.3", "14.2"] },
  { "id": 3, "tasks": ["2.2", "2.3", "2.4", "2.6", "2.7", "2.8", "2.9", "2.10", "4.2", "6.1", "6.2"] },
  { "id": 4, "tasks": ["3", "5.1", "5.2", "5.3", "6.3", "6.9", "6.13", "12.1", "12.3", "12.5", "12.6", "12.8", "13.2"] },
  { "id": 5, "tasks": ["6.4", "6.5", "6.6", "6.7", "6.8", "6.10", "6.11", "6.12", "6.14", "6.15", "8.1", "9.1", "9.4", "10.1", "12.2", "12.4", "12.7", "12.9", "13.1", "14.1"] },
  { "id": 6, "tasks": ["7", "8.2", "9.2", "10.2"] },
  { "id": 7, "tasks": ["8.3", "9.3", "9.5", "10.3"] },
  { "id": 8, "tasks": ["10.4"] },
  { "id": 9, "tasks": ["11"] },
  { "id": 10, "tasks": ["14.3", "15.1", "15.2", "15.3"] },
  { "id": 11, "tasks": ["16.1"] },
  { "id": 12, "tasks": ["16.2"] },
  { "id": 13, "tasks": ["16.3"] }
]
}
```
