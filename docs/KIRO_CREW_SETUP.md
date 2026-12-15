# Kiro Crew setup

Kiro Crew is the coding agent that implements the winning feature.

1. Give it its own read-only AWS profile built from `docs/iam/kiro-crew-readonly-policy.json` (fill in the placeholders). Use IAM Identity Center or temporary credentials.
2. Export `AWS_PROFILE`, `AWS_REGION=ap-southeast-1`, `FINALIZED_RESULTS_TABLE` and `AMPLIFY_APP_ID`. `npm run discover-config` can print the values.
3. Run `aws sso login --profile <profile>`, then `npm run get-winner -- --latest` to confirm access.
4. Tell the agent to read `AGENTS.md` first. Kiro does not necessarily load every steering document automatically, so `AGENTS.md` lists the files to read explicitly.
5. Confirm the agent does not push unless you authorize it.

The agent never needs write access to AWS and must never be given access keys in chat.
