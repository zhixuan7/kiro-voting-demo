import { a, defineData, type ClientSchema } from '@aws-amplify/backend';

// Skeleton. Custom queries, mutations and the subscription are added with the backend tasks.
const schema = a.schema({
  Room: a
    .model({
      name: a.string().required(),
      location: a.string().required(),
      capacity: a.integer().required(),
      amenities: a.string().array(),
      imageUrl: a.string(),
      active: a.string().default('true'),
    })
    .authorization((allow) => [allow.guest().to(['read']), allow.authenticated().to(['read'])]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: { defaultAuthorizationMode: 'identityPool' },
});
