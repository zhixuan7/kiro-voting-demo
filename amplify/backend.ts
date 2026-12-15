import { defineBackend } from '@aws-amplify/backend';
import { auth } from './auth/resource';
import { data } from './data/resource';

/** Default region for every BookSpace resource. Set AWS_REGION/AWS_DEFAULT_REGION to this value when deploying. */
export const BOOKSPACE_REGION = 'ap-southeast-1';

const backend = defineBackend({ auth, data });

// Public self-service sign-up is disabled: only administrators create users.
backend.auth.resources.cfnResources.cfnUserPool.adminCreateUserConfig = {
  allowAdminCreateUserOnly: true,
};
