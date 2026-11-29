import { createHmac, timingSafeEqual } from 'crypto';

/**
 * Token de seguimiento de un ticket para el QR que ve el cliente.
 * Sin estado en la base: id (base36) + firma HMAC. Solo quien recibió el token
 * al emitir el ticket puede consultar su estado; no se pueden adivinar los de otros.
 */
const SIGNATURE_LENGTH = 22;

const secret = (): string =>
  process.env.TRACKING_SECRET || process.env.JWT_SECRET || 'dev-secret-change-me';

const sign = (ticketId: number): string =>
  createHmac('sha256', secret())
    .update(`ticket-tracking:${ticketId}`)
    .digest('base64url')
    .slice(0, SIGNATURE_LENGTH);

export const buildTrackingToken = (ticketId: number): string =>
  `${ticketId.toString(36)}.${sign(ticketId)}`;

/** Devuelve el id del ticket si el token es válido; null si está mal formado o firmado. */
export const parseTrackingToken = (token: string): number | null => {
  if (typeof token !== 'string' || token.length > 64) return null;
  const [idPart, signature, ...rest] = token.split('.');
  if (!idPart || !signature || rest.length > 0) return null;
  if (!/^[0-9a-z]+$/.test(idPart)) return null;

  const ticketId = parseInt(idPart, 36);
  if (!Number.isSafeInteger(ticketId) || ticketId <= 0) return null;

  const expected = Buffer.from(sign(ticketId));
  const received = Buffer.from(signature);
  if (expected.length !== received.length) return null;
  return timingSafeEqual(expected, received) ? ticketId : null;
};
