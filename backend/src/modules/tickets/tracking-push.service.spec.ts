jest.mock('web-push', () => ({ setVapidDetails: jest.fn(), sendNotification: jest.fn() }));

import * as webpush from 'web-push';
import { BadRequestException, NotFoundException } from '@nestjs/common';

import { Status } from '../../common/enums/status.enum';
import { buildTrackingToken } from '../../common/tracking-token';
import { isAllowedPushEndpoint, TrackingPushService } from './tracking-push.service';

const send = webpush.sendNotification as jest.Mock;
const NOW = new Date('2026-11-29T15:00:00Z');
const ENDPOINT = 'https://fcm.googleapis.com/fcm/send/abc';

const ticket = (over: Record<string, any> = {}) => ({
  id: 10,
  number: 'C-042',
  status: Status.WAITING,
  createdAt: new Date('2026-11-29T14:00:00Z'),
  operator: null,
  ...over,
});

const sub = (over: Record<string, any> = {}) => ({
  id: 1, ticketId: 10, endpoint: ENDPOINT, p256dh: 'k', auth: 'a', notifiedNearAt: null, notifiedCalledAt: null, ...over,
});

const build = (tickets: any[], subs: any[], ahead = 5) => {
  const subsRepo: any = {
    find: jest.fn().mockResolvedValue(subs),
    findOne: jest.fn().mockResolvedValue(null),
    count: jest.fn().mockResolvedValue(0),
    create: jest.fn((x) => x),
    save: jest.fn(async (x) => x),
    delete: jest.fn().mockResolvedValue(undefined),
  };
  const ticketsRepo: any = {
    find: jest.fn().mockResolvedValue(tickets),
    findOne: jest.fn().mockResolvedValue(tickets[0] ?? null),
  };
  const tracking: any = { countAhead: jest.fn().mockResolvedValue(ahead) };
  return { service: new TrackingPushService(subsRepo, ticketsRepo, tracking), subsRepo, tracking };
};

describe('TrackingPushService', () => {
  beforeEach(() => {
    process.env.VAPID_PUBLIC_KEY = 'pub';
    process.env.VAPID_PRIVATE_KEY = 'priv';
    delete process.env.TRACKING_PUSH_AHEAD;
    send.mockReset().mockResolvedValue({});
  });
  afterAll(() => {
    delete process.env.VAPID_PUBLIC_KEY;
    delete process.env.VAPID_PRIVATE_KEY;
  });

  it('solo acepta endpoints de push services conocidos', () => {
    expect(isAllowedPushEndpoint(ENDPOINT)).toBe(true);
    expect(isAllowedPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/x')).toBe(true);
    expect(isAllowedPushEndpoint('https://web.push.apple.com/x')).toBe(true);
    expect(isAllowedPushEndpoint('http://fcm.googleapis.com/x')).toBe(false);
    expect(isAllowedPushEndpoint('https://evil.com/x')).toBe(false);
    expect(isAllowedPushEndpoint('https://googleapis.com.evil.com/x')).toBe(false);
    expect(isAllowedPushEndpoint('https://127.0.0.1/x')).toBe(false);
    expect(isAllowedPushEndpoint('https://u:p@fcm.googleapis.com/x')).toBe(false);
    expect(isAllowedPushEndpoint('nada')).toBe(false);
  });

  it('sin claves VAPID los avisos quedan deshabilitados', async () => {
    delete process.env.VAPID_PUBLIC_KEY;
    const { service } = build([ticket()], []);
    expect(service.publicKey()).toBeNull();
    await expect(service.subscribe(buildTrackingToken(10), { endpoint: ENDPOINT, keys: { p256dh: 'k', auth: 'a' } })).rejects.toBeInstanceOf(NotFoundException);
    await service.tick();
    expect(send).not.toHaveBeenCalled();
  });

  it('avisa "falta poco" una sola vez cuando entra en el umbral', async () => {
    const s = sub();
    const { service } = build([ticket()], [s], 3);
    await service.processAll(NOW);
    expect(send).toHaveBeenCalledTimes(1);
    expect(JSON.parse(send.mock.calls[0][1])).toMatchObject({ kind: 'near', body: expect.stringContaining('Faltan 3 turnos') });
    expect(s.notifiedNearAt).toEqual(NOW);
    await service.processAll(NOW);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('si todavía faltan muchos, no avisa', async () => {
    const { service } = build([ticket()], [sub()], 8);
    await service.processAll(NOW);
    expect(send).not.toHaveBeenCalled();
  });

  it('cuando lo llaman avisa con el puesto', async () => {
    const s = sub({ notifiedNearAt: NOW });
    const { service } = build([ticket({ status: Status.CALLED, operator: { position: 'Caja 2' } })], [s]);
    await service.processAll(NOW);
    expect(JSON.parse(send.mock.calls[0][1])).toMatchObject({ kind: 'called', title: '¡Es tu turno!', body: expect.stringContaining('Caja 2') });
    expect(s.notifiedCalledAt).toEqual(NOW);
  });

  it('si el envío falla temporalmente no marca el aviso y reintenta', async () => {
    send.mockRejectedValueOnce(new Error('timeout'));
    const s = sub();
    const { service } = build([ticket()], [s], 1);
    await service.processAll(NOW);
    expect(s.notifiedNearAt).toBeNull();
    await service.processAll(NOW);
    expect(s.notifiedNearAt).toEqual(NOW);
  });

  it('si el navegador ya no existe (410) borra la suscripción', async () => {
    send.mockRejectedValueOnce(Object.assign(new Error('gone'), { statusCode: 410 }));
    const { service, subsRepo } = build([ticket()], [sub()], 1);
    await service.processAll(NOW);
    expect(subsRepo.delete).toHaveBeenCalledWith(1);
  });

  it('limpia suscripciones de turnos terminados o vencidos', async () => {
    const { service, subsRepo } = build(
      [ticket({ id: 10, status: Status.COMPLETED }), ticket({ id: 11, createdAt: new Date('2026-11-26T10:00:00Z') })],
      [sub({ id: 1, ticketId: 10 }), sub({ id: 2, ticketId: 11 })],
    );
    await service.processAll(NOW);
    expect(subsRepo.delete).toHaveBeenCalledWith(1);
    expect(subsRepo.delete).toHaveBeenCalledWith(2);
    expect(send).not.toHaveBeenCalled();
  });

  it('al suscribirse estando ya cerca no manda un aviso inmediato', async () => {
    const { service, subsRepo } = build([ticket()], [], 2);
    await service.subscribe(buildTrackingToken(10), { endpoint: ENDPOINT, keys: { p256dh: 'k', auth: 'a' } }, NOW);
    expect(subsRepo.save).toHaveBeenCalledWith(expect.objectContaining({ notifiedNearAt: NOW, notifiedCalledAt: null }));
  });

  it('rechaza endpoint ajeno, token inválido y turnos terminados', async () => {
    const input = { endpoint: ENDPOINT, keys: { p256dh: 'k', auth: 'a' } };
    const { service } = build([ticket()], []);
    await expect(service.subscribe(buildTrackingToken(10), { ...input, endpoint: 'https://evil.com/x' })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.subscribe('basura', input)).rejects.toBeInstanceOf(NotFoundException);
    const done = build([ticket({ status: Status.COMPLETED })], []);
    await expect(done.service.subscribe(buildTrackingToken(10), input, NOW)).rejects.toBeInstanceOf(BadRequestException);
  });
});
