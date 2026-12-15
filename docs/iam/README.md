# IAM templates and guidance

Replace every `<PLACEHOLDER>` before use. Do not commit real account details beyond what you are happy to share, and never commit access keys. Prefer IAM Identity Center or other temporary credentials.

Find the placeholder values with `npm run discover-config`.

## Kiro Crew read-only profile

`kiro-crew-readonly-policy.json` allows only:
- `dynamodb:GetItem` and `dynamodb:Query` on the Finalized_Results table and its `entity-finalizedAt` index.
- `amplify:GetJob`, `amplify:ListJobs`, `amplify:GetBranch` and `amplify:GetApp` on one Amplify app and its branches.

It grants no write action, no access to the Vote, Booking or Voting Session tables, and no secrets access. `npm run discover-config` additionally needs `cloudformation:ListStacks` and `cloudformation:DescribeStacks`. Add those separately only if Kiro Crew should auto-discover the table name. Otherwise set `FINALIZED_RESULTS_TABLE` and `AMPLIFY_APP_ID` explicitly.

## Developer sandbox profile
Use a permission set (IAM Identity Center) or role limited to `ap-southeast-1` that can run `npx ampx sandbox`. Amplify Gen 2 sandboxes deploy through CDK, so the profile needs CloudFormation, IAM role creation for the stack resources, AppSync, Cognito, Lambda, DynamoDB, EventBridge, Secrets Manager and the CDK bootstrap roles. The AWS managed policy `AmplifyBackendDeployFullAccess` plus CDK bootstrap role assumption is the usual starting point. Use it only in a development account or for a named developer. Sandboxes are billable while they exist, so delete them with `npx ampx sandbox delete`.

## Amplify service role
Amplify Hosting builds run with a service role that must be allowed to deploy the backend (`npx ampx pipeline-deploy`). Create a role trusted by `amplify.amazonaws.com` and attach `AmplifyBackendDeployFullAccess`. Restrict it to the one app where you can. It does not need access to the Vote table contents.

## Administrator users
Administrators are Cognito users in the `Admin` group. Create them with `aws cognito-idp admin-create-user` and `admin-add-user-to-group`. Public sign-up is disabled. Administrators have no AWS IAM permissions by virtue of being in the group.

## Lambda roles
The backend (`amplify/backend.ts`) gives each Lambda only the DynamoDB actions and tables its write path needs. Do not widen these.
