import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';

import { Ticket } from '../../entities/ticket.entity';
import { Status } from '../../common/enums/status.enum';
import { parseTrackingToken } from '../../common/tracking-token';

/** Pasadas estas horas desde que se sacó el turno, el enlace deja de mostrar datos. */
const TRACKING_TTL_HOURS = 48;

export type TicketTracking = {
  number: string;
  serviceName: string | null;
  status: Status;
  /** Turnos que van antes en la fila del mismo servicio; solo si está en espera. */
  ahead: number | null;
  /** Puesto que lo llamó (si está llamado o en atención). */
  station: string | null;
  issuedAt: string;
  calledAt: string | null;
  updatedAt: string;
};

@Injectable()
export class TicketTrackingService {
  constructor(
    @InjectRepository(Ticket) private readonly tickets: Repository<Ticket>,
  ) {}

  async track(token: string, now: Date = new Date()): Promise<TicketTracking> {
    const ticketId = parseTrackingToken(token);
    if (!ticketId) throw new NotFoundException('Seguimiento no disponible');

    const ticket = await this.tickets.findOne({
      where: { id: ticketId },
      relations: { service: true, operator: true },
    });
    if (!ticket) throw new NotFoundException('Seguimiento no disponible');

    const ageMs = now.getTime() - new Date(ticket.createdAt).getTime();
    if (ageMs > TRACKING_TTL_HOURS * 3_600_000) {
      throw new NotFoundException('Seguimiento no disponible');
    }

    const ahead = ticket.status === Status.WAITING ? await this.countAhead(ticket) : null;
    const hasStation = ticket.status === Status.CALLED || ticket.status === Status.IN_PROGRESS;

    return {
      number: ticket.number,
      serviceName: ticket.service?.name ?? null,
      status: ticket.status,
      ahead,
      station: hasStation ? (ticket.operator?.position ?? null) : null,
      issuedAt: new Date(ticket.createdAt).toISOString(),
      calledAt: ticket.calledAt ? new Date(ticket.calledAt).toISOString() : null,
      updatedAt: now.toISOString(),
    };
  }

  /**
   * Mismo criterio de orden que usa la cola para llamar: mayor prioridad primero y,
   * a igual prioridad, el que lleva más tiempo en fila (considerando si volvió a la fila).
   */
  private async countAhead(ticket: Ticket): Promise<number> {
    const key = ticket.requeuedAt ?? ticket.createdAt;
    const order = 'COALESCE(ticket.requeued_at, ticket.created_at)';

    return this.tickets
      .createQueryBuilder('ticket')
      .where('ticket.service_id = :serviceId', { serviceId: ticket.serviceId })
      .andWhere('ticket.status = :status', { status: Status.WAITING })
      .andWhere('ticket.issued_for_date = :issuedForDate', { issuedForDate: ticket.issuedForDate })
      .andWhere(
        new Brackets((byPriority) =>
          byPriority
            .where('ticket.priority_level > :priority', { priority: ticket.priorityLevel })
            .orWhere(
              new Brackets((samePriority) =>
                samePriority
                  .where('ticket.priority_level = :priority', { priority: ticket.priorityLevel })
                  .andWhere(
                    new Brackets((byAge) =>
                      byAge
                        .where(`${order} < :key`, { key })
                        .orWhere(`${order} = :key AND ticket.id < :id`, { key, id: ticket.id }),
                    ),
                  ),
            ),
          ),
        ),
      )
      .getCount();
  }
}
