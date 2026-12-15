# Design Document

## Overview

BookSpace is a React + TypeScript single-page application hosted on AWS Amplify Hosting, backed by an Amplify Gen 2 serverless backend in ap-southeast-1. It covers two workflows: meeting room booking and live audience feature voting. A finalized winner is stored in a dedicated DynamoDB table that an external Kiro Crew agent reads with read-only credentials.

### Key decisions

| Decision | Choice | Reason |
|---|---|---|
| Backend framework | Amplify Gen 2 (`defineBackend`, `defineData`, `defineAuth`, `defineFunction`) | Required by brief; git-based branch environments isolate sandbox and production. |
| Business writes | Lambda functions using AWS SDK v3 `TransactWriteItems` | Amplify Data auto-generated mutations cannot express multi-item transactions. Raw tables are not writable by clients. |
| API | AppSync custom queries and mutations (`a.query`, `a.mutation`) bound to Lambda handlers, plus a `onVotingResultsChanged` subscription | Required for authorization per operation and for explicit subscription payloads. |
| Subscription trigger | `submitVote`/`finalizeVoting` return the aggregate type and the subscription is bound to those mutations with `a.subscription().for(...)` | DynamoDB writes do not emit AppSync events, so the mutation response carries the data. |
| Public access | Cognito Identity Pool guest role (`allow.guest()`) for voting and booking, user pool group `Admin` for administration | No accounts for audience. Guest identity ID gives a server-verified Owner_Identity. |
| Finalized results | Separate table `FinalizedVotingResult`, defined with CDK in `backend.ts`, not exposed through Amplify Data models | Kiro Crew gets read-only IAM on one table. Public clients have no direct path to it. |
| Scheduled finalization | EventBridge schedule (1 minute) invoking the Finalizer Lambda | Sessions finalize with no admin browser open. Finalization is idempotent, so overlap with manual calls is safe. |
| Shared logic | Pure TypeScript modules in `shared/` imported by frontend, Lambdas and scripts | One source of truth for validation, slot math, percentages, outcome computation and the feature catalog. |
| Feature catalog | Constant `FEATURE_CATALOG` in `shared/features.ts` (id, title, description, icon, colour), plus `docs/FEATURE_CATALOG.md` for specifications | Metadata only. No candidate functionality exists in the initial build. |
| Testing | Vitest + React Testing Library, fast-check for properties, Playwright for e2e | Matches the brief. Properties run against in-memory fakes of the conditional-write semantics. |

### Out of scope for the initial build

Candidate features (Favourite, Dark Mode, Share) are not implemented. No cloud resources are deployed during the initial build.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    SPA[React SPA]
    Phone[Mobile /vote]
  end
  subgraph Amplify[AWS Amplify Gen 2 - ap-southeast-1]
    Host[Amplify Hosting + SPA rewrite]
    Cog[Cognito User Pool + Identity Pool]
    API[AppSync GraphQL API]
    LB[Booking Lambda]
    LV[Voting Lambda]
    LF[Finalizer Lambda]
    EB[EventBridge 1-min schedule]
    T1[(Room)]
    T2[(Booking)]
    T3[(BookingSlot)]
    T4[(VotingSession)]
    T5[(Vote)]
    T6[(FinalizedVotingResult)]
    CW[CloudWatch Logs]
  end
  Crew[Kiro Crew - local repo]
  GH[GitHub main]
  SPA --> Host
  Phone --> Host
  SPA -->|guest or Admin JWT| API
  Phone -->|guest| API
  API --> LB --> T1 & T2 & T3
  API --> LV --> T4 & T5 & T6
  API --> LF --> T4 & T6
  EB --> LF
  LB & LV & LF --> CW
  API -. subscription .-> SPA
  Crew -->|read-only GetItem/Query| T6
  Crew -->|git push| GH -->|webhook| Host
  Crew -->|amplify:GetJob/ListJobs| Host
```

### Demo sequence

```mermaid
sequenceDiagram
  participant A as Admin
  participant D as /voting
  participant P as Phone /vote
  participant API as AppSync+Lambda
  participant DB as DynamoDB
  participant C as Kiro Crew
  A->>API: createVotingSession, startVoting
  D->>API: getActiveVotingSession, subscribe
  P->>API: submitVote
  API->>DB: TransactWrite(vote, counters, session check)
  API-->>D: subscription event with aggregate
  A->>API: finalizeVoting
  API->>DB: conditional put FinalizedVotingResult
  C->>DB: GetItem (ConsistentRead) via npm run get-winner
  C->>C: implement, test, build, push
  C->>API: npm run check-deployment / verify-production
```

### Repository layout

```
amplify/            backend.ts, auth/, data/resource.ts, functions/{booking,voting,finalizer}/, tables.ts
shared/             schemas.ts, time.ts, slots.ts, percentages.ts, outcome.ts, features.ts, qr.ts, prompt.ts
src/                app/ (router, layout), components/ui (shadcn), features/{booking,voting,admin}, assets/rooms, lib/
scripts/            get-winner.mjs, check-deployment.mjs, verify-production.mjs, seed-rooms.mjs, discover-config.mjs, lib/
tests/              unit/, property/, integration/ (AWS sandbox only), e2e/
docs/               DEPLOYMENT, KIRO_CREW_SETUP, KIRO_CREW_PROMPTS, DEMO_RUNBOOK, FEATURE_CATALOG, SECURITY
.kiro/steering/     product.md, tech.md, structure.md, development-rules.md
AGENTS.md amplify.yml .env.example
```

## Components and Interfaces

### Frontend

| Component | Responsibility | Requirements |
|---|---|---|
| `AppShell` | Sticky header, logo, tabs (`NavLink` active styling), My Bookings button, page transitions, Presentation_Mode chrome hiding | 2, 3 |
| `HomePage` with `Hero`, `BookingFilters`, `RoomGrid`, `RoomCard`, `VoteBanner` | Filter form (React Hook Form + Zod), availability query, six cards, fallback image | 4, 5 |
| `BookingModal` | Form, `Idempotency-Key` per open, success view with reference | 6 |
| `MyBookingsDrawer`, `BookingConfirmationPage` | Owner-scoped lists and detail | 3, 7 |
| `VotingDashboardPage` with `QrPanel`, `ResultsPanel`, `VoteBar`, `WinnerAnnouncement`, `PresentationToggle` | Live state machine and rendering | 8, 9, 10 |
| `useLiveResults(sessionId)` | Subscription + refetch on reconnect + 5 s poll fallback | 9 |
| `MobileVotePage` | Mobile voting, voter id from localStorage, state mapping | 11 |
| `AdminPage` with `RequireAdmin`, `SessionForm`, `SessionControls`, `LiveStats`, `SessionHistory`, `CrewPanel` | Cognito Authenticator, group check, controls | 14, 15 |
| `lib/voterId.ts` | `crypto.randomUUID()` persisted in localStorage | 11.10 |
| `lib/api.ts` | Typed Amplify Data client wrapper with error mapping | 6, 11, 12 |

Display state machine for `/voting`:

```mermaid
stateDiagram-v2
  [*] --> NoSession
  NoSession --> Scheduled: session created with future start
  NoSession --> Open: session started
  Scheduled --> Open: server start time reached
  Open --> Closed: closeVoting or end time
  Closed --> Winner: finalized with unique max
  Closed --> Tie: finalized with shared max
  Closed --> NoVotes: finalized with zero votes
```

The frontend only derives the view from `status`, server timestamps and the finalized outcome. Countdown uses server `endTime` minus a measured clock offset and is display-only.

### Backend operations

| Operation | Type | Auth | Handler | Req. |
|---|---|---|---|---|
| `listRooms` | query | guest, user | Data model read (Room) | 5, 16 |
| `getRoomAvailability(date, startTime, durationMin, attendees)` | query | guest, user | Booking Lambda; returns `{roomId, available, reason}` only | 5.6, 7.4 |
| `createBooking(input, idempotencyKey)` | mutation | guest, user | Booking Lambda | 6 |
| `getMyBookings` | query | guest, user | Booking Lambda, filtered by `ownerIdentity` from `event.identity` | 7 |
| `getBookingConfirmation(id)` | query | guest, user | Booking Lambda, owner check | 7 |
| `getActiveVotingSession` | query | guest, user | Voting Lambda | 9 |
| `getVotingResults(sessionId)` | query | guest, user | Voting Lambda; returns Aggregate_Results | 9, 12 |
| `submitVote(sessionId, featureId, voterId)` | mutation | guest, user | Voting Lambda; returns aggregate plus caller's vote | 11, 12 |
| `onVotingResultsChanged(sessionId)` | subscription | guest, user | Bound to `submitVote`, `closeVoting`, `finalizeVoting`, `startVoting` | 9, 12.7 |
| `createVotingSession`, `startVoting`, `closeVoting`, `finalizeVoting` | mutation | group `Admin` | Voting/Finalizer Lambda, re-checks group claim in code | 14, 15 |
| `listVotingSessions` | query | group `Admin` | Voting Lambda, GSI query | 15.7 |
| `getFinalizedVotingResult(sessionId)` | query | guest, user | Reads Finalized_Results_Table | 10, 16 |

Aggregate type (`VotingAggregate`): `sessionId, sessionName, status, startTime, endTime, serverNow, totalVotes, counts{FAVOURITE,DARK_MODE,SHARE}, outcome?, winningFeatureId?`. It never contains voter identifiers.

### Shared pure modules

- `time.ts`: `toKualaLumpur`, `isInPast(now, start)`, `withinOperatingHours(start, durationMin)`, `startTimeOptions(date, now)`.
- `slots.ts`: `expandSlots(start, durationMin) -> string[]` of ISO 30-minute slot starts.
- `schemas.ts`: Zod `bookingInputSchema(room, now)`, `voteInputSchema`, `sessionInputSchema`.
- `percentages.ts`: `percentages(counts) -> Record<FeatureId, number>`.
- `outcome.ts`: `computeOutcome(counts) -> {status: 'WINNER'|'TIE'|'NO_VOTES', winner?, tied?}`.
- `qr.ts`: `buildVotingUrl(origin, sessionId)`.
- `prompt.ts`: `buildCrewPrompt(sessionId)`.
- `features.ts`: the approved catalog and `isFeatureId`.

### Booking write path

1. Validate input with `bookingInputSchema` against the Room read from DynamoDB and server time.
2. Compute slots with `expandSlots`.
3. `TransactWriteItems`: `Put Booking` (condition `attribute_not_exists(PK)`), one `Put BookingSlot` per slot (condition `attribute_not_exists(PK)`), and an idempotency item `Put` keyed by `ownerIdentity#idempotencyKey` pointing to the booking id.
4. On `TransactionCanceledException` with a conditional failure on a slot, return `SLOT_TAKEN`. If the idempotency item already exists, return the original booking.
5. Max slots per booking is 4 (120 minutes), well under the 100-item transaction limit.

### Vote write path

`TransactWriteItems` with two items:
1. `Put Vote` keyed by `sessionId` and `voterIdentifierHash` with `attribute_not_exists(sessionId)`.
2. `Update VotingSession` with `ADD totalVotes :1, <featureCounter> :1, version :1` and condition `#status = :open AND startTime <= :now AND endTime > :now`. The update carries the session check, so no separate `ConditionCheck` item is needed. Counters use `ADD`, so no version comparison is required.

On cancellation, the handler runs a `GetItem` on the Vote and session to return a specific reason (`DUPLICATE`, `NOT_OPEN`, `NOT_STARTED`, `EXPIRED`). After success it returns the updated aggregate, which AppSync publishes.

### Finalization write path

1. `UpdateItem` VotingSession to `CLOSED` if still `OPEN` (condition `status IN (OPEN, CLOSED)`), so no further votes are accepted.
2. Read the session with `ConsistentRead`.
3. `computeOutcome(counts)`, build the Finalized_Result.
4. `PutItem` to `FinalizedVotingResult` with `attribute_not_exists(sessionId)`. If the condition fails, read and return the existing record.
5. `UpdateItem` VotingSession to `FINALIZED` with the winner fields, condition `status <> FINALIZED`.

The scheduled Finalizer queries the session GSI `status-endTime` for `OPEN` sessions with `endTime <= now` and runs the same path.

## Data Models

DynamoDB tables (on-demand billing, PITR enabled, deletion protection in production). Physical names are generated by Amplify and exported through `amplify_outputs.json` custom outputs and CloudFormation outputs.

| Table | PK | SK | GSIs | Access patterns |
|---|---|---|---|---|
| Room | `id` | | | List six rooms by `Query` on a constant partition via GSI `active-name` (`active` as PK) |
| Booking | `id` | | `owner-createdAt` (`ownerIdentity`, `createdAt`); `reference` (`bookingReference`) | My Bookings, confirmation, reference lookup |
| BookingSlot | `roomId` | `slotStartTime` | | Availability: `Query` by room and slot range; atomic uniqueness |
| VotingSession | `sessionId` | | `status-endTime` (`status`, `endTime`); `all-createdAt` (`entity`="SESSION", `createdAt`) | Active session, expiry sweep, history |
| Vote | `sessionId` | `voterIdentifierHash` | | Uniqueness and "my vote" lookup. No public read |
| FinalizedVotingResult | `sessionId` | | `entity-finalizedAt` (`entity`="RESULT", `finalizedAt`) | `get-winner <id>` and `--latest` |
| Idempotency | `key` | | TTL attribute `expiresAt` | Duplicate submission handling |

Room: `id, name, description, location, capacity, amenities[], imageUrl, active, createdAt, updatedAt`.

Booking: `id, bookingReference, roomId, meetingTitle, customerName, customerEmail, ownerIdentity, startTime, endTime, attendees, status, createdAt, updatedAt`. `bookingReference` format `BS-` plus 8 characters from an unambiguous alphabet, checked for uniqueness by a conditional put on a reference item.

BookingSlot: `roomId, slotStartTime, bookingId`.

VotingSession: `sessionId, sessionName, status, startTime, endTime, durationMinutes, totalVotes, favouriteVotes, darkModeVotes, shareVotes, winningFeatureId, winningFeatureName, winningVotes, winningPercentage, finalizedAt, createdAt, updatedAt, version`.

Vote: `sessionId, voterIdentifierHash (HMAC-SHA256 of voter id with a server secret), featureId, createdAt`.

FinalizedVotingResult: `sessionId, status (WINNER|TIE|NO_VOTES), totalVotes, results{FAVOURITE,DARK_MODE,SHARE}, winningFeatureId, winningFeatureName, winningVotes, winningPercentage, finalizedAt, entity`.

Seeding writes rooms with deterministic ids (`ocean-room`, `forest-room`, ...) using `PutItem` so repeated runs are idempotent.

### Authorization matrix

| Resource | Guest | Signed-in user | Admin | Kiro Crew profile |
|---|---|---|---|---|
| Room read | yes | yes | yes | no |
| Availability, create booking, my bookings | yes (own) | yes (own) | yes | no |
| Vote table, raw counters | none | none | none via API | no |
| Aggregate results, subscription | yes | yes | yes | no |
| Session admin mutations | no | no | yes | no |
| FinalizedVotingResult | read via API only | read via API only | yes | `GetItem`, `Query` on table and index |

Lambda roles are scoped per function to the tables and actions listed in the write paths above.

### Amplify Hosting

`amplify.yml` backend phase runs `npm ci` and `npx ampx pipeline-deploy --branch $AWS_BRANCH --app-id $AWS_APP_ID`. Frontend phase runs `npm run build`, with `baseDirectory: dist` and `node_modules` and `.npm` cached. The SPA rewrite rule is `</^[^.]+$|\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json|webp|avif|webmanifest)$)([^.]+$)/>` to `/index.html` with status 200, committed in `amplify-rewrites.json` and documented for console or CLI application.

## Error Handling

| Condition | Source | Handling |
|---|---|---|
| Validation failure | Zod (client and Lambda) | Field-level messages in UI; Lambda returns `VALIDATION_ERROR` with field paths |
| Slot conflict | Transaction cancellation | `SLOT_TAKEN`; UI keeps form values and shows alternative message |
| Duplicate submission | Idempotency item or Vote condition | Return original booking or the existing vote |
| Vote rejected | Session condition | Specific codes: `NOT_FOUND`, `NOT_STARTED`, `EXPIRED`, `CLOSED`, `INVALID_FEATURE`, `DUPLICATE` |
| Not owner | Ownership check | Same `NOT_FOUND` as a missing booking |
| Unauthorized admin call | Group claim missing | `UNAUTHORIZED`; logged without PII |
| Subscription drop | Client | `useLiveResults` polls every 5 s, refetches on reconnect |
| Network failure | Client | Retry button; the same idempotency key or voter id keeps retry safe |
| Image 404 | `<img onError>` | Swap to `fallback-room.jpg` |
| Fullscreen rejected | Browser | Toast message; page continues |
| `get-winner` failure | Script | Non-zero exit, JSON with `implementationReady:false` and a `reason` code; credential errors print the remediation steps |
| `check-deployment` timeout | Script | Exit code 2; failure exit code 1 |
| Transient DynamoDB throttling | Lambda | SDK retries with exponential backoff |

## Testing Strategy

Test layers:

- **Property tests** (Vitest + fast-check, minimum 100 runs each) for the pure shared modules and for in-memory fakes that replicate DynamoDB conditional-write and transaction semantics. Each test is tagged `Feature: bookspace, Property N: <title>`.
- **Unit and component tests** (Vitest + React Testing Library) for UI rendering, copy text, routing, state-to-view mapping, and for scripts with a mocked AWS SDK (`aws-sdk-client-mock`).
- **Integration tests** (`npm run test:integration`, requires an Amplify sandbox) for authorization, real DynamoDB transactions, subscriptions and scheduled finalization. They are excluded from `npm run test`.
- **End-to-end tests** (Playwright) against `vite preview` with a mocked API layer for route resolution, responsive layouts at 375, 768, 1366 and 1920 widths, and mobile voting flows.
- **Smoke checks**: lint, typecheck, build, bundle scan for `AKIA`/`aws_secret`, source scan that fails if Heart, Moon or Share2 controls appear outside the voting catalog, IAM policy lint for write actions.
- **Accessibility**: axe checks in Playwright on each route.

Property testing library: fast-check, 100+ iterations per property, one test per property below.

## Correctness Properties

*A property is a characteristic that must hold for all valid executions of the system. Properties connect human-readable requirements to machine-verifiable guarantees.*

### Property 1: Booking window validity

*For any* current time, start time and duration, the booking window is valid if and only if the start is not before the current Asia/Kuala_Lumpur time, the start is on a 30-minute boundary, the duration is one of 30, 60, 90 or 120 minutes, and the end is no later than 8:00 PM.

**Validates: Requirements 5.2, 5.4, 5.5, 6.4, 6.5**

### Property 2: Booking input validation

*For any* booking input and room, the booking validator accepts the input if and only if attendees are between 1 and the room capacity, the email is syntactically valid, name and title are non-empty within length limits, and the window is valid. The same validator result is produced by the frontend schema and the backend handler.

**Validates: Requirements 6.2, 6.3, 6.6, 6.7**

### Property 3: Slot expansion

*For any* valid start time and duration, `expandSlots` returns `duration / 30` distinct, strictly increasing 30-minute slots that begin at the start time and end exactly at the booking end time.

**Validates: Requirements 6.8**

### Property 4: Availability and capacity filtering

*For any* set of rooms, reserved slots, requested window and attendee count, a room is reported available if and only if its capacity is at least the attendee count and none of the requested slots are reserved for that room.

**Validates: Requirements 5.6**

### Property 5: Booking reservation is atomic and exclusive

*For any* sequence of booking requests (including interleaved concurrent requests) applied to the transactional store model, no slot is ever held by more than one booking, every accepted booking holds all of its slots, every rejected booking leaves the store unchanged, and among overlapping requests for the same room at most one is accepted.

**Validates: Requirements 6.9, 6.10, 6.11**

### Property 6: Booking submission idempotence

*For any* booking request, submitting it N times with the same idempotency key for the same owner results in exactly one stored booking, one set of reserved slots and the same booking reference returned each time.

**Validates: Requirements 6.12**

### Property 7: Booking ownership isolation

*For any* set of bookings and any caller identity, `getMyBookings` returns exactly the bookings whose owner equals the caller, and `getBookingConfirmation` for a booking not owned by the caller returns the same result as for a nonexistent id. Owner identity from the request body is ignored.

**Validates: Requirements 7.1, 7.2, 7.3, 7.5**

### Property 8: Availability responses are private

*For any* set of bookings, the availability response contains no customer name, customer email, meeting title, owner identity or booking id.

**Validates: Requirements 7.4**

### Property 9: Voting URL round trip

*For any* valid HTTPS origin and session ID, parsing the URL from `buildVotingUrl(origin, sessionId)` yields the same origin, the path `/vote`, and the same session ID in the `session` query parameter, and the URL contains `localhost` only if the origin does.

**Validates: Requirements 8.4, 8.5**

### Property 10: Percentage calculation

*For any* non-negative candidate counts, every percentage is finite and between 0 and 100, all percentages are 0 when the total is 0, and when the total is positive each percentage equals count divided by total rounded to one decimal place and the percentages sum to 100 within 0.15.

**Validates: Requirements 9.5, 9.6**

### Property 11: Vote acceptance rule

*For any* session state, server time and vote request, the vote is accepted if and only if the session exists, its status is OPEN, the start time is not after server time, the end time is after server time, and the feature ID is one of FAVOURITE, DARK_MODE or SHARE.

**Validates: Requirements 12.1, 12.2, 12.3**

### Property 12: One vote per voter

*For any* sequence of vote submissions in an open session, each voter identifier contributes at most one vote, the first accepted choice stands, and later submissions by the same voter are rejected with the existing choice returned.

**Validates: Requirements 12.4**

### Property 13: Counter consistency

*For any* sequence of vote submissions, after every step the session total equals the sum of the three candidate counters, equals the number of stored Vote records, and equals the number of accepted submissions.

**Validates: Requirements 12.5**

### Property 14: Outcome computation

*For any* candidate counts, `computeOutcome` returns NO_VOTES if the total is 0, TIE with exactly the maximal candidates if two or more share the maximum, and otherwise WINNER with the unique maximal candidate, whose votes and percentage are consistent with the counts.

**Validates: Requirements 13.1, 13.3, 13.4, 13.8**

### Property 15: Finalization is idempotent and immutable

*For any* session counts, finalizing the session any number of times returns an identical Finalized_Result, and counter or session changes after the first finalization do not alter the stored result. Results of other sessions are unchanged.

**Validates: Requirements 13.5, 13.6, 13.7**

### Property 16: Administrative authorization

*For any* caller claims and administrative operation, the operation is permitted if and only if the caller is authenticated and the `cognito:groups` claim contains `Admin`.

**Validates: Requirements 14.3, 14.4**

### Property 17: Duration validation

*For any* integer duration in minutes, session creation accepts it if and only if it is at least 1 and at most 60.

**Validates: Requirements 15.1, 15.3**

### Property 18: Crew prompt contents

*For any* valid session ID, the generated prompt contains the session ID and the retrieval instruction, and matches none of the AWS credential patterns (`AKIA[0-9A-Z]{16}`, `ASIA[0-9A-Z]{16}`, 40-character secret-key shaped strings, `aws_secret_access_key`).

**Validates: Requirements 15.10**

### Property 19: Winner result validation

*For any* stored result record, `get-winner` validation reports `implementationReady: true` if and only if the status is finalized as WINNER, the winning feature ID is in the approved catalog, the candidate counts sum to the total, the winner has a strictly greater count than every other candidate, the total is positive, and the winning votes and percentage match the counts. Corrupted, tied, open, zero-vote or unknown-feature records always yield `implementationReady: false` and a non-zero exit code.

**Validates: Requirements 17.2, 17.3, 17.5**

### Property 20: Deployment job selection

*For any* list of Amplify jobs and target commit ID, the deployment check reports success if and only if a job whose commit ID equals the target has status SUCCEED. Older successful jobs for other commits never produce success.

**Validates: Requirements 20.2, 20.4**

### Property 21: Room seeding idempotence

*For any* number of seed runs (at least one) against any initial store state, the Room table contains exactly the six specified rooms with their deterministic identifiers and attributes.

**Validates: Requirements 22.1**

### Requirement coverage by non-property tests

| Requirements | Strategy |
|---|---|
| 1, 18, 19, 21, 24 | Smoke checks: file existence, content checks, `amplify.yml` parse, IAM policy lint |
| 2, 4, 5.1, 5.7-5.11, 8.1-8.3, 8.6-8.7 | Component tests and Playwright viewport snapshots, axe |
| 3 | Component and Playwright route tests, including direct-load of every route |
| 6.1, 6.13-6.15, 7.6 | Component tests with mocked API |
| 8.8, 10.5, 21.5, 22.2 | Source and bundle scans |
| 8.9-8.11 | Component tests with mocked Fullscreen and Clipboard APIs |
| 9.1-9.4, 12.7-12.9, 13.2, 14, 16 | Sandbox integration tests |
| 9.7-9.12, 10.1-10.4 | Component tests, one per display state |
| 11 | Component tests with mocked API and Playwright mobile viewport |
| 15.2, 15.4-15.9 | Component tests; sandbox integration for demo-001 creation |
| 17.1, 17.4, 17.6, 17.7 | Script tests with `aws-sdk-client-mock`; missing-credentials edge case |
| 20.1, 20.3, 20.5-20.7 | Script tests with a mock Amplify client and local HTTP server verifying no write requests |
| 22.3 | Local-mode fixture test confined to a `dev` table prefix |
| 23 | Meta checks in CI scripts |
