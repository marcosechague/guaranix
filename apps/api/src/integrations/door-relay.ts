import type { RelayProvider } from '@guaranix/shared/domain';

/** Everything needed to pulse one door's relay, with its secret already opened. */
export interface RelayTarget {
  provider: RelayProvider;
  endpoint: string;
  deviceId: string | null;
  channel: number;
  secret: string;
}

/**
 * Releases a door for a few seconds by closing the relay wired to its
 * open-button input. Swappable, so tests never reach Shelly.
 */
export interface DoorRelay {
  pulse(target: RelayTarget, seconds: number): Promise<void>;
}

export class DoorRelayError extends Error {
  constructor(readonly code: 'relay_unreachable' | 'relay_rejected') {
    super(code);
    this.name = 'DoorRelayError';
  }
}

/** A turnstile that does not turn within this long is not going to: say so instead of hanging. */
const TIMEOUT_MS = 6000;

async function send(fetchImpl: typeof fetch, url: string, init: RequestInit): Promise<void> {
  let response: Response;
  try {
    response = await fetchImpl(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new DoorRelayError('relay_unreachable');
  }
  // Never log the body or the URL: the Shelly key travels in the query string.
  if (!response.ok) throw new DoorRelayError('relay_rejected');
}

/**
 * Shelly Cloud Control API v2: the relay turns on and Shelly's cloud turns it
 * off after `toggle_after` seconds, so the door closes again even if this
 * request is the last thing we send.
 */
function pulseShelly(fetchImpl: typeof fetch, target: RelayTarget, seconds: number) {
  const url = new URL('/v2/devices/api/set/switch', target.endpoint);
  url.searchParams.set('auth_key', target.secret);
  return send(fetchImpl, url.toString(), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      id: target.deviceId,
      channel: target.channel,
      on: true,
      toggle_after: seconds,
    }),
  });
}

/**
 * Any other relay or a small bridge in the box: a POST with the secret as a
 * bearer token and how long to hold the door open.
 */
function pulseWebhook(fetchImpl: typeof fetch, target: RelayTarget, seconds: number) {
  return send(fetchImpl, target.endpoint, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${target.secret}`,
    },
    body: JSON.stringify({ action: 'open', channel: target.channel, seconds }),
  });
}

export function createDoorRelay(fetchImpl: typeof fetch = fetch): DoorRelay {
  return {
    pulse(target, seconds) {
      return target.provider === 'shelly_cloud'
        ? pulseShelly(fetchImpl, target, seconds)
        : pulseWebhook(fetchImpl, target, seconds);
    },
  };
}
