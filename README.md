# BookSpace

BookSpace is a single-page app with two workflows: meeting room booking (six rooms, Asia/Kuala_Lumpur times) and live audience voting on three candidate features (Favourite, Dark Mode, Share). A finalized winner is stored in DynamoDB. A separate coding agent (Kiro Crew) reads it with read-only credentials and implements only the winner. None of the three candidate features exists in the initial build.

## Architecture

```mermaid
flowchart LR
  Browser[React SPA on Amplify Hosting] -->|guest identity| AppSync
  Admin[Admin /admin] -->|Cognito Admin group| AppSync
  AppSync --> Booking[Booking Lambda]
  AppSync --> Voting[Voting Lambda]
  AppSync --> Finalizer[Finalizer Lambda]
  EventBridge[EventBridge 1 min] --> Finalizer
  Booking --> DB[(DynamoDB tables)]
  Voting --> DB
  Finalizer --> DB
  Crew[Kiro Crew scripts] -->|read-only| DB
  Crew -->|read-only| AmplifyAPI[Amplify jobs API]
```

## Stack
React 18, TypeScript, Vite, Tailwind CSS 4, shadcn/ui, React Router, React Hook Form with Zod, AWS Amplify Gen 2 (AppSync, Cognito, Lambda, DynamoDB via CDK, EventBridge), Vitest, fast-check, Playwright. Region: ap-southeast-1.

## Prerequisites
Node 20+, npm, AWS CLI v2 with an IAM Identity Center profile (temporary credentials), a GitHub repository.

## Local setup
```
npm ci
npm run dev
```
Without `amplify_outputs.json` the backend calls report a "not configured" error and the Home page shows the bundled room list. To get a backend, run `npx ampx sandbox` (billable, see docs/DEPLOYMENT.md).

## Environment configuration
Copy `.env.example` to `.env` (git-ignored). Variables are used by the Crew scripts only: `AWS_REGION`, `AWS_PROFILE`, `FINALIZED_RESULTS_TABLE`, `AMPLIFY_APP_ID`, `AMPLIFY_BRANCH`, `PUBLIC_APP_URL`. Never put credentials in `VITE_` variables, since Vite embeds them in the browser bundle.

## Deployment
Push to `main` and Amplify Hosting runs `amplify.yml`. Full steps are in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Testing
- `npm run lint`, `npm run typecheck`, `npm test` (unit, component, property and smoke tests, no AWS needed) and `npm run build`.
- `npm run test:e2e` runs Playwright against a production preview with a mocked API.
- `npm run test:integration` needs a deployed Amplify sandbox and is not part of `npm test`. Run it only with authorization.

## Troubleshooting
- `NOT_CONFIGURED` errors: `amplify_outputs.json` is missing. Deploy or start a sandbox.
- `get-winner` credential errors: run `aws sso login --profile <profile>` and set `AWS_PROFILE`.
- Direct URL gives 404 on Amplify: apply `amplify-rewrites.json` (docs/DEPLOYMENT.md).

## Cleanup
Stop a sandbox with `npx ampx sandbox delete`. Production tables are retained and deletion-protected on `main`. Delete them deliberately in the console if needed.

## Documentation
[Deployment](docs/DEPLOYMENT.md), [Kiro Crew setup](docs/KIRO_CREW_SETUP.md), [prompts](docs/KIRO_CREW_PROMPTS.md), [demo runbook](docs/DEMO_RUNBOOK.md), [security](docs/SECURITY.md), [feature catalog](docs/FEATURE_CATALOG.md), [IAM templates](docs/iam/README.md).
