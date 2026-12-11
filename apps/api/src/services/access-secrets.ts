import { openSecret, sealSecret } from '@guaranix/ai';
import { hmacSha256Bytes } from '../lib/crypto';

/**
 * Relay secrets (a Shelly auth key, a webhook token) are sealed with a key
 * derived from AUTH_SECRET, so turning on a door needs no new deploy secret.
 * Rotating AUTH_SECRET means typing the relay secrets again, the same as
 * reprinting the wall posters.
 */
async function masterKey(authSecret: string): Promise<string> {
  const bytes = await hmacSha256Bytes(authSecret, 'guaranix:access-door-secrets:v1');
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

// Bound to the door: a sealed secret copied to another row does not open.
const sealContext = (boxId: string, doorId: string) => `access-door:${boxId}:${doorId}`;

export async function sealRelaySecret(
  authSecret: string,
  boxId: string,
  doorId: string,
  secret: string,
): Promise<string> {
  return sealSecret(await masterKey(authSecret), secret, sealContext(boxId, doorId));
}

export async function openRelaySecret(
  authSecret: string,
  boxId: string,
  doorId: string,
  sealed: string,
): Promise<string> {
  return openSecret(await masterKey(authSecret), sealed, sealContext(boxId, doorId));
}
