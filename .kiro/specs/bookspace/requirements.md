# Requirements Document

## Introduction

BookSpace is a serverless meeting room booking application built to demonstrate AI-assisted development on AWS with Kiro Crew. Users browse and book six meeting rooms. A presenter runs a live feature-voting session, and the audience votes from their phones after scanning a QR code. Results update in real time. After the session is finalized, the backend stores the winning feature in a dedicated results table. An external Kiro Crew agent reads that result with read-only AWS access, implements the winning feature in the Git repository, tests, builds and pushes to GitHub, and AWS Amplify Hosting deploys the change.

The repository is currently empty, so the initial build creates a React, TypeScript, Vite and Amplify Gen 2 project. The initial application must not contain any of the three candidate features (Favourite, Dark Mode, Share) beyond their voting metadata.

Scope boundaries:
- No cloud resources are created or published during the initial build unless the user authorizes it.
- No EC2, Kubernetes, RDS, Amazon Bedrock or paid third-party services are used.
- Default AWS region is ap-southeast-1. Booking timezone is Asia/Kuala_Lumpur.

## Glossary

- **BookSpace_App**: The React single-page web application served by AWS Amplify Hosting.
- **Backend**: The AWS Amplify Gen 2 backend made of AppSync, Lambda functions, DynamoDB tables and Cognito.
- **Booking_Service**: The Lambda-based Backend component that validates and writes bookings and booking slots.
- **Voting_Service**: The Lambda-based Backend component that validates and records votes and manages voting sessions.
- **Finalizer**: The Backend component that finalizes voting sessions, both on administrator request and on a schedule.
- **Room**: A bookable meeting room with id, name, location, capacity, amenities and image.
- **Booking**: A confirmed reservation of one Room for a contiguous set of Slots.
- **Slot**: A 30-minute interval of a Room, identified by roomId and slotStartTime.
- **Operating_Hours**: 8:00 AM to 8:00 PM in Asia/Kuala_Lumpur.
- **Booking_Reference**: A unique human-readable code identifying a Booking.
- **Owner_Identity**: A server-verified identity (Cognito guest identity or signed-in user) that owns a Booking.
- **Voting_Session**: A time-boxed poll with a sessionId, status, start and end time, and vote counters.
- **Session_Status**: One of SCHEDULED, OPEN, CLOSED, FINALIZED.
- **Feature_Candidate**: One of the approved options FAVOURITE, DARK_MODE or SHARE.
- **Feature_Catalog**: The repository document docs/FEATURE_CATALOG.md holding trusted specifications for the three Feature_Candidates.
- **Vote**: A single record of one voter identity choosing one Feature_Candidate in one Voting_Session.
- **Voter_Identifier**: A browser-generated random identifier. Only its hash is stored.
- **Aggregate_Results**: Public vote totals, per-candidate counts and percentages for a Voting_Session, without voter identities.
- **Finalized_Result**: The immutable record of a finalized Voting_Session stored in the Finalized_Results_Table.
- **Finalized_Results_Table**: The dedicated DynamoDB table holding Finalized_Results.
- **Winner**: The single Feature_Candidate with strictly the highest vote count in a finalized session with at least one vote.
- **Administrator**: A Cognito user in the Admin group.
- **Presenter_Dashboard**: The /voting page.
- **Presentation_Mode**: The fullscreen, reduced-navigation display of the Presenter_Dashboard.
- **Mobile_Voting_Page**: The /vote page.
- **Admin_Dashboard**: The /admin page.
- **Crew_Scripts**: The Node scripts get-winner, check-deployment, verify-production and seed:rooms.
- **Kiro_Crew**: The external agent that works on the local Git repository and is not part of BookSpace_App.
- **Amplify_Pipeline**: The AWS Amplify Hosting Git-based build and deploy configured by amplify.yml.
- **Steering_Docs**: Kiro steering files under .kiro/steering plus the root AGENTS.md.

## Requirements

### Requirement 1: Project foundation and tooling

**User Story:** As a developer, I want a correctly initialised project with standard scripts, so that I can develop, test and deploy BookSpace consistently.

#### Acceptance Criteria

1. THE BookSpace_App SHALL be built with React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Lucide React, React Router, Motion, React Hook Form, Zod and qrcode.react.
2. THE Backend SHALL be defined in TypeScript using AWS Amplify Gen 2 with ap-southeast-1 as the default region.
3. THE repository SHALL provide npm scripts named dev, build, lint, typecheck, test, test:e2e, seed:rooms, get-winner, check-deployment and verify-production.
4. THE repository SHALL provide an .env.example file documenting AWS_REGION, AWS_PROFILE, FINALIZED_RESULTS_TABLE, AMPLIFY_APP_ID, AMPLIFY_BRANCH and PUBLIC_APP_URL with placeholder values only.
5. THE BookSpace_App bundle SHALL NOT contain AWS access keys, secret keys or sensitive configuration exposed through VITE_ variables.
6. THE repository SHALL NOT include infrastructure for EC2, Kubernetes, RDS or Amazon Bedrock.

### Requirement 2: Branding and design system

**User Story:** As an audience member, I want a polished, consistent interface, so that the demonstration looks credible.

#### Acceptance Criteria

1. THE BookSpace_App SHALL display the BookSpace logo combining a geometric room icon and the wordmark in the header.
2. THE BookSpace_App SHALL use the specified colour palette, Inter or Plus Jakarta Sans typography, an 8px spacing system, rounded corners between 12px and 20px and a maximum content width of approximately 1280px.
3. THE BookSpace_App SHALL use Lucide icons for all UI icons and SHALL NOT use emojis as primary icons.
4. THE BookSpace_App SHALL render without horizontal overflow at 375px, 768px, 1366x768 and 1920x1080 viewport sizes.
5. WHILE the operating system reports a reduced-motion preference, THE BookSpace_App SHALL disable non-essential animations.
6. THE BookSpace_App SHALL provide visible focus indicators, text contrast meeting WCAG 2.2 AA and accessible names for interactive controls.
7. WHILE data is loading, THE BookSpace_App SHALL display loading skeletons.
8. THE BookSpace_App SHALL use tabular numerals for live vote statistics.

### Requirement 3: Navigation and routing

**User Story:** As a user, I want clear navigation between pages, so that I can move between booking and voting.

#### Acceptance Criteria

1. THE BookSpace_App SHALL provide routes /, /voting, /vote, /admin and /booking/:id.
2. THE BookSpace_App SHALL display a sticky header with the logo on the left, Home and Feature Voting tabs in the centre and a My Bookings button on the right.
3. WHILE a route is active, THE BookSpace_App SHALL visually highlight the matching navigation tab.
4. THE BookSpace_App SHALL NOT list the /admin route in the main navigation.
5. WHEN the user clicks My Bookings, THE BookSpace_App SHALL open a drawer listing bookings owned by the current Owner_Identity.
6. THE Amplify_Pipeline SHALL rewrite non-asset paths to /index.html so that direct navigation and refresh work on every route without affecting static assets.
7. WHEN an unknown path is requested, THE BookSpace_App SHALL display a not-found page with a link to Home.
8. WHILE the Presentation_Mode is active, THE BookSpace_App SHALL hide the main navigation on /voting.

### Requirement 4: Home page and hero

**User Story:** As a visitor, I want an attractive home page, so that I can understand BookSpace and start finding rooms.

#### Acceptance Criteria

1. THE BookSpace_App SHALL display on / the heading "Find your perfect workspace." and the supporting text "From focused discussions to big ideas, discover the right space for your next meeting."
2. THE BookSpace_App SHALL display a workspace photograph in the hero with text contrast meeting WCAG 2.2 AA.
3. THE BookSpace_App SHALL display near the bottom of / a banner with the heading "Help us build what's next.", the description "Vote for the feature you would love to see in BookSpace." and a "Vote for a Feature" button.
4. WHEN the user clicks the "Vote for a Feature" button, THE BookSpace_App SHALL navigate to /voting.
5. THE BookSpace_App SHALL NOT display favourite, share or dark-mode controls.

### Requirement 5: Booking filters and room listing

**User Story:** As a user, I want to filter rooms by date, time, duration and attendees, so that I can find an available room.

#### Acceptance Criteria

1. THE BookSpace_App SHALL display a filter panel with booking date, start time, duration, number of attendees and a Find Rooms button, and SHALL NOT display a room-name keyword search field.
2. THE BookSpace_App SHALL offer start times at 30-minute intervals within Operating_Hours and durations of 30, 60, 90 and 120 minutes.
3. THE BookSpace_App SHALL interpret all dates and times in Asia/Kuala_Lumpur.
4. THE BookSpace_App SHALL prevent selection of a start time earlier than the current Asia/Kuala_Lumpur time.
5. IF the selected start time plus duration exceeds the end of Operating_Hours, THEN THE BookSpace_App SHALL disable that combination and explain why.
6. WHEN the user clicks Find Rooms, THE BookSpace_App SHALL show each Room as available or unavailable for the selected window and SHALL mark Rooms whose capacity is below the attendee count as unavailable.
7. THE BookSpace_App SHALL display six Room cards in a grid of three columns on desktop, two on tablet and one on mobile.
8. THE BookSpace_App SHALL display on each Room card a photograph, name, location, maximum capacity, amenities, availability status and a Book Now button.
9. IF a Room image fails to load, THEN THE BookSpace_App SHALL display a fallback image.
10. THE Backend SHALL seed the rooms Ocean Room (6, Level 12), Forest Room (10, Level 12), Sky Lounge (4, Level 15), Innovation Hub (12, Level 16), Horizon Room (8, Level 15) and Executive Suite (16, Level 18) with the amenities defined in the product brief.
11. THE BookSpace_App SHALL load room photographs from locally stored project assets.

### Requirement 6: Room booking

**User Story:** As a user, I want to book a room, so that I can reserve it for my meeting.

#### Acceptance Criteria

1. WHEN the user clicks Book Now, THE BookSpace_App SHALL open a booking modal showing the room image, room name, capacity, date, start time, end time, attendees, full name, email address and meeting title, with Cancel and Confirm Booking buttons.
2. THE BookSpace_App SHALL validate all booking fields with Zod before submission.
3. THE Booking_Service SHALL validate all booking fields independently of the frontend.
4. IF the booking start is in the past, THEN THE Booking_Service SHALL reject the booking.
5. IF the booking falls outside Operating_Hours, THEN THE Booking_Service SHALL reject the booking.
6. IF the attendee count exceeds the Room capacity, THEN THE Booking_Service SHALL reject the booking.
7. IF the email address is invalid, THEN THE Booking_Service SHALL reject the booking.
8. THE Booking_Service SHALL represent occupancy as 30-minute Slots keyed by roomId and slotStartTime.
9. WHEN a booking is accepted, THE Booking_Service SHALL write the Booking and all its Slots in one DynamoDB transaction with a uniqueness condition on each Slot, so that all Slots are reserved or none are.
10. IF any requested Slot is already reserved, THEN THE Booking_Service SHALL reject the booking with an overlap error and SHALL leave existing bookings unchanged.
11. WHEN two requests for overlapping Slots of the same Room arrive concurrently, THE Booking_Service SHALL accept at most one.
12. THE Booking_Service SHALL treat repeated submissions carrying the same client idempotency token as one booking.
13. WHEN a booking succeeds, THE BookSpace_App SHALL display a success confirmation with a unique Booking_Reference, date, time and room details and allow the user to close the modal.
14. WHILE a booking submission is in progress, THE BookSpace_App SHALL disable the Confirm Booking button.
15. IF a booking submission fails, THEN THE BookSpace_App SHALL display a clear error message and keep the entered values.

### Requirement 7: My Bookings, confirmation and privacy

**User Story:** As a user, I want to see only my own bookings, so that my details stay private.

#### Acceptance Criteria

1. WHEN the caller requests bookings, THE Backend SHALL return only Bookings whose Owner_Identity matches the verified caller identity.
2. WHEN the caller requests a booking confirmation for /booking/:id, THE Backend SHALL return the Booking only if the Owner_Identity matches the caller.
3. IF the caller does not own the requested Booking, THEN THE Backend SHALL return a not-found result without revealing whether the Booking exists.
4. THE Backend SHALL NOT include customer name, customer email, meeting title or Owner_Identity in room availability responses.
5. THE Backend SHALL derive the Owner_Identity from the verified authentication context and SHALL NOT accept it from the client request body.
6. WHEN the My Bookings list is empty, THE BookSpace_App SHALL display an empty state.

### Requirement 8: Presenter voting dashboard layout

**User Story:** As a presenter, I want a large, clear voting dashboard, so that the audience can scan and watch results from a distance.

#### Acceptance Criteria

1. THE Presenter_Dashboard SHALL display the heading "What should we build next?" and the supporting text "Scan the QR code and vote for your favourite feature. Watch the winning idea come to life."
2. THE Presenter_Dashboard SHALL use a two-column desktop layout with a QR panel of about 35% width and a results panel of about 65% width.
3. THE Presenter_Dashboard SHALL display a QR panel containing a scannable QR code of at least 280px on a white background with a quiet zone, the heading "Scan to Vote", mobile instructions, a clickable voting URL and a Copy voting link button.
4. THE Presenter_Dashboard SHALL encode in the QR code the URL window.location.origin plus /vote?session= followed by the active session ID.
5. THE Presenter_Dashboard SHALL NOT hardcode localhost into the production voting URL.
6. THE Presenter_Dashboard SHALL display a live status indicator, total votes, animated progress bars, feature icons, titles, descriptions, vote counts, percentages, a countdown timer and a leading-feature indicator.
7. THE Presenter_Dashboard SHALL define the candidates as Add Favourite Button (Heart, rose), Add Dark Mode (Moon, violet) and Add Share Button (Share2, blue).
8. THE BookSpace_App SHALL NOT implement any Feature_Candidate functionality in the initial build.
9. WHEN the user clicks the presentation mode button, THE Presenter_Dashboard SHALL enter fullscreen using the browser Fullscreen API and reduce navigation.
10. IF the Fullscreen API is unavailable or rejected, THEN THE Presenter_Dashboard SHALL display an informative message and continue to function.
11. WHEN the user clicks Copy voting link, THE Presenter_Dashboard SHALL copy the voting URL and display a success notification.

### Requirement 9: Real-time results and display states

**User Story:** As a presenter, I want results to update live and clearly show the session state, so that the demonstration flows smoothly.

#### Acceptance Criteria

1. THE Presenter_Dashboard SHALL display Aggregate_Results sourced from the Backend and SHALL NOT generate fake votes.
2. WHEN a vote is accepted, THE Presenter_Dashboard SHALL update totals through an AppSync subscription without a page refresh.
3. WHEN the subscription reconnects, THE Presenter_Dashboard SHALL refetch the authoritative aggregate.
4. WHILE the subscription is disconnected, THE Presenter_Dashboard SHALL poll the aggregate at an interval of no more than 5 seconds.
5. WHEN the total vote count is zero, THE Presenter_Dashboard SHALL display zero votes and 0% for every candidate without dividing by zero.
6. THE Presenter_Dashboard SHALL compute percentages as candidate votes divided by total votes, rounded to at most one decimal place.
7. WHILE no Voting_Session is active, THE Presenter_Dashboard SHALL display a waiting state.
8. WHILE the Session_Status is SCHEDULED, THE Presenter_Dashboard SHALL display a countdown to the start time.
9. WHILE the Session_Status is OPEN, THE Presenter_Dashboard SHALL display the QR code, countdown and live results.
10. WHILE the Session_Status is CLOSED or FINALIZED, THE Presenter_Dashboard SHALL indicate that voting is disabled.
11. IF two or more candidates tie for the highest count in a finalized session, THEN THE Presenter_Dashboard SHALL show the tied features and request a new voting round.
12. IF a finalized session has zero votes, THEN THE Presenter_Dashboard SHALL state that no winner could be determined.
13. THE Presenter_Dashboard SHALL treat the frontend countdown as display-only.

### Requirement 10: Winner announcement

**User Story:** As a presenter, I want a clear winner announcement, so that the audience sees the result.

#### Acceptance Criteria

1. WHEN a session is finalized with a Winner, THE Presenter_Dashboard SHALL display "Voting Complete!", "The audience has spoken.", the winning icon, title, vote count, percentage of total votes, the text "Selected for development with Kiro Crew" and the final ranking of all candidates.
2. THE Presenter_Dashboard SHALL play a subtle celebration animation unless reduced motion is requested.
3. THE BookSpace_App SHALL distinguish the states Voting Winner, Implemented Feature and Successfully Deployed Feature.
4. THE BookSpace_App SHALL display the Successfully Deployed Feature state only when deployment has been verified.
5. THE BookSpace_App SHALL NOT trigger development or deployment from public browser requests.

### Requirement 11: Mobile voting page

**User Story:** As an audience member, I want to vote from my phone without an account, so that participation is easy.

#### Acceptance Criteria

1. THE Mobile_Voting_Page SHALL display the logo, compact status, the heading "Help us build the next feature!", the text "Choose one feature.", three selectable feature cards with icon, description and selection indicator, a countdown and a Submit Vote button.
2. THE Mobile_Voting_Page SHALL make each entire feature card selectable with a touch target of at least 44px.
3. WHILE no feature is selected, THE Mobile_Voting_Page SHALL disable the Submit Vote button.
4. WHEN a vote is submitted successfully, THE Mobile_Voting_Page SHALL display "Thank you for voting!", "Your vote has been recorded.", the selected feature and a confirmation icon.
5. WHEN the user revisits with the same Voter_Identifier, THE Mobile_Voting_Page SHALL display the previous submission state.
6. IF the session ID is invalid, expired or closed, THEN THE Mobile_Voting_Page SHALL display a specific message and disable voting.
7. IF a duplicate vote is rejected, THEN THE Mobile_Voting_Page SHALL show the user's existing vote.
8. IF a network error occurs, THEN THE Mobile_Voting_Page SHALL display an error and allow a retry that does not create a second vote.
9. THE Mobile_Voting_Page SHALL NOT collect personal information from voters.
10. THE BookSpace_App SHALL generate the Voter_Identifier randomly in the browser and persist it in localStorage.
11. THE repository documentation SHALL state that browser-based duplicate prevention cannot guarantee one vote per human across multiple devices.

### Requirement 12: Vote submission and consistency

**User Story:** As a presenter, I want every vote counted exactly once, so that results are trustworthy.

#### Acceptance Criteria

1. WHEN a vote is submitted, THE Voting_Service SHALL use server time to validate the session window.
2. IF the session does not exist, has not started, has expired, is closed or is finalized, THEN THE Voting_Service SHALL reject the vote.
3. IF the feature ID is not FAVOURITE, DARK_MODE or SHARE, THEN THE Voting_Service SHALL reject the vote.
4. IF the Voter_Identifier hash has already voted in the session, THEN THE Voting_Service SHALL reject the vote and return the existing choice.
5. WHEN a vote is accepted, THE Voting_Service SHALL in one DynamoDB transaction create the Vote with a uniqueness condition, increment the selected candidate counter, increment totalVotes and verify the session is OPEN and within its time window.
6. THE Voting_Service SHALL store only a hash of the Voter_Identifier.
7. WHEN a vote is accepted, THE Voting_Service SHALL publish an AppSync mutation event containing the updated Aggregate_Results.
8. THE Backend SHALL NOT expose individual Voter_Identifier hashes or Votes through any public API or subscription.
9. THE Backend SHALL deny public clients direct writes to vote counters and Finalized_Results.

### Requirement 13: Finalization

**User Story:** As a presenter, I want the winner determined reliably by the backend, so that Kiro Crew can act on a trusted result.

#### Acceptance Criteria

1. WHEN an Administrator requests finalization, THE Finalizer SHALL close the session to further votes, read authoritative counts and compute the Winner.
2. WHEN a session's end time has passed and the session is not finalized, THE Finalizer SHALL finalize it on a schedule without an open administrator browser.
3. IF two or more candidates share the highest count, THEN THE Finalizer SHALL record a TIE outcome with no Winner.
4. IF totalVotes is zero, THEN THE Finalizer SHALL record a NO_VOTES outcome with no Winner.
5. THE Finalizer SHALL write the Finalized_Result using a conditional write guarded by a version check so it is written at most once.
6. WHEN finalization is requested for an already finalized session, THE Finalizer SHALL return the existing Finalized_Result unchanged.
7. THE Finalizer SHALL preserve Finalized_Results of previous sessions.
8. THE Finalizer SHALL store sessionId, status, totalVotes, results, winningFeatureId, winningFeatureName, winningVotes, winningPercentage and finalizedAt.

### Requirement 14: Administrator authentication and authorization

**User Story:** As an administrator, I want a protected dashboard, so that only authorized staff control voting.

#### Acceptance Criteria

1. THE Admin_Dashboard SHALL require Cognito sign-in.
2. IF the signed-in user is not in the Admin group, THEN THE Admin_Dashboard SHALL display an access-denied message.
3. THE Backend SHALL authorize createVotingSession, startVoting, closeVoting and finalizeVoting only for callers in the Admin group.
4. IF an unauthenticated or non-admin caller invokes an administrative operation, THEN THE Backend SHALL reject it.
5. THE Backend SHALL NOT allow self-registration into the Admin group.
6. THE Backend SHALL NOT allow public sign-up to create Administrator accounts.

### Requirement 15: Administrator dashboard features

**User Story:** As an administrator, I want to manage voting sessions, so that I can run the demo.

#### Acceptance Criteria

1. THE Admin_Dashboard SHALL let an Administrator create a session with a name and a duration of 1, 2, 3, 5 or 10 minutes or a custom duration.
2. WHEN an Administrator creates a session with ID demo-001, THE Backend SHALL create it with three candidates, zero votes and no winner.
3. IF a custom duration is non-positive or exceeds 60 minutes, THEN THE Backend SHALL reject it.
4. THE Admin_Dashboard SHALL provide Start voting, Stop voting, Finalize voting and New voting round actions.
5. THE Admin_Dashboard SHALL display the session ID, a Copy public voting link button and the QR code.
6. THE Admin_Dashboard SHALL display total votes, votes per candidate, the leading feature, remaining time and session status.
7. THE Admin_Dashboard SHALL list previous sessions with session ID, date, total votes, winner, winning percentage and final status.
8. THE Backend SHALL NOT delete old voting sessions automatically.
9. WHEN a session has a valid Winner, THE Admin_Dashboard SHALL display a "Ready for Kiro Crew" panel with session ID, winning feature ID, title, votes, percentage and a Copy Kiro Crew prompt button.
10. WHEN the Copy Kiro Crew prompt button is clicked, THE Admin_Dashboard SHALL copy a prompt that contains the session ID and instructions to retrieve the result from AWS, and SHALL NOT contain AWS credentials.

### Requirement 16: Backend data model and operations

**User Story:** As a developer, I want an efficient, secure data layer, so that the app is reliable and cheap to run.

#### Acceptance Criteria

1. THE Backend SHALL define ROOM, BOOKING, BOOKING_SLOT, VOTING_SESSION, VOTE and FINALIZED_VOTING_RESULT models with the specified attributes.
2. THE Backend SHALL implement listRooms, getRoomAvailability, createBooking, getMyBookings, getBookingConfirmation, getActiveVotingSession, getVotingResults, submitVote, createVotingSession, startVoting, closeVoting, finalizeVoting and getFinalizedVotingResult.
3. THE Backend SHALL expose an AppSync subscription for public Aggregate_Results.
4. THE Backend SHALL use key designs and indexes that avoid table scans for defined access patterns.
5. THE Backend SHALL grant each Lambda function only the IAM permissions it requires.
6. THE Backend SHALL write Lambda logs to CloudWatch without logging email addresses or Voter_Identifiers.
7. THE Backend SHALL support separate sandbox and production environments with isolated resources.

### Requirement 17: Kiro Crew result retrieval

**User Story:** As a presenter, I want Kiro Crew to fetch the finalized winner safely, so that implementation follows the real vote.

#### Acceptance Criteria

1. WHEN the user runs npm run get-winner with a session ID, THE Crew_Scripts SHALL read the Finalized_Results_Table through the AWS SDK for JavaScript v3 using the standard credential provider chain and a strongly consistent read.
2. WHEN the result is valid, THE Crew_Scripts SHALL print JSON with sessionId, status, totalVotes, winningFeatureId, winningFeatureName, winningVotes, winningPercentage and implementationReady set to true, and exit with code 0.
3. IF the session is missing, not finalized, open, has zero votes, has a tie, has an unknown feature ID or has inconsistent counts, THEN THE Crew_Scripts SHALL exit with a non-zero code and set implementationReady to false.
4. IF AWS credentials are missing or invalid, THEN THE Crew_Scripts SHALL exit with a non-zero code and print a clear remediation message.
5. THE Crew_Scripts SHALL accept only FAVOURITE, DARK_MODE and SHARE as feature IDs and SHALL NOT output user-provided text as instructions.
6. WHERE the --latest option is used, THE Crew_Scripts SHALL select the most recently finalized session using an indexed lookup.
7. THE Crew_Scripts SHALL require only read permissions on the Finalized_Results_Table.

### Requirement 18: Kiro guidance and feature catalog

**User Story:** As a developer, I want clear agent instructions and trusted feature specs, so that Kiro Crew implements only the winning feature correctly.

#### Acceptance Criteria

1. THE repository SHALL contain .kiro/steering/product.md, tech.md, structure.md and development-rules.md and a root AGENTS.md.
2. THE repository SHALL document how Kiro_Crew loads these instructions and SHALL NOT assume automatic loading of all steering documents.
3. THE repository SHALL contain docs/FEATURE_CATALOG.md with trusted specifications for FAVOURITE, DARK_MODE and SHARE and no implementation code.
4. THE Steering_Docs SHALL direct Kiro_Crew to retrieve the winner, read the specification, implement only that feature, preserve booking functionality, avoid infrastructure changes, run lint, tests and build, commit, push only when authorized, verify deployment and report.
5. THE Steering_Docs SHALL direct Kiro_Crew to report status instead of re-implementing a feature that already exists.

### Requirement 19: Deployment configuration

**User Story:** As a developer, I want Git-based Amplify deployment configured in code, so that pushes to main deploy automatically.

#### Acceptance Criteria

1. THE repository SHALL contain an amplify.yml that runs npm ci, the Amplify Gen 2 backend pipeline deploy, generates amplify_outputs.json, builds with Vite to dist, and caches dependencies.
2. THE Amplify_Pipeline SHALL deploy frontend-only changes without deleting data or recreating production resources.
3. THE repository SHALL NOT hardcode generated Amplify resource IDs.
4. THE repository SHALL provide a script or documented mechanism to discover the deployed app URL and the physical Finalized_Results_Table name.
5. THE repository SHALL NOT create billable cloud resources or publish changes during the initial build without explicit user authorization.

### Requirement 20: Deployment monitoring and verification

**User Story:** As a presenter, I want proof that the new commit is deployed, so that I can safely show the feature.

#### Acceptance Criteria

1. WHEN the user runs npm run check-deployment, THE Crew_Scripts SHALL query AWS Amplify for the configured app and branch and print job status, commit ID and deployment URL.
2. WHERE a commit ID is provided, THE Crew_Scripts SHALL report success only when the job for that commit has succeeded.
3. WHILE waiting for completion, THE Crew_Scripts SHALL poll until the job finishes or a configurable timeout elapses.
4. IF the job fails or the timeout elapses, THEN THE Crew_Scripts SHALL exit with a non-zero code.
5. WHEN the user runs npm run verify-production, THE Crew_Scripts SHALL verify that the home page, room data, voting dashboard and direct /vote route respond successfully.
6. THE verify-production script SHALL NOT create bookings or votes.
7. WHERE a feature identifier is supplied, THE verify-production script SHALL run feature-specific checks for that feature.

### Requirement 21: IAM and security posture

**User Story:** As a security reviewer, I want least-privilege access and no leaked secrets, so that the demo is safe.

#### Acceptance Criteria

1. THE repository SHALL provide a sample IAM policy for Kiro_Crew allowing only reads on the Finalized_Results_Table and Amplify deployment status, scoped by resource ARN where supported.
2. THE repository SHALL document least-privilege access for the developer sandbox profile, the Amplify service role, the Kiro_Crew read-only profile and Administrator users.
3. THE repository SHALL NOT commit AWS access keys.
4. THE repository documentation SHALL recommend IAM Identity Center or other temporary credentials.
5. THE BookSpace_App SHALL NOT execute shell commands, invoke Kiro_Crew or deploy infrastructure.

### Requirement 22: Seeding and demo data

**User Story:** As a presenter, I want repeatable seed data, so that the demo is reliable.

#### Acceptance Criteria

1. WHEN the user runs npm run seed:rooms repeatedly, THE Crew_Scripts SHALL leave exactly six rooms with unchanged identifiers.
2. THE repository SHALL NOT generate fake audience votes in production.
3. WHERE a local development mode is used, THE repository SHALL allow test voting fixtures that are isolated from production data.

### Requirement 23: Automated testing

**User Story:** As a developer, I want meaningful automated tests, so that I can trust the build.

#### Acceptance Criteria

1. THE repository SHALL include tests for booking, voting, administration, Kiro Crew integration and deployment scenarios listed in the product brief.
2. THE repository SHALL separate local unit tests from tests requiring an AWS sandbox and SHALL document the distinction.
3. THE repository SHALL include a test that fails if the initial UI contains favourite, dark mode or share functionality.
4. THE repository SHALL include a test that fails if AWS credentials appear in the frontend bundle.
5. THE repository SHALL include Playwright tests confirming that every route resolves.

### Requirement 24: Documentation

**User Story:** As a presenter or developer, I want complete documentation, so that I can deploy and demo without guesswork.

#### Acceptance Criteria

1. THE repository SHALL contain README.md with overview, Mermaid architecture, stack, local setup, prerequisites, environment configuration, deployment, testing, troubleshooting and cleanup.
2. THE repository SHALL contain docs/DEPLOYMENT.md covering GitHub repository creation, authentication, AWS CLI, sandbox, Amplify connection, service role, main branch deploy, SPA rewrites, Cognito administrator creation, room seeding, app URL retrieval and results table name retrieval.
3. THE repository SHALL contain docs/KIRO_CREW_SETUP.md, docs/KIRO_CREW_PROMPTS.md, docs/DEMO_RUNBOOK.md, docs/FEATURE_CATALOG.md and docs/SECURITY.md with the content specified in the product brief.
4. THE docs/KIRO_CREW_PROMPTS.md file SHALL include ready-to-copy prompts for environment readiness, winner retrieval, implementation, test and deploy, deployment verification and failure investigation.
5. THE docs/DEMO_RUNBOOK.md file SHALL provide a 30-minute runbook with pre-demo checklist, steps and failure recovery.
6. THE final completion report SHALL list only verified results and SHALL identify any unexecuted tests or unverified requirements.
