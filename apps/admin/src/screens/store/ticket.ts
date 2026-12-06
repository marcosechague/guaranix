import type { StoreProduct } from '@guaranix/shared/api';

/** Units per product id while the front desk builds a sale. */
export type Ticket = ReadonlyMap<string, number>;

export const EMPTY_TICKET: Ticket = new Map();

/** One more unit, never past what is on the shelf. */
export function addUnit(ticket: Ticket, product: StoreProduct): Ticket {
  const current = ticket.get(product.id) ?? 0;
  if (current >= product.stockQuantity) return ticket;
  return new Map(ticket).set(product.id, current + 1);
}

/** One unit less; the line goes away at zero. */
export function removeUnit(ticket: Ticket, productId: string): Ticket {
  const current = ticket.get(productId) ?? 0;
  const next = new Map(ticket);
  if (current <= 1) next.delete(productId);
  else next.set(productId, current - 1);
  return next;
}

export interface TicketLine {
  product: StoreProduct;
  quantity: number;
}

/** Lines in product order, dropping any product that went away or out of sale meanwhile. */
export function ticketLines(ticket: Ticket, products: readonly StoreProduct[]): TicketLine[] {
  return products.flatMap((product) => {
    const quantity = ticket.get(product.id) ?? 0;
    return quantity > 0 && product.isActive ? [{ product, quantity }] : [];
  });
}

export function ticketTotal(lines: readonly TicketLine[]): number {
  return lines.reduce((total, line) => total + line.quantity * line.product.priceGs, 0);
}
