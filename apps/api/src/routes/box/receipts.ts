import { fileKeySchema, RECEIPT_MAX_BYTES } from '@guaranix/shared';
import { createBoxRouter } from '../../middleware/box-scope';
import { parseParam, readUpload, respond, respondWithFile } from '../../lib/service-route';
import { readReceipt, storeReceipt } from '../../services/receipts';
import { ANY_ROLE } from './roles';

const receipts = createBoxRouter();

// The file is the raw request body (`Content-Type: image/jpeg`, …); the service checks its bytes.
receipts.post('/', ANY_ROLE, (context) =>
  respond(
    context,
    async (service) =>
      storeReceipt(
        service,
        context.var.services.files,
        await readUpload(context, RECEIPT_MAX_BYTES, 'receipt_too_large'),
      ),
    201,
  ),
);

receipts.get('/:key{.+}', ANY_ROLE, (context) =>
  respondWithFile(context, (service) =>
    readReceipt(
      service,
      context.var.services.files,
      parseParam(context, 'key', fileKeySchema, 'receipt'),
    ),
  ),
);

export const receiptRoutes = receipts.router;
