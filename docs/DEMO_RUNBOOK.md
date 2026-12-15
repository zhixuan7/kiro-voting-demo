# Demo runbook (30 minutes)

## Pre-demo checklist (the day before and 15 minutes before)
- [ ] Amplify `main` deployed. `npm run verify-production` passes.
- [ ] Rooms seeded (`npm run seed:rooms`). Six rooms show on the home page.
- [ ] Admin user can sign in at `/admin`.
- [ ] Kiro Crew profile works: `aws sso login`, then `npm run get-winner -- --latest` reaches AWS.
- [ ] Projector shows `/voting`. Phone camera can scan the QR code.
- [ ] No candidate feature is present in the app.

## Steps
1. 0-5 min: Show booking: pick a room, book a slot, open My Bookings.
2. 5-8 min: Sign in at `/admin`. Create a session (for example 5 minutes) and start it.
3. 8-10 min: Open `/voting` and enter presentation mode. Audience scans the QR code.
4. 10-18 min: Votes appear live. Stop or wait for the timer. Finalize.
5. 18-20 min: Copy the Kiro Crew prompt from the admin panel.
6. 20-27 min: Kiro Crew retrieves the winner, implements, tests and pushes (with your authorization).
7. 27-30 min: `npm run check-deployment -- --commit <sha> --wait`, `npm run verify-production -- --feature <ID>`, show the feature.

## Failure recovery
- QR code does not scan: copy the link from the dashboard and share it.
- Live results stall: the dashboard polls every 5 seconds. Refresh the page.
- Tie or no votes: no winner is produced. Create a new round and vote again.
- Credentials expired: `aws sso login --profile <profile>`.
- Deployment fails: run `npm run check-deployment -- --commit <sha>`, open the Amplify build log, and use the failure investigation prompt.
- Direct URL 404: re-apply `amplify-rewrites.json`.
