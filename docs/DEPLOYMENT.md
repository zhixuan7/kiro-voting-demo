# Deployment

Nothing here is run automatically. Creating the backend creates billable AWS resources, so do it deliberately.

1. **GitHub repository.** Create a repository and add it as `origin`. Authenticate with `gh auth login` or SSH. Push `main` only when you intend to deploy.
2. **AWS CLI.** Install v2 and configure IAM Identity Center: `aws configure sso`. Use `export AWS_PROFILE=<profile> AWS_REGION=ap-southeast-1`. Do not create long-lived access keys.
3. **Sandbox (optional).** Run `npx ampx sandbox` to deploy an isolated backend and generate `amplify_outputs.json`. Run `npx ampx sandbox delete` to remove it. The first use in an account/region needs CDK bootstrap (`npx cdk bootstrap aws://<ACCOUNT_ID>/ap-southeast-1`).
4. **Connect Amplify Hosting.** In the Amplify console choose Host web app, GitHub, select the repository and `main`. Amplify detects `amplify.yml`.
5. **Service role.** Attach a service role that can deploy the backend. See docs/iam/README.md.
6. **Deploy `main`.** The build installs once and caches npm downloads. It deploys the backend on a cold build or when amplify/, shared/, dependencies, TypeScript configuration or the build specification change. Otherwise it fetches the current branch outputs before building dist. Set FORCE_BACKEND_DEPLOY=1 in Amplify for backend environment changes or drift, then unset after a successful deployment. Include any new backend input paths in the fingerprint in amplify.yml. Frontend-only changes do not recreate data tables, and production tables are retained.
7. **SPA rewrites.** Apply `amplify-rewrites.json` so direct loads of `/voting`, `/vote` and `/admin` return `index.html`: Console, Hosting, Rewrites and redirects, Open text editor, paste the file contents. CLI: `aws amplify update-app --app-id <APP_ID> --custom-rules file://amplify-rewrites.json`.
8. **Create an administrator.**
   ```
   aws cognito-idp admin-create-user --user-pool-id <USER_POOL_ID> --username <email> --user-attributes Name=email,Value=<email>
   aws cognito-idp admin-add-user-to-group --user-pool-id <USER_POOL_ID> --username <email> --group-name Admin
   ```
   Public sign-up is disabled. Find the pool ID in `amplify_outputs.json` (`auth.user_pool_id`).
9. **Seed rooms.** `npm run seed:rooms`. It is idempotent and writes only the six rooms.
10. **App URL and results table name.** `npm run discover-config -- --app-id <APP_ID> --branch main` prints both. The table name is also a CloudFormation output named `FinalizedVotingResultTableName` in the BookSpaceTables stack.
11. **Verify.** `npm run check-deployment -- --commit <sha> --wait` and `npm run verify-production`.
