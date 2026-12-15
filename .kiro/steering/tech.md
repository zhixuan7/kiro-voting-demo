# Tech stack

- Frontend: React 18, TypeScript, Vite, Tailwind CSS 4, shadcn/ui (Radix), Lucide icons, React Router, React Hook Form with Zod, `motion`, `qrcode.react`.
- Backend: AWS Amplify Gen 2 (`amplify/`), AppSync custom queries, mutations and one subscription bound to Lambda functions, Cognito (user pool group `Admin`, identity pool guest role), DynamoDB tables created with CDK in `amplify/tables.ts`, EventBridge one-minute schedule for the Finalizer.
- Hosting: AWS Amplify Hosting with `amplify.yml`. SPA rewrite rule in `amplify-rewrites.json`.
- Scripts: Node 20+ ESM in `scripts/` using AWS SDK v3 and the default credential chain.
- Tests: Vitest (unit, component, property with fast-check), Playwright (e2e), AWS-sandbox integration tests in `tests/integration/`.

Commands:
- `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`
- `npm run test:e2e` (Playwright), `npm run test:integration` (needs an Amplify sandbox, not part of `npm test`)
- `npm run get-winner -- <sessionId>`, `npm run check-deployment`, `npm run verify-production`, `npm run seed:rooms`, `npm run discover-config`

Not used: EC2, RDS, Bedrock. No AWS credentials in the frontend or the repository.
