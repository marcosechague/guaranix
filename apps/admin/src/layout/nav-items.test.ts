import { describe, expect, it } from 'vitest';
import { Ticket } from 'lucide-react';
import { NAV_ITEMS, PHONE_TAB_LIMIT, navItemsFor, splitForPhone } from './nav-items';

describe('splitForPhone', () => {
  it('keeps the phone bar to one row and loses no section', () => {
    const { tabs, more } = splitForPhone(NAV_ITEMS);
    expect(tabs.length).toBeLessThanOrEqual(PHONE_TAB_LIMIT);
    expect([...tabs, ...more].map((item) => item.to).sort()).toEqual(
      NAV_ITEMS.map((item) => item.to).sort(),
    );
  });

  it('sends new sections to "Más" unless they ask for a tab, and caps the tabs', () => {
    const extra = Array.from({ length: 3 }, (_, index) => ({
      to: `/extra-${index}`,
      label: `Extra ${index}`,
      icon: Ticket,
      phoneTab: true as const,
    }));
    const { tabs, more } = splitForPhone([...NAV_ITEMS, ...extra]);
    expect(tabs).toHaveLength(PHONE_TAB_LIMIT);
    expect(more.map((item) => item.to)).toContain('/extra-2');
  });
});

describe('navItemsFor', () => {
  const paths = (items: readonly { to: string }[]) => items.map((item) => item.to);

  it('hides the entrance when the box turned it off, and only then', () => {
    const on = { desk: true, coach: true, wallQr: false, staff: true };
    expect(paths(navItemsFor(on, true, true, true))).toEqual(paths(NAV_ITEMS));
    expect(paths(navItemsFor(undefined, true, true, true))).toEqual(paths(NAV_ITEMS));
    expect(paths(navItemsFor({ ...on, desk: false }))).not.toContain('/entrada');
  });

  it('shows "Mi QR de llegada" only with the staff mode on', () => {
    const on = { desk: true, coach: true, wallQr: false, staff: true };
    expect(paths(navItemsFor(on))).toContain('/mi-qr');
    expect(paths(navItemsFor({ ...on, staff: false }))).not.toContain('/mi-qr');
  });

  it('hides the WOD for boxes that turned it off', () => {
    const on = { desk: true, coach: true, wallQr: false, staff: true };
    expect(paths(navItemsFor(on, true))).toContain('/wod');
    expect(paths(navItemsFor(on, undefined))).toContain('/wod');
    expect(paths(navItemsFor(on, false))).not.toContain('/wod');
  });

  it('shows "Accesos" only once the box has a turnstile', () => {
    const on = { desk: true, coach: true, wallQr: false, staff: true };
    expect(paths(navItemsFor(on, true, true))).toContain('/accesos');
    expect(paths(navItemsFor(on, true, false))).not.toContain('/accesos');
  });

  it('shows "Reportes" only to owners and administrators', () => {
    const on = { desk: true, coach: true, wallQr: false, staff: true };
    expect(paths(navItemsFor(on, true, true, true))).toContain('/reportes');
    expect(paths(navItemsFor(on, true, true, false))).not.toContain('/reportes');
  });
});
