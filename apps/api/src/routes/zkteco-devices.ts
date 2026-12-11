import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { readRawText } from '../lib/service-route';
import { ServiceError } from '../services/errors';
import { RATE_LIMITS } from '../services/rate-limit';
import { deviceEndpointOf } from '../services/zkteco-protocol';
import { handleDeviceRequest } from '../services/zkteco-device';
import { ipSubject, rateLimited } from './auth-helpers';

/** Logs come in small batches; anything far bigger is a photo or template we never asked for. */
const DEVICE_BODY_MAX_BYTES = 512 * 1024;

/**
 * Where ZKTeco controllers dial in (ADMS / "cloud server"), listed in
 * `DEVICE_ROUTES` of the auth gate: no session, no Origin. The device's serial
 * is checked against the box's doors first thing (decision 0019). Answers are
 * plain text, the only thing the firmware reads.
 */
export const zktecoDeviceRoutes = new Hono<AppEnv>();

zktecoDeviceRoutes.on(['GET', 'POST'], '/:endpoint', async (context) => {
  const endpoint = deviceEndpointOf(context.req.path);
  if (!endpoint) return context.text('ERROR', 404);
  let body = '';
  if (context.req.method === 'POST') {
    try {
      body = await readRawText(context, DEVICE_BODY_MAX_BYTES);
    } catch (error) {
      if (error instanceof ServiceError) return context.text('OK');
      throw error;
    }
  }
  const response = await handleDeviceRequest(
    context.var.services.database(),
    context.env.AUTH_SECRET,
    {
      method: context.req.method,
      endpoint,
      query: new URL(context.req.url).searchParams,
      body,
    },
    new Date(),
  );
  if (response.status === 401) {
    const limited = await rateLimited(context, RATE_LIMITS.unknownDeviceByIp, ipSubject(context));
    if (limited) return limited;
  }
  return context.text(response.body, response.status);
});
