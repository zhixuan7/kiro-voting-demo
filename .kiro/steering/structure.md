# Repository structure

```
amplify/            Backend: backend.ts, auth/, data/resource.ts, functions/{booking,voting,finalizer,common}, tables.ts
shared/             Pure TypeScript shared by frontend, Lambdas and tests: schemas, time, slots, percentages, outcome, features, qr, prompt
src/                Frontend: app/ (router, shell), components/ui, features/{booking,voting,admin}, pages/, lib/ (api layer)
scripts/            Crew scripts (.mjs) and scripts/lib/
tests/              unit/, property/, integration/ (AWS sandbox only), e2e/ (Playwright), support/
docs/               Deployment, Kiro Crew, runbook, security, feature catalog, iam/
.kiro/steering/     These steering documents
AGENTS.md           Entry point for coding agents
amplify.yml         Amplify Hosting build
```

Put new frontend features under `src/features/<name>/`. Reuse `shared/` for logic that the backend also needs. Keep `shared/features.ts` as voting metadata only.
