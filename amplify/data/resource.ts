import { a, defineData, type ClientSchema } from '@aws-amplify/backend';
import { booking } from '../functions/booking/resource';
import { finalizer } from '../functions/finalizer/resource';
import { voting } from '../functions/voting/resource';

/**
 * Only custom operations are exposed. There are deliberately no Amplify Data models, so public clients cannot write
 * vote counters, votes or finalized results directly. Business data lives in CDK tables (see ../tables.ts) that are
 * reachable only through the Lambda handlers below.
 */
const schema = a.schema({
  RoomView: a.customType({
    id: a.string().required(),
    name: a.string().required(),
    description: a.string(),
    location: a.string().required(),
    capacity: a.integer().required(),
    amenities: a.string().array().required(),
    imageUrl: a.string(),
  }),

  AvailabilityEntry: a.customType({
    roomId: a.string().required(),
    available: a.boolean().required(),
    reason: a.string(),
  }),

  BookingView: a.customType({
    id: a.string().required(),
    bookingReference: a.string().required(),
    roomId: a.string().required(),
    roomName: a.string().required(),
    meetingTitle: a.string().required(),
    customerName: a.string().required(),
    customerEmail: a.string().required(),
    startTime: a.string().required(),
    endTime: a.string().required(),
    attendees: a.integer().required(),
    status: a.string().required(),
    createdAt: a.string().required(),
  }),

  VotingCounts: a.customType({
    FAVOURITE: a.integer().required(),
    DARK_MODE: a.integer().required(),
    SHARE: a.integer().required(),
  }),

  /** Public aggregate. Never includes voter identifiers or hashes. */
  VotingAggregate: a.customType({
    sessionId: a.string().required(),
    sessionName: a.string().required(),
    status: a.string().required(),
    startTime: a.string().required(),
    endTime: a.string().required(),
    serverNow: a.string().required(),
    totalVotes: a.integer().required(),
    counts: a.ref('VotingCounts').required(),
    outcome: a.string(),
    winningFeatureId: a.string(),
  }),

  FinalizedResult: a.customType({
    sessionId: a.string().required(),
    status: a.string().required(),
    totalVotes: a.integer().required(),
    results: a.ref('VotingCounts').required(),
    winningFeatureId: a.string(),
    winningFeatureName: a.string(),
    winningVotes: a.integer(),
    winningPercentage: a.float(),
    finalizedAt: a.string().required(),
  }),

  // ----- Booking -----
  listRooms: a
    .query()
    .returns(a.ref('RoomView').array().required())
    .handler(a.handler.function(booking))
    .authorization((allow) => [allow.guest(), allow.authenticated('identityPool')]),

  getRoomAvailability: a
    .query()
    .arguments({
      date: a.string().required(),
      startTime: a.string().required(),
      durationMin: a.integer().required(),
      attendees: a.integer().required(),
    })
    .returns(a.ref('AvailabilityEntry').array().required())
    .handler(a.handler.function(booking))
    .authorization((allow) => [allow.guest(), allow.authenticated('identityPool')]),

  createBooking: a
    .mutation()
    .arguments({
      roomId: a.string().required(),
      startTime: a.string().required(),
      durationMin: a.integer().required(),
      attendees: a.integer().required(),
      customerName: a.string().required(),
      customerEmail: a.string().required(),
      meetingTitle: a.string().required(),
      idempotencyKey: a.string().required(),
    })
    .returns(a.ref('BookingView').required())
    .handler(a.handler.function(booking))
    .authorization((allow) => [allow.guest(), allow.authenticated('identityPool')]),

  getMyBookings: a
    .query()
    .returns(a.ref('BookingView').array().required())
    .handler(a.handler.function(booking))
    .authorization((allow) => [allow.guest(), allow.authenticated('identityPool')]),

  getBookingConfirmation: a
    .query()
    .arguments({ id: a.string().required() })
    .returns(a.ref('BookingView').required())
    .handler(a.handler.function(booking))
    .authorization((allow) => [allow.guest(), allow.authenticated('identityPool')]),

  // ----- Voting (public) -----
  getActiveVotingSession: a
    .query()
    .returns(a.ref('VotingAggregate'))
    .handler(a.handler.function(voting))
    .authorization((allow) => [allow.guest(), allow.authenticated('identityPool')]),

  getVotingResults: a
    .query()
    .arguments({ sessionId: a.string().required() })
    .returns(a.ref('VotingAggregate').required())
    .handler(a.handler.function(voting))
    .authorization((allow) => [allow.guest(), allow.authenticated('identityPool')]),

  submitVote: a
    .mutation()
    .arguments({
      sessionId: a.string().required(),
      featureId: a.string().required(),
      voterId: a.string().required(),
    })
    .returns(a.ref('VotingAggregate').required())
    .handler(a.handler.function(voting))
    .authorization((allow) => [allow.guest(), allow.authenticated('identityPool')]),

  getFinalizedVotingResult: a
    .query()
    .arguments({ sessionId: a.string().required() })
    .returns(a.ref('FinalizedResult'))
    .handler(a.handler.function(finalizer))
    .authorization((allow) => [allow.guest(), allow.authenticated('identityPool')]),

  // ----- Voting (Admin group, re-checked in the handler) -----
  createVotingSession: a
    .mutation()
    .arguments({
      sessionId: a.string(),
      sessionName: a.string().required(),
      durationMinutes: a.integer().required(),
    })
    .returns(a.ref('VotingAggregate').required())
    .handler(a.handler.function(voting))
    .authorization((allow) => [allow.group('Admin')]),

  startVoting: a
    .mutation()
    .arguments({ sessionId: a.string().required() })
    .returns(a.ref('VotingAggregate').required())
    .handler(a.handler.function(voting))
    .authorization((allow) => [allow.group('Admin')]),

  closeVoting: a
    .mutation()
    .arguments({ sessionId: a.string().required() })
    .returns(a.ref('VotingAggregate').required())
    .handler(a.handler.function(voting))
    .authorization((allow) => [allow.group('Admin')]),

  finalizeVoting: a
    .mutation()
    .arguments({ sessionId: a.string().required() })
    .returns(a.ref('VotingAggregate').required())
    .handler(a.handler.function(finalizer))
    .authorization((allow) => [allow.group('Admin')]),

  listVotingSessions: a
    .query()
    .returns(a.ref('VotingAggregate').array().required())
    .handler(a.handler.function(voting))
    .authorization((allow) => [allow.group('Admin')]),

  // ----- Subscription: public aggregate only, published from the mutation responses -----
  onVotingResultsChanged: a
    .subscription()
    .for([a.ref('submitVote'), a.ref('startVoting'), a.ref('closeVoting'), a.ref('finalizeVoting')])
    .arguments({ sessionId: a.string().required() })
    .handler(a.handler.function(voting))
    .authorization((allow) => [allow.guest(), allow.authenticated('identityPool')]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'identityPool',
  },
});
