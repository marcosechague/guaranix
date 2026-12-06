import { listStoreSalesQuerySchema, storeProductSchema, storeSaleSchema } from '@guaranix/shared';
import { createBoxRouter } from '../../middleware/box-scope';
import { idParam, parseBody, parseQuery, respond } from '../../lib/service-route';
import {
  createStoreProduct,
  listStoreProducts,
  updateStoreProduct,
} from '../../services/store-products';
import { listStoreSales } from '../../services/store-sale-views';
import { createStoreSale, voidStoreSale } from '../../services/store-sales';
import { FRONT_DESK, MANAGERS } from './roles';

// Every service also checks that the box's plan includes the store.
const store = createBoxRouter();

store.get('/products', FRONT_DESK, (context) =>
  respond(context, async (service) => ({ products: await listStoreProducts(service) })),
);

store.post('/products', MANAGERS, (context) =>
  respond(
    context,
    async (service) => ({
      product: await createStoreProduct(service, await parseBody(context, storeProductSchema)),
    }),
    201,
  ),
);

store.put('/products/:productId', MANAGERS, (context) =>
  respond(context, async (service) => {
    const productId = idParam(context, 'productId', 'store_product');
    const input = await parseBody(context, storeProductSchema);
    return { product: await updateStoreProduct(service, productId, input) };
  }),
);

store.get('/sales', FRONT_DESK, (context) =>
  respond(context, (service) =>
    listStoreSales(service, parseQuery(context, listStoreSalesQuerySchema)),
  ),
);

store.post('/sales', FRONT_DESK, (context) =>
  respond(
    context,
    async (service) => ({
      sale: await createStoreSale(service, await parseBody(context, storeSaleSchema)),
    }),
    201,
  ),
);

store.post('/sales/:saleId/void', MANAGERS, (context) =>
  respond(context, async (service) => ({
    sale: await voidStoreSale(service, idParam(context, 'saleId', 'store_sale')),
  })),
);

export const storeRoutes = store.router;
