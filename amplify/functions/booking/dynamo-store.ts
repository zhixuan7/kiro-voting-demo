import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  QueryCommand,
  TransactWriteCommand,
  type TransactWriteCommandInput,
} from '@aws-sdk/lib-dynamodb';
import { TransactionCanceledException } from '@aws-sdk/client-dynamodb';
import type { BookingRecord, BookingStore, ReserveInput, ReserveResult, RoomRecord } from './core';

const IDEMPOTENCY_TTL_SECONDS = 24 * 60 * 60;

export interface BookingTables {
  room: string;
  booking: string;
  bookingSlot: string;
  idempotency: string;
}

export function createDynamoBookingStore(tables: BookingTables, client?: DynamoDBDocumentClient): BookingStore {
  const db = client ?? DynamoDBDocumentClient.from(new DynamoDBClient({}), { marshallOptions: { removeUndefinedValues: true } });

  return {
    async listRooms() {
      const rooms: RoomRecord[] = [];
      let key: Record<string, unknown> | undefined;
      do {
        const out = await db.send(
          new QueryCommand({
            TableName: tables.room,
            IndexName: 'active-name',
            KeyConditionExpression: 'active = :a',
            ExpressionAttributeValues: { ':a': 'true' },
            ExclusiveStartKey: key,
          }),
        );
        rooms.push(...((out.Items ?? []) as RoomRecord[]));
        key = out.LastEvaluatedKey;
      } while (key);
      return rooms;
    },

    async getRoom(id) {
      const out = await db.send(new GetCommand({ TableName: tables.room, Key: { id } }));
      return out.Item as RoomRecord | undefined;
    },

    async reservedSlots(roomId, fromIso, toIso) {
      const slots: string[] = [];
      let key: Record<string, unknown> | undefined;
      do {
        const out = await db.send(
          new QueryCommand({
            TableName: tables.bookingSlot,
            KeyConditionExpression: 'roomId = :r AND slotStartTime BETWEEN :f AND :t',
            ExpressionAttributeValues: { ':r': roomId, ':f': fromIso, ':t': toIso },
            ProjectionExpression: 'slotStartTime',
            ConsistentRead: true,
            ExclusiveStartKey: key,
          }),
        );
        slots.push(...(out.Items ?? []).map((i) => i.slotStartTime as string));
        key = out.LastEvaluatedKey;
      } while (key);
      return slots;
    },

    async reserve({ booking, slots, idempotencyKey }: ReserveInput): Promise<ReserveResult> {
      const expiresAt = Math.floor(Date.now() / 1000) + IDEMPOTENCY_TTL_SECONDS;
      // Order matters: the cancellation reasons are read by index below.
      const items: NonNullable<TransactWriteCommandInput['TransactItems']> = [
        {
          Put: {
            TableName: tables.idempotency,
            Item: { key: idempotencyKey, bookingId: booking.id, expiresAt },
            ConditionExpression: 'attribute_not_exists(#k)',
            ExpressionAttributeNames: { '#k': 'key' },
          },
        },
        {
          Put: {
            TableName: tables.idempotency,
            Item: { key: `ref#${booking.bookingReference}`, bookingId: booking.id },
            ConditionExpression: 'attribute_not_exists(#k)',
            ExpressionAttributeNames: { '#k': 'key' },
          },
        },
        {
          Put: {
            TableName: tables.booking,
            Item: booking,
            ConditionExpression: 'attribute_not_exists(id)',
          },
        },
        ...slots.map((slotStartTime) => ({
          Put: {
            TableName: tables.bookingSlot,
            Item: { roomId: booking.roomId, slotStartTime, bookingId: booking.id },
            ConditionExpression: 'attribute_not_exists(roomId)',
          },
        })),
      ];
      try {
        await db.send(new TransactWriteCommand({ TransactItems: items }));
        return { status: 'CREATED' };
      } catch (err) {
        if (!(err instanceof TransactionCanceledException)) throw err;
        const reasons = err.CancellationReasons ?? [];
        if (reasons[0]?.Code === 'ConditionalCheckFailed') {
          const out = await db.send(new GetCommand({ TableName: tables.idempotency, Key: { key: idempotencyKey }, ConsistentRead: true }));
          if (out.Item?.bookingId) return { status: 'DUPLICATE', bookingId: out.Item.bookingId as string };
        }
        if (reasons[1]?.Code === 'ConditionalCheckFailed') return { status: 'REFERENCE_TAKEN' };
        if (reasons.some((r, i) => i >= 2 && r.Code === 'ConditionalCheckFailed')) return { status: 'SLOT_TAKEN' };
        throw err;
      }
    },

    async getBooking(id) {
      const out = await db.send(new GetCommand({ TableName: tables.booking, Key: { id }, ConsistentRead: true }));
      return out.Item as BookingRecord | undefined;
    },

    async listBookingsByOwner(owner) {
      const bookings: BookingRecord[] = [];
      let key: Record<string, unknown> | undefined;
      do {
        const out = await db.send(
          new QueryCommand({
            TableName: tables.booking,
            IndexName: 'owner-createdAt',
            KeyConditionExpression: 'ownerIdentity = :o',
            ExpressionAttributeValues: { ':o': owner },
            ScanIndexForward: false,
            ExclusiveStartKey: key,
          }),
        );
        bookings.push(...((out.Items ?? []) as BookingRecord[]));
        key = out.LastEvaluatedKey;
      } while (key);
      return bookings;
    },
  };
}
