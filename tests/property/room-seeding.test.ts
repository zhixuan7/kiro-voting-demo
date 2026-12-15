import fc from 'fast-check';
import { describe, it, expect } from 'vitest';
import { ROOMS, seedRooms } from '../../scripts/lib/rooms.mjs';
// Feature: bookspace, Property 21: Room seeding idempotence
// Validates: Requirements 22.1
type Item = Record<string, unknown> & { id: string };
const itemArb = fc.record({ id: fc.constantFrom('ocean-room', 'forest-room', 'stale-room', 'x'), name: fc.string(), capacity: fc.nat(50) });
describe('Property 21: Room seeding idempotence', () => {
  it('leaves exactly the six deterministic rooms after any number of runs', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(itemArb, { maxLength: 6 }), fc.integer({ min: 1, max: 5 }), async (initial, runs) => {
        // In-memory table with PutItem (replace by key) semantics. Pre-existing unrelated rows are not touched by the script.
        const store = new Map<string, Item>(initial.map((i) => [i.id, i as Item]));
        for (let i = 0; i < runs; i += 1) await seedRooms(async (item: Item) => void store.set(item.id, item));
        const seeded = ROOMS.map((r: Item) => store.get(r.id));
        expect(seeded).toEqual(ROOMS.map((r: Item) => ({ ...r })));
        expect(ROOMS.map((r: Item) => r.id)).toEqual(['ocean-room', 'forest-room', 'sky-lounge', 'innovation-hub', 'horizon-room', 'executive-suite']);
      }),
      { numRuns: 100 },
    );
  });
  it('produces identical state after one run and after several runs', async () => {
    const once = new Map<string, Item>();
    const many = new Map<string, Item>();
    await seedRooms(async (i: Item) => void once.set(i.id, i));
    for (let n = 0; n < 3; n += 1) await seedRooms(async (i: Item) => void many.set(i.id, i));
    expect(many).toEqual(once);
    expect(once.size).toBe(6);
  });
});
