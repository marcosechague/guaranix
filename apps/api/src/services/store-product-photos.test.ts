import { and, eq } from 'drizzle-orm';
import { boxFeatureOverrides } from '@guaranix/db/schema';
import { storeProductSchema } from '@guaranix/shared/schemas';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createMemoryFileStorage } from '../integrations/file-storage';
import { expectServiceError } from '../testing/expectations';
import { createServiceFixture, type ServiceFixture } from '../testing/service-fixture';
import { readProductPhoto, removeProductPhoto, storeProductPhoto } from './store-product-photos';
import { createStoreProduct } from './store-products';

const files = createMemoryFileStorage();
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const PDF = new Uint8Array(new TextEncoder().encode('%PDF-1.7 not a photo'));

let fixture: ServiceFixture;

beforeAll(async () => {
  fixture = await createServiceFixture();
  await fixture.system((transaction) =>
    transaction.insert(boxFeatureOverrides).values([
      { boxId: fixture.boxA.boxId, feature: 'store', enabled: true },
      { boxId: fixture.boxB.boxId, feature: 'store', enabled: true },
    ]),
  );
});

afterAll(async () => {
  await fixture.close();
});

const newProduct = () =>
  fixture.as(fixture.boxA, 'box_owner', (context) =>
    createStoreProduct(
      context,
      storeProductSchema.parse({ name: 'Remera', priceGs: 120_000, stockQuantity: 3 }),
    ),
  );

describe('store product photos', () => {
  it('stores a photo under the box, replaces it and deletes the old file', async () => {
    const product = await newProduct();
    expect(product.photoVersion).toBeNull();
    const first = await fixture.as(fixture.boxA, 'box_admin', (context) =>
      storeProductPhoto(context, files, product.id, PNG.buffer),
    );
    expect(first.photoVersion).toEqual(expect.any(String));
    const folder = `boxes/${fixture.boxA.boxId}/store-products/${product.id}/`;
    expect(files.keys().filter((key) => key.startsWith(folder))).toHaveLength(1);

    const second = await fixture.as(fixture.boxA, 'box_owner', (context) =>
      storeProductPhoto(context, files, product.id, PNG.buffer),
    );
    expect(second.photoVersion).not.toBe(first.photoVersion);
    expect(files.keys().filter((key) => key.startsWith(folder))).toHaveLength(1);

    const file = await fixture.as(fixture.boxA, 'reception', (context) =>
      readProductPhoto(context, files, product.id),
    );
    expect(file.contentType).toBe('image/png');

    const removed = await fixture.as(fixture.boxA, 'box_owner', (context) =>
      removeProductPhoto(context, files, product.id),
    );
    expect(removed.photoVersion).toBeNull();
    expect(files.keys().filter((key) => key.startsWith(folder))).toHaveLength(0);
    await expectServiceError(
      fixture.as(fixture.boxA, 'reception', (context) =>
        readProductPhoto(context, files, product.id),
      ),
      'store_photo_not_found',
    );
  });

  it('only takes real images, and only from managers', async () => {
    const product = await newProduct();
    await expectServiceError(
      fixture.as(fixture.boxA, 'box_owner', (context) =>
        storeProductPhoto(context, files, product.id, PDF.buffer),
      ),
      'store_photo_type',
    );
    await expectServiceError(
      fixture.as(fixture.boxA, 'box_owner', (context) =>
        storeProductPhoto(context, files, product.id, new ArrayBuffer(0)),
      ),
      'store_photo_empty',
    );
    await expectServiceError(
      fixture.as(fixture.boxA, 'reception', (context) =>
        storeProductPhoto(context, files, product.id, PNG.buffer),
      ),
      'forbidden',
    );
    await expectServiceError(
      fixture.as(fixture.boxA, 'coach', (context) => readProductPhoto(context, files, product.id)),
      'forbidden',
    );
  });

  it("never reaches another box's product or works with the store off", async () => {
    const product = await newProduct();
    await fixture.as(fixture.boxA, 'box_owner', (context) =>
      storeProductPhoto(context, files, product.id, PNG.buffer),
    );
    await expectServiceError(
      fixture.as(fixture.boxB, 'box_owner', (context) =>
        readProductPhoto(context, files, product.id),
      ),
      'store_product_not_found',
    );
    await expectServiceError(
      fixture.as(fixture.boxB, 'box_owner', (context) =>
        storeProductPhoto(context, files, product.id, PNG.buffer),
      ),
      'store_product_not_found',
    );
    await fixture.system((transaction) =>
      transaction
        .update(boxFeatureOverrides)
        .set({ enabled: false })
        .where(
          and(
            eq(boxFeatureOverrides.boxId, fixture.boxA.boxId),
            eq(boxFeatureOverrides.feature, 'store'),
          ),
        ),
    );
    await expectServiceError(
      fixture.as(fixture.boxA, 'reception', (context) =>
        readProductPhoto(context, files, product.id),
      ),
      'feature_not_included',
    );
  });
});
