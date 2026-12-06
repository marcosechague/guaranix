import { users } from '@guaranix/db/schema';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { userIn } from './card-payments-helpers';
import { createHarness, type Harness, signedUpBrowser } from './harness';

let harness: Harness;

beforeAll(async () => {
  harness = await createHarness();
}, 60_000);

afterAll(async () => {
  await harness.close();
});

async function setStoreForBoxA(enabled: boolean) {
  const admin = await signedUpBrowser(harness);
  await harness.database
    .update(users)
    .set({ isPlatformAdmin: true })
    .where(eq(users.id, admin.session.user.id));
  const response = await admin.browser.put(`/platform/boxes/${harness.boxA.boxId}/features/store`, {
    enabled,
    monthlyLimit: null,
  });
  expect(response.status).toBe(200);
}

const storeEnabledOf = async (browser: Awaited<ReturnType<typeof userIn>>['browser']) =>
  ((await (await browser.get('/box/current')).json()) as { box: { storeEnabled: boolean } }).box
    .storeEnabled;

describe('store routes', () => {
  it('open only with the plan feature, and only to the front desk', async () => {
    const owner = await userIn(harness, 'box_owner');
    const reception = await userIn(harness, 'reception');
    const member = await userIn(harness, 'member');

    expect(await storeEnabledOf(owner.browser)).toBe(false);
    const closed = await owner.browser.get('/box/store/products');
    expect(closed.status).toBe(422);
    expect(await closed.json()).toEqual({ error: 'feature_not_included' });

    await setStoreForBoxA(true);
    expect(await storeEnabledOf(owner.browser)).toBe(true);

    const created = await owner.browser.post('/box/store/products', {
      name: 'Agua',
      priceGs: 7000,
      stockQuantity: 3,
    });
    expect(created.status).toBe(201);
    const { product } = (await created.json()) as { product: { id: string } };

    expect((await reception.browser.post('/box/store/products', { name: 'X' })).status).toBe(403);
    expect((await member.browser.get('/box/store/products')).status).toBe(403);

    const sold = await reception.browser.post('/box/store/sales', {
      paymentMethod: 'cash',
      items: [{ productId: product.id, quantity: 2 }],
    });
    expect(sold.status).toBe(201);
    expect(await sold.json()).toMatchObject({ sale: { totalGs: 14_000, status: 'completed' } });

    const tooMany = await reception.browser.post('/box/store/sales', {
      paymentMethod: 'cash',
      items: [{ productId: product.id, quantity: 2 }],
    });
    expect(tooMany.status).toBe(409);
    expect(await tooMany.json()).toEqual({ error: 'store_out_of_stock' });

    await setStoreForBoxA(false);
    expect((await reception.browser.get('/box/store/products')).status).toBe(422);
  });
});
