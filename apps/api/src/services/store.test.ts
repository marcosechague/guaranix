import { and, eq } from 'drizzle-orm';
import { auditLogs, boxFeatureOverrides, charges, storeProducts } from '@guaranix/db/schema';
import { addDays } from '@guaranix/shared';
import { storeProductSchema, storeSaleSchema } from '@guaranix/shared/schemas';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { NOW, TODAY, bookingWorld } from '../testing/booking-helpers';
import { expectServiceError } from '../testing/expectations';
import {
  createServiceFixture,
  type ServiceFixture,
  type TestBox,
} from '../testing/service-fixture';
import { createCharge, getCharge } from './charges';
import { recordPayment } from './payments';
import { createStoreProduct, listStoreProducts, updateStoreProduct } from './store-products';
import { listStoreSales } from './store-sale-views';
import { createStoreSale, voidStoreSale } from './store-sales';

let fixture: ServiceFixture;
let world: ReturnType<typeof bookingWorld>;
let otherWorld: ReturnType<typeof bookingWorld>;

async function setStore(box: TestBox, enabled: boolean | null) {
  await fixture.system(async (transaction) => {
    await transaction
      .delete(boxFeatureOverrides)
      .where(
        and(eq(boxFeatureOverrides.boxId, box.boxId), eq(boxFeatureOverrides.feature, 'store')),
      );
    if (enabled !== null) {
      await transaction
        .insert(boxFeatureOverrides)
        .values({ boxId: box.boxId, feature: 'store', enabled });
    }
  });
}

beforeAll(async () => {
  fixture = await createServiceFixture();
  world = bookingWorld(fixture, fixture.boxA);
  otherWorld = bookingWorld(fixture, fixture.boxB);
});

beforeEach(async () => {
  await setStore(fixture.boxA, true);
  await setStore(fixture.boxB, true);
});

afterAll(async () => {
  await fixture.close();
});

let productCounter = 0;

function newProduct(input: Partial<{ priceGs: number; stockQuantity: number }> = {}) {
  productCounter += 1;
  return world.as('box_owner', (context) =>
    createStoreProduct(
      context,
      storeProductSchema.parse({
        name: `Agua ${productCounter}`,
        priceGs: 10_000,
        stockQuantity: 5,
        ...input,
      }),
    ),
  );
}

const sale = (input: Record<string, unknown>) => storeSaleSchema.parse(input);

async function stockOf(productId: string) {
  const [row] = await fixture.system((transaction) =>
    transaction.select().from(storeProducts).where(eq(storeProducts.id, productId)),
  );
  return row?.stockQuantity;
}

describe('store plan feature', () => {
  it('is closed unless the GuaraniX plan or a platform exception includes it', async () => {
    await setStore(fixture.boxA, null);
    await expectServiceError(
      world.as('box_owner', (context) => listStoreProducts(context)),
      'feature_not_included',
    );
    await setStore(fixture.boxA, false);
    await expectServiceError(
      world.as('reception', (context) =>
        createStoreSale(
          context,
          sale({ paymentMethod: 'cash', items: [{ productId: crypto.randomUUID(), quantity: 1 }] }),
        ),
      ),
      'feature_not_included',
    );
  });

  it('ignores a monthly limit: the store is on or off', async () => {
    await fixture.system((transaction) =>
      transaction
        .update(boxFeatureOverrides)
        .set({ monthlyLimit: 0 })
        .where(eq(boxFeatureOverrides.boxId, fixture.boxA.boxId)),
    );
    await expect(
      world.as('reception', (context) => listStoreProducts(context)),
    ).resolves.toBeInstanceOf(Array);
  });
});

describe('store products', () => {
  it('managers load and edit products; the front desk only sees them', async () => {
    const product = await newProduct({ priceGs: 15_000 });
    await expectServiceError(
      world.as('reception', (context) =>
        createStoreProduct(
          context,
          storeProductSchema.parse({ name: 'X', priceGs: 1, stockQuantity: 1 }),
        ),
      ),
      'forbidden',
    );
    await expectServiceError(
      world.as('coach', (context) => listStoreProducts(context)),
      'forbidden',
    );
    const listed = await world.as('reception', (context) => listStoreProducts(context));
    expect(listed.map((row) => row.id)).toContain(product.id);

    const updated = await world.as('box_admin', (context) =>
      updateStoreProduct(
        context,
        product.id,
        storeProductSchema.parse({ name: product.name, priceGs: 18_000, stockQuantity: 9 }),
      ),
    );
    expect(updated).toMatchObject({ priceGs: 18_000, stockQuantity: 9 });
    const audit = await fixture.system((transaction) =>
      transaction.select().from(auditLogs).where(eq(auditLogs.entityId, product.id)),
    );
    expect(audit.map((entry) => entry.action).sort()).toEqual([
      'store_product.created',
      'store_product.updated',
    ]);
  });

  it("a box never sees or sells another box's products", async () => {
    const product = await newProduct();
    const theirs = await otherWorld.as('box_owner', (context) => listStoreProducts(context));
    expect(theirs.map((row) => row.id)).not.toContain(product.id);
    await expectServiceError(
      otherWorld.as('reception', (context) =>
        createStoreSale(
          context,
          sale({ paymentMethod: 'cash', items: [{ productId: product.id, quantity: 1 }] }),
        ),
      ),
      'store_product_not_found',
    );
    expect(await stockOf(product.id)).toBe(5);
  });
});

describe('counter sales', () => {
  it('a cash sale takes the stock and freezes name and price', async () => {
    const water = await newProduct({ priceGs: 10_000, stockQuantity: 5 });
    const bar = await newProduct({ priceGs: 25_000, stockQuantity: 2 });
    const sold = await world.as('reception', (context) =>
      createStoreSale(
        context,
        sale({
          paymentMethod: 'cash',
          reference: 'ignored for cash',
          items: [
            { productId: water.id, quantity: 3 },
            { productId: bar.id, quantity: 1 },
          ],
        }),
      ),
    );
    expect(sold).toMatchObject({
      totalGs: 55_000,
      paymentMethod: 'cash',
      reference: null,
      chargeId: null,
      memberName: null,
      status: 'completed',
    });
    expect(sold.items).toHaveLength(2);
    expect(await stockOf(water.id)).toBe(2);
    expect(await stockOf(bar.id)).toBe(1);
  });

  it('never sells more than the shelf has, and changes nothing when it refuses', async () => {
    const water = await newProduct({ stockQuantity: 5 });
    const bar = await newProduct({ stockQuantity: 1 });
    await expectServiceError(
      world.as('reception', (context) =>
        createStoreSale(
          context,
          sale({
            paymentMethod: 'cash',
            items: [
              { productId: water.id, quantity: 2 },
              { productId: bar.id, quantity: 2 },
            ],
          }),
        ),
      ),
      'store_out_of_stock',
    );
    expect(await stockOf(water.id)).toBe(5);
    expect(await stockOf(bar.id)).toBe(1);
  });

  it('does not sell retired products', async () => {
    const product = await newProduct();
    await world.as('box_owner', (context) =>
      updateStoreProduct(
        context,
        product.id,
        storeProductSchema.parse({ ...product, isActive: false }),
      ),
    );
    await expectServiceError(
      world.as('reception', (context) =>
        createStoreSale(
          context,
          sale({ paymentMethod: 'cash', items: [{ productId: product.id, quantity: 1 }] }),
        ),
      ),
      'store_product_inactive',
    );
  });

  it('a transfer keeps its operation number and the member who paid', async () => {
    const product = await newProduct();
    const someone = await world.memberWith();
    const sold = await world.as('reception', (context) =>
      createStoreSale(
        context,
        sale({
          paymentMethod: 'bank_transfer',
          memberId: someone.member.id,
          reference: 'OP-123',
          items: [{ productId: product.id, quantity: 1 }],
        }),
      ),
    );
    expect(sold).toMatchObject({
      reference: 'OP-123',
      memberId: someone.member.id,
      chargeId: null,
    });
    expect(sold.memberName).toContain('Member');
  });

  it('charging a sale to the fee needs a member', async () => {
    const product = await newProduct();
    expect(
      storeSaleSchema.safeParse({
        paymentMethod: 'member_charge',
        items: [{ productId: product.id, quantity: 1 }],
      }).success,
    ).toBe(false);
    await expectServiceError(
      world.as('reception', (context) =>
        createStoreSale(context, {
          memberId: null,
          paymentMethod: 'member_charge',
          reference: null,
          items: [{ productId: product.id, quantity: 1 }],
        }),
      ),
      'member_required',
    );
  });
});

describe('charging a sale to the member', () => {
  async function chargeTo(memberId: string, quantity = 2) {
    const product = await newProduct({ priceGs: 12_000 });
    const sold = await world.as('reception', (context) =>
      createStoreSale(
        context,
        sale({
          paymentMethod: 'member_charge',
          memberId,
          items: [{ productId: product.id, quantity }],
        }),
      ),
    );
    if (!sold.chargeId) throw new Error('The sale should have a charge');
    const charge = await world.as('reception', (context) =>
      getCharge(context, sold.chargeId ?? ''),
    );
    return { sold, charge, product };
  }

  it('adds an open charge that falls due with their next fee', async () => {
    const someone = await world.memberWith();
    await world.as('reception', (context) =>
      createCharge(context, {
        memberId: someone.member.id,
        memberPlanId: null,
        description: 'Cuota abril',
        amountGs: 300_000,
        dueOn: addDays(TODAY, 5),
        status: 'open',
      }),
    );
    const { sold, charge } = await chargeTo(someone.member.id);
    expect(charge).toMatchObject({
      memberId: someone.member.id,
      amountGs: 24_000,
      status: 'open',
      dueOn: addDays(TODAY, 5),
    });
    expect(charge.description).toContain('2 × Agua');
    expect(sold.paymentMethod).toBe('member_charge');
  });

  it('falls due when their plan ends if no fee is pending, or today without a plan', async () => {
    const plan = await world.createPlanOf({ kind: 'unlimited', priceGs: 0 });
    const withPlan = await world.memberWith(plan, addDays(TODAY, -10));
    const { charge } = await chargeTo(withPlan.member.id);
    expect(charge.dueOn).toBe(withPlan.memberPlan?.endsOn);

    const withoutPlan = await world.memberWith();
    const { charge: today } = await chargeTo(withoutPlan.member.id);
    expect(today.dueOn).toBe(TODAY);
  });

  it('voiding the sale puts the stock back and voids the charge', async () => {
    const someone = await world.memberWith();
    const { sold, product } = await chargeTo(someone.member.id, 2);
    expect(await stockOf(product.id)).toBe(3);
    await expectServiceError(
      world.as('reception', (context) => voidStoreSale(context, sold.id)),
      'forbidden',
    );
    const voided = await world.as('box_admin', (context) => voidStoreSale(context, sold.id));
    expect(voided.status).toBe('void');
    expect(await stockOf(product.id)).toBe(5);
    const [charge] = await fixture.system((transaction) =>
      transaction
        .select()
        .from(charges)
        .where(eq(charges.id, sold.chargeId ?? '')),
    );
    expect(charge?.status).toBe('void');
    await expectServiceError(
      world.as('box_owner', (context) => voidStoreSale(context, sold.id)),
      'store_sale_not_completed',
    );
  });

  it('does not void a sale whose charge the member already paid', async () => {
    const someone = await world.memberWith();
    const { sold, charge, product } = await chargeTo(someone.member.id, 1);
    await world.as('reception', (context) =>
      recordPayment(context, {
        memberId: someone.member.id,
        chargeId: charge.id,
        amountGs: 5_000,
        method: 'cash',
        paidAt: NOW,
        reference: null,
        receiptFileKey: null,
        notes: null,
      }),
    );
    await expectServiceError(
      world.as('box_owner', (context) => voidStoreSale(context, sold.id)),
      'charge_has_payments',
    );
    expect(await stockOf(product.id)).toBe(4);
  });
});

describe('sales list', () => {
  it("shows the day's sales with totals per way of paying, voided ones left out", async () => {
    const product = await newProduct({ priceGs: 7_000, stockQuantity: 50 });
    const someone = await world.memberWith();
    const sell = (paymentMethod: string, memberId: string | null = null) =>
      world.as('reception', (context) =>
        createStoreSale(
          context,
          sale({ paymentMethod, memberId, items: [{ productId: product.id, quantity: 1 }] }),
        ),
      );
    const before = await world.as('reception', (context) =>
      listStoreSales(context, { from: TODAY, to: TODAY }),
    );
    await sell('cash');
    const mistake = await sell('cash');
    await sell('bank_transfer');
    await sell('member_charge', someone.member.id);
    await world.as('box_owner', (context) => voidStoreSale(context, mistake.id));

    const today = await world.as('reception', (context) =>
      listStoreSales(context, { from: TODAY, to: TODAY }),
    );
    expect(today.sales.length - before.sales.length).toBe(4);
    expect(today.totals.cash - before.totals.cash).toBe(7_000);
    expect(today.totals.bank_transfer - before.totals.bank_transfer).toBe(7_000);
    expect(today.totals.member_charge - before.totals.member_charge).toBe(7_000);

    const tomorrow = await world.as('reception', (context) =>
      listStoreSales(context, { from: addDays(TODAY, 1), to: addDays(TODAY, 1) }),
    );
    expect(tomorrow.sales).toEqual([]);
    const theirs = await otherWorld.as('box_owner', (context) =>
      listStoreSales(context, { from: TODAY, to: TODAY }),
    );
    expect(theirs.sales).toEqual([]);
    await expectServiceError(
      world.as('reception', (context) =>
        listStoreSales(context, { from: TODAY, to: addDays(TODAY, 100) }),
      ),
      'date_range_invalid',
    );
  });
});
