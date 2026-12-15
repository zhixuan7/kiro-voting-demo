import { defineAuth } from '@aws-amplify/backend';

/** Cognito user pool with an `Admin` group. The identity pool allows guest (unauthenticated) identities. */
export const auth = defineAuth({
  loginWith: { email: true },
  groups: ['Admin'],
});
