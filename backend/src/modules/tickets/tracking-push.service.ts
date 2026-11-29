import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash } from 'crypto';
import * as webpush from 'web-push';
import { In, Repository } from 'typeorm';

import { Ticket } from '../../entities/ticket.entity';
import { TrackingPushSubscription } from '../../entities/tracking-push-subscription.entity';
import { Status } from '../../common/enums/status.enum';
import { buildTrackingToken, parseTrackingToken } from '../../common/tracking-token';
import { TicketTrackingService } from './ticket-tracking.service';

const TRACKING_TTL_HOURS = 48;
const MAX_SUBSCRIPTIONS_PER_TICKET = 5;
const DEFAULT_NEAR_AHEAD = 3;

/**
 * El servidor le habla al push service del navegador, así que el endpoint que manda el
 * cliente tiene que ser de uno conocido: si no, cualquiera nos haría pegarle a una URL ajena.
 */
const ALLOWED_PUSH_HOST_SUFFIXES = [
  'googleapis.com', // Chrome / Android (FCM)
  'push.services.mozilla.com', // Firefox
  'push.apple.com', // Safari / iOS
  'notify.windows.com', // Edge
];

export type PushSubscriptionInput = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
};

export type PushPayload = { title: string; body: string; url: string; tag: string; kind: 'near' | 'called' };

const FINISHED: Status[] = [Status.COMPLETED, Status.CANCELLED, Status.DAILY_CLOSED];
const BEING_SERVED: Status[] = [Status.CALLED, Status.IN_PROGRESS];

export function isAllowedPushEndpoint(endpoint: string, extraHosts: string[] = []): boolean {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' || url.username || url.password) return false;
  const host = url.hostname.toLowerCase();
  return [...ALLOWED_PUSH_HOST_SUFFIXES, ...extraHosts].some((suffix) => host === suffix || host.endsWith(`.${suffix}`));
}

@Injectable()
export class TrackingPushService {
  private readonly logger = new Logger(TrackingPushService.name);
  private running = false;

  constructor(
    @InjectRepository(TrackingPushSubscription) private readonly subs: Repository<TrackingPushSubscription>,
    @InjectRepository(Ticket) private readonly tickets: Repository<Ticket>,
    private readonly tracking: TicketTrackingService,
  ) {
    if (this.isEnabled()) {
      webpush.setVapidDetails(
        process.env.VAPID_SUBJECT || 'mailto:soporte@driza.com.ar',
        process.env.VAPID_PUBLIC_KEY as string,
        process.env.VAPID_PRIVATE_KEY as string,
      );
    }
  }

  isEnabled(): boolean {
    return Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
  }

  publicKey(): string | null {
    return this.isEnabled() ? (process.env.VAPID_PUBLIC_KEY as string) : null;
  }

  private nearAhead(): number {
    const n = Number(process.env.TRACKING_PUSH_AHEAD);
    return Number.isInteger(n) && n >= 0 ? n : DEFAULT_NEAR_AHEAD;
  }

  private extraHosts(): string[] {
    return (process.env.TRACKING_PUSH_ALLOWED_HOSTS ?? '')
      .split(',')
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean);
  }

  private hash(endpoint: string): string {
    return createHash('sha256').update(endpoint).digest('hex');
  }

  private async loadTicket(token: string, now: Date): Promise<Ticket> {
    const ticketId = parseTrackingToken(token);
    if (!ticketId) throw new NotFoundException('Seguimiento no disponible');
    const ticket = await this.tickets.findOne({ where: { id: ticketId } });
    if (!ticket || now.getTime() - new Date(ticket.createdAt).getTime() > TRACKING_TTL_HOURS * 3_600_000) {
      throw new NotFoundException('Seguimiento no disponible');
    }
    return ticket;
  }

  async subscribe(token: string, input: PushSubscriptionInput, now: Date = new Date()): Promise<void> {
    if (!this.isEnabled()) throw new NotFoundException('Los avisos no están habilitados');
    if (!isAllowedPushEndpoint(input.endpoint, this.extraHosts())) {
      throw new BadRequestException('Endpoint de notificaciones no permitido');
    }
    const ticket = await this.loadTicket(token, now);
    if (FINISHED.includes(ticket.status)) throw new BadRequestException('Este turno ya terminó');

    const endpointHash = this.hash(input.endpoint);
    const existing = await this.subs.findOne({ where: { ticketId: ticket.id, endpointHash } });
    if (existing) {
      // Mismo navegador que vuelve a activar: se actualizan las claves y se conservan los avisos ya enviados.
      existing.endpoint = input.endpoint;
      existing.p256dh = input.keys.p256dh;
      existing.auth = input.keys.auth;
      await this.subs.save(existing);
      return;
    }
    if ((await this.subs.count({ where: { ticketId: ticket.id } })) >= MAX_SUBSCRIPTIONS_PER_TICKET) {
      throw new BadRequestException('Demasiados dispositivos para este turno');
    }

    // Si ya está cerca (o ya lo llamaron) al activar, no se manda un aviso de algo que ya pasó.
    const beingServed = BEING_SERVED.includes(ticket.status);
    const alreadyNear =
      ticket.status === Status.WAITING && (await this.tracking.countAhead(ticket)) <= this.nearAhead();
    await this.subs.save(
      this.subs.create({
        ticketId: ticket.id,
        endpointHash,
        endpoint: input.endpoint,
        p256dh: input.keys.p256dh,
        auth: input.keys.auth,
        notifiedNearAt: beingServed || alreadyNear ? now : null,
        notifiedCalledAt: beingServed ? now : null,
      }),
    );
  }

  async unsubscribe(token: string, endpoint: string): Promise<void> {
    const ticketId = parseTrackingToken(token);
    if (!ticketId) return;
    await this.subs.delete({ ticketId, endpointHash: this.hash(endpoint) });
  }

  @Interval(10_000)
  async tick(): Promise<void> {
    if (!this.isEnabled() || this.running) return;
    this.running = true;
    try {
      await this.processAll(new Date());
    } catch (error) {
      this.logger.error('Falló el chequeo de avisos', error instanceof Error ? error.stack : String(error));
    } finally {
      this.running = false;
    }
  }

  /** Revisa todas las suscripciones vivas y manda los avisos que correspondan (una sola vez cada uno). */
  async processAll(now: Date): Promise<void> {
    const all = await this.subs.find();
    if (all.length === 0) return;

    const tickets = await this.tickets.find({
      where: { id: In([...new Set(all.map((s) => s.ticketId))]) },
      relations: { operator: true },
    });
    const byId = new Map(tickets.map((t) => [t.id, t]));
    const aheadCache = new Map<number, number>();

    for (const sub of all) {
      const ticket = byId.get(sub.ticketId);
      const expired =
        !ticket || now.getTime() - new Date(ticket.createdAt).getTime() > TRACKING_TTL_HOURS * 3_600_000;
      if (expired || FINISHED.includes(ticket.status)) {
        await this.subs.delete(sub.id);
        continue;
      }

      if (BEING_SERVED.includes(ticket.status)) {
        if (sub.notifiedCalledAt) continue;
        const station = ticket.operator?.position;
        const sent = await this.push(sub, {
          kind: 'called',
          title: '¡Es tu turno!',
          body: station ? `Turno ${ticket.number}: pasá por ${station}.` : `Turno ${ticket.number}: ya podés pasar.`,
          url: `/seguimiento/${buildTrackingToken(ticket.id)}`,
          tag: `turno-${ticket.id}`,
        });
        if (sent) {
          sub.notifiedCalledAt = now;
          sub.notifiedNearAt = sub.notifiedNearAt ?? now;
          await this.subs.save(sub);
        }
        continue;
      }

      if (ticket.status === Status.WAITING && !sub.notifiedNearAt) {
        let ahead = aheadCache.get(ticket.id);
        if (ahead === undefined) {
          ahead = await this.tracking.countAhead(ticket);
          aheadCache.set(ticket.id, ahead);
        }
        if (ahead > this.nearAhead()) continue;
        const sent = await this.push(sub, {
          kind: 'near',
          title: `Turno ${ticket.number}`,
          body: ahead === 0 ? 'Sos el próximo. Andá acercándote.' : `Faltan ${ahead} turnos antes que el tuyo. Andá acercándote.`,
          url: `/seguimiento/${buildTrackingToken(ticket.id)}`,
          tag: `turno-${ticket.id}`,
        });
        if (sent) {
          sub.notifiedNearAt = now;
          await this.subs.save(sub);
        }
      }
    }
  }

  /** true si se entregó al push service; false si hay que reintentar o se descartó la suscripción. */
  private async push(sub: TrackingPushSubscription, payload: PushPayload): Promise<boolean> {
    try {
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        JSON.stringify(payload),
        { TTL: 60 * 30, urgency: 'high' },
      );
      return true;
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) {
        // El cliente desinstaló o revocó el permiso: no tiene sentido seguir intentando.
        await this.subs.delete(sub.id);
      } else {
        this.logger.warn(`No se pudo enviar el aviso (sub ${sub.id}): ${error instanceof Error ? error.message : error}`);
      }
      return false;
    }
  }
}
