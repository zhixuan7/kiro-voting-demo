# BookSpace completion report (task 16.3)

Only items that were actually run are claimed as verified. Date of the final checks: run in the deployment session on the commit that precedes this report (`4d3755b`).

## Deployment

- Deployed URL: https://main.d2sxdt6y6m10rn.amplifyapp.com
- Amplify app ID: `d2sxdt6y6m10rn` (name `bookspace`, region ap-southeast-1, account 423623841916), branch `main`.
- Deployed commit: `4d3755b4bd7822fee03a722f75019ddf483c6910`. Amplify job 3 finished SUCCEED (`check-deployment --commit 4d3755b --wait`). Jobs 1 and 2 failed and were fixed (lockfile and Node 22 pin in `464c3d7`; `onVotingResultsChanged` handler in `4d3755b`).
- Rewrite rule: connecting the repo in the console replaced the SPA rewrite rule with Amplify's default. `amplify-rewrites.json` was re-applied with `aws amplify update-app`.

## Files and structure

- `amplify/`: backend (`backend.ts`, `auth/`, `data/resource.ts`, `tables.ts`, functions `booking`, `voting`, `finalizer`, `common`).
- `shared/`: pure TypeScript shared by frontend, Lambdas and tests.
- `src/`: frontend (`app/`, `components/ui`, `features/{booking,voting,admin}`, `pages/`, `lib/`).
- `scripts/`: `get-winner`, `check-deployment`, `verify-production`, `seed-rooms`, `discover-config` and `scripts/lib/`.
- `tests/`: `unit/`, `property/`, `integration/`, `e2e/`, `support/`.
- `docs/`: deployment, Kiro Crew setup and prompts, runbook, security, feature catalog, `iam/`.
- `amplify.yml`, `amplify-rewrites.json`, `AGENTS.md`, `.kiro/steering/`.

## Features

- Meeting room booking: six rooms, availability, bookings, My Bookings, confirmation.
- Live voting: presenter dashboard `/voting`, mobile vote page `/vote`, admin dashboard `/admin`, finalizer on a one-minute EventBridge schedule.
- None of FAVOURITE, DARK_MODE or SHARE is implemented, as intended before a winner is finalized.

## Post-deployment steps run in this step

1. `npm run discover-config` resolved the room table from CloudFormation (name not hardcoded in source).
2. `npm run seed:rooms` wrote 6 rooms to `RoomTable` (`amplify-d2sxdt6y6m10rn-main-branch-0784b771b1-BookSpaceTables…-RoomTableA2D324D8-1U3Z8IK28EGKD`).
3. `npm run verify-production -- --url https://main.d2sxdt6y6m10rn.amplifyapp.com` exited 0. Checks passed: home page, `/voting`, direct `/vote`, application bundle loads, room data (six rooms).
4. curl status codes on direct navigation:

| Path | HTTP status |
|---|---|
| `/` | 200 |
| `/voting` | 200 |
| `/vote` | 200 |
| `/vote?session=demo-001` | 200 |
| `/admin` | 200 |
| `/nonexistent` | 200 (SPA rewrite serves the app shell) |

curl checks status only, not rendered content.

## Tests run (local, final code)

| Command | Result |
|---|---|
| `npm run lint` | 0 errors, 8 warnings (react-refresh/only-export-components) |
| `npm run typecheck` | passed |
| `npm test` | 27 test files, 109 tests passed |
| `npm run build` | passed (chunk size warning only) |
| `npm run test:e2e` (Playwright) | 18 passed |
| `npm ci` on a clean tree | passed (earlier step) |

`npm run test:integration` was not run (needs a sandbox and is billable).

## Resources created in account 423623841916

- IAM role `BookSpaceAmplifyServiceRole` with managed policy `AmplifyBackendDeployFullAccess`.
- Amplify Hosting app `d2sxdt6y6m10rn` with branch `main`, connected to `zhixuan7/kiro-voting-demo` through the console.
- Gen 2 backend stacks for branch `main` (CloudFormation, all CREATE_COMPLETE): root, `auth`, `data`, `BookSpaceTables` (DynamoDB tables incl. `RoomTable`), and the data function-directive nested stack. These cover Cognito (user pool `ap-southeast-1_uie3kw7Wn`, group `Admin`), AppSync, Lambdas, DynamoDB and the EventBridge schedule.
- Seeded data: six rooms in `RoomTable`.
- `CDKToolkit` bootstrap stack existed before this work.

## Remaining manual steps

1. Create an admin user (self sign-up is disabled, `AllowAdminCreateUserOnly` is true). Run these yourself and choose the password yourself; no password is stored in the repo:

```
aws cognito-idp admin-create-user --region ap-southeast-1 \
  --user-pool-id ap-southeast-1_uie3kw7Wn \
  --username <admin-email> \
  --user-attributes Name=email,Value=<admin-email> Name=email_verified,Value=true

aws cognito-idp admin-set-user-password --region ap-southeast-1 \
  --user-pool-id ap-southeast-1_uie3kw7Wn \
  --username <admin-email> --password '<password-you-choose>' --permanent

aws cognito-idp admin-add-user-to-group --region ap-southeast-1 \
  --user-pool-id ap-southeast-1_uie3kw7Wn \
  --username <admin-email> --group-name Admin
```

2. Sign in at `/admin`, create and start a voting session, run the vote, and let it finalize.
3. Run the Kiro Crew workflow (`npm run get-winner -- --latest`), then after the winner's feature is deployed run `npm run verify-production -- --feature <ID>`.

## Open points

- Amplify-to-GitHub link: not completed automatically. It was completed manually in the Amplify console (no token was given to Amplify by the agent).
- Not verified: `verify-production --feature <ID>` (no finalized winner exists); admin sign-in and the admin dashboard (no admin user created); the end-to-end voting flow and finalizer on the deployed backend; booking creation on the deployed backend (only the six-room seed check ran); Playwright ran against the local build, not the deployed URL; integration tests.
- Task status: in `.kiro/specs/bookspace/tasks.md`, task 16 and 16.3 were unchecked before this report; this report is 16.3. No other task is unchecked.
- Requirements 19.5 and 24.6 are addressed by this report; no per-requirement audit was done beyond the checks above.
