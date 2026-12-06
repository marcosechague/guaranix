import { boxPaymentDetailsSchema, PAYMENT_QR_MAX_BYTES } from '@guaranix/shared';
import { createBoxRouter } from '../../middleware/box-scope';
import { parseBody, readUpload, respond, respondWithFile } from '../../lib/service-route';
import {
  getPaymentDetails,
  readPaymentQr,
  removePaymentQr,
  storePaymentQr,
  updatePaymentDetails,
} from '../../services/payment-details';
import { ANY_ROLE, MANAGERS } from './roles';

const paymentDetails = createBoxRouter();

paymentDetails.get('/', ANY_ROLE, (context) =>
  respond(context, async (service) => ({ details: await getPaymentDetails(service) })),
);

paymentDetails.patch('/', MANAGERS, (context) =>
  respond(context, async (service) => ({
    details: await updatePaymentDetails(service, await parseBody(context, boxPaymentDetailsSchema)),
  })),
);

// The image is the raw request body; the service checks its bytes.
paymentDetails.post('/qr', MANAGERS, (context) =>
  respond(context, async (service) => ({
    details: await storePaymentQr(
      service,
      context.var.services.files,
      await readUpload(context, PAYMENT_QR_MAX_BYTES, 'payment_qr_too_large'),
    ),
  })),
);

paymentDetails.delete('/qr', MANAGERS, (context) =>
  respond(context, async (service) => ({
    details: await removePaymentQr(service, context.var.services.files),
  })),
);

paymentDetails.get('/qr', ANY_ROLE, (context) =>
  respondWithFile(context, (service) => readPaymentQr(service, context.var.services.files)),
);

export const paymentDetailsRoutes = paymentDetails.router;
