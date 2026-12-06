import type { StoreProduct } from '@guaranix/shared/api';
import { describe, expect, it } from 'vitest';
import { EMPTY_TICKET, addUnit, removeUnit, ticketLines, ticketTotal } from './ticket';

const product = (id: string, priceGs: number, stockQuantity: number): StoreProduct => ({
  id,
  name: id,
  description: null,
  priceGs,
  stockQuantity,
  isActive: true,
  photoVersion: null,
});

const water = product('water', 10_000, 2);
const bar = product('bar', 25_000, 5);

describe('ticket', () => {
  it('adds units up to the stock and removes them down to nothing', () => {
    let ticket = addUnit(EMPTY_TICKET, water);
    ticket = addUnit(ticket, water);
    ticket = addUnit(ticket, water);
    expect(ticket.get('water')).toBe(2);
    ticket = removeUnit(ticket, 'water');
    ticket = removeUnit(ticket, 'water');
    expect(ticket.has('water')).toBe(false);
  });

  it('adds up the lines at their price, skipping products no longer on sale', () => {
    let ticket = addUnit(addUnit(EMPTY_TICKET, water), bar);
    ticket = addUnit(ticket, bar);
    const lines = ticketLines(ticket, [water, bar]);
    expect(ticketTotal(lines)).toBe(60_000);
    expect(ticketLines(ticket, [{ ...water, isActive: false }, bar])).toHaveLength(1);
  });
});
