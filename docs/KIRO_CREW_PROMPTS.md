# Kiro Crew prompts

Copy the prompt you need. They contain no credentials.

## Environment readiness
```
Read AGENTS.md and the steering files it lists. Then check that npm ci works, and that npm run get-winner -- --latest can reach AWS with my read-only profile. Report what is missing. Do not change any file.
```

## Winner retrieval
```
Run npm run get-winner -- <SESSION_ID>. Report the JSON. If implementationReady is not true, give the reason and stop.
```

## Implementation, test and deploy
```
Follow the workflow in AGENTS.md for session <SESSION_ID>. Implement only the winning feature from docs/FEATURE_CATALOG.md after checking it does not already exist. Preserve booking. Make no infrastructure changes. Run lint, typecheck, test and build and fix failures. Commit with a conventional message. Push to main only because I authorize it in this message: <YES or NO>.
```

## Deployment verification
```
Run npm run check-deployment -- --commit <SHA> --wait, then npm run verify-production -- --feature <FAVOURITE|DARK_MODE|SHARE>. Report both outputs.
```

## Failure investigation
```
The deployment for commit <SHA> failed or timed out. Run npm run check-deployment -- --commit <SHA>, read the Amplify build log summary I paste below, find the cause, and fix it with the smallest change. Do not change infrastructure. Do not push without my approval.
```
