import { NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';

import { TicketTrackingService } from './ticket-tracking.service';
import { buildTrackingToken } from '../../common/tracking-token';
import { Status } from '../../common/enums/status.enum';
import { Ticket } from '../../entities/ticket.entity';
import { Service as ServiceEntity } from '../../entities/service.entity';
import { Operator } from '../../entities/operator.entity';
import { Client } from '../../entities/client.entity';
import { OperatorService } from '../../entities/operator-service.entity';
import { OperatorRole } from '../../entities/operator-role.entity';
import { OperatorShift } from '../../entities/operator-shift.entity';
import { OperatorAvailability } from '../../entities/operator-availability.entity';
import { Role } from '../../entities/role.entity';
import { Permission } from '../../entities/permission.entity';
import { RolePermission } from '../../entities/role-permission.entity';
import { AuditLog } from '../../entities/audit-log.entity';
import { TicketEvent } from '../../entities/ticket-event.entity';

type FakeTicket = Record<string, any>;

const NOW = new Date('2026-11-20T15:00:00Z');

const build = (ticket: FakeTicket | null, ahead = 0) => {
  const qb: any = {
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getCount: jest.fn().mockResolvedValue(ahead),
  };
  const repo: any = {
    findOne: jest.fn().mockResolvedValue(ticket),
    createQueryBuilder: jest.fn().mockReturnValue(qb),
  };
  return { service: new TicketTrackingService(repo), repo, qb };
};

const ticket = (over: FakeTicket = {}): FakeTicket => ({
  id: 10,
  number: 'C-042',
  serviceId: 1,
  status: Status.WAITING,
  priorityLevel: 1,
  issuedForDate: '2026-11-20',
  createdAt: new Date('2026-11-20T14:30:00Z'),
  requeuedAt: null,
  calledAt: null,
  service: { name: 'Caja' },
  operator: null,
  ...over,
});

describe('TicketTrackingService', () => {
  it('en espera devuelve cuántos turnos van antes', async () => {
    const { service, qb } = build(ticket(), 3);
    const res = await service.track(buildTrackingToken(10), NOW);
    expect(res).toMatchObject({ number: 'C-042', serviceName: 'Caja', status: Status.WAITING, ahead: 3, station: null });
    expect(qb.getCount).toHaveBeenCalled();
  });

  it('llamado devuelve el puesto y no calcula la fila', async () => {
    const { service, repo } = build(
      ticket({ status: Status.CALLED, calledAt: new Date('2026-11-20T14:55:00Z'), operator: { position: 'Caja 2', name: 'Laura' } }),
    );
    const res = await service.track(buildTrackingToken(10), NOW);
    expect(res.ahead).toBeNull();
    expect(res.station).toBe('Caja 2');
    expect(repo.createQueryBuilder).not.toHaveBeenCalled();
  });

  it('no expone el nombre del operador ni datos del cliente', async () => {
    const { service } = build(ticket({ status: Status.IN_PROGRESS, operator: { position: 'Caja 2', name: 'Laura' }, client: { name: 'Ana', dni: '1' } }));
    const res = JSON.stringify(await service.track(buildTrackingToken(10), NOW));
    expect(res).not.toContain('Laura');
    expect(res).not.toContain('Ana');
    expect(res).not.toContain('dni');
  });

  it('token inválido o ticket inexistente: 404 sin consultar a ciegas', async () => {
    const { service, repo } = build(null);
    await expect(service.track('basura', NOW)).rejects.toBeInstanceOf(NotFoundException);
    expect(repo.findOne).not.toHaveBeenCalled();
    await expect(service.track(buildTrackingToken(10), NOW)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('pasadas 48 horas el enlace deja de funcionar', async () => {
    const { service } = build(ticket({ createdAt: new Date('2026-11-18T10:00:00Z') }));
    await expect(service.track(buildTrackingToken(10), NOW)).rejects.toBeInstanceOf(NotFoundException);
  });
});

/** Base en memoria (sql.js, `npm i --no-save sql.js`); si no está instalado se saltea. */
const loadSqlJs = (): any => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require('sql.js');
    return mod?.default ?? mod;
  } catch {
    return null;
  }
};
const sqlJsDriver = loadSqlJs();

(typeof sqlJsDriver === 'function' ? describe : describe.skip)('TicketTrackingService · orden real de la fila', () => {
  let dataSource: DataSource;
  let service: TicketTrackingService;
  let serviceId: number;
  let otherServiceId: number;

  beforeAll(async () => {
    dataSource = new DataSource({
      type: 'sqljs',
      driver: sqlJsDriver,
      autoSave: false,
      dropSchema: true,
      entities: [
        Ticket, ServiceEntity, Client, Operator, OperatorService, OperatorRole, OperatorShift,
        OperatorAvailability, Role, Permission, RolePermission, AuditLog, TicketEvent,
      ],
      synchronize: true,
    } as any);
    const MYSQL_TO_SQLITE: Record<string, string> = { timestamp: 'datetime', enum: 'simple-enum', json: 'simple-json' };
    (dataSource.driver as any).supportedDataTypes.push(...Object.keys(MYSQL_TO_SQLITE));
    const buildMetadatas = (dataSource as any).buildMetadatas.bind(dataSource);
    (dataSource as any).buildMetadatas = async () => {
      await buildMetadatas();
      for (const meta of dataSource.entityMetadatas) {
        for (const column of meta.columns) {
          const mapped = MYSQL_TO_SQLITE[column.type as unknown as string];
          if (mapped) column.type = mapped as any;
          column.precision = undefined;
          if (typeof column.default === 'function') {
            const expr = String((column.default as () => string)());
            if (expr.startsWith('CURRENT_TIMESTAMP(')) column.default = () => 'CURRENT_TIMESTAMP';
          }
        }
      }
    };
    await dataSource.initialize();
    service = new TicketTrackingService(dataSource.getRepository(Ticket));
  });

  afterAll(async () => {
    if (dataSource?.isInitialized) await dataSource.destroy();
  });

  const at = (min: number) => new Date(Date.UTC(2026, 10, 20, 14, min));
  const make = async (number: string, over: Record<string, any> = {}) =>
    dataSource.getRepository(Ticket).save({
      number,
      serviceId,
      issuedForDate: '2026-11-20',
      status: Status.WAITING,
      priorityLevel: 1,
      createdAt: at(0),
      ...over,
    } as any);

  beforeEach(async () => {
    await dataSource.getRepository(Ticket).clear();
    await dataSource.getRepository(ServiceEntity).clear();
    serviceId = (await dataSource.getRepository(ServiceEntity).save({ name: 'Caja', prefix: 'C', active: true } as any)).id;
    otherServiceId = (await dataSource.getRepository(ServiceEntity).save({ name: 'Retiros', prefix: 'R', active: true } as any)).id;
  });

  it('cuenta los que van antes: prioridad primero, después antigüedad, respetando reencolados', async () => {
    const a = await make('C-001', { createdAt: at(0) });
    const b = await make('C-002', { createdAt: at(1) });
    const e = await make('C-003', { createdAt: at(0), requeuedAt: at(1.5) as any });
    const c = await make('C-004', { createdAt: at(2) });
    const d = await make('C-005', { createdAt: at(3), priorityLevel: 3 });
    // No cuentan: otro servicio, ya llamado, otro día
    await make('R-001', { serviceId: otherServiceId, createdAt: at(0) });
    await make('C-006', { status: Status.CALLED, createdAt: at(0) });
    await make('C-007', { issuedForDate: '2026-11-19', createdAt: at(0) });

    const now = new Date(Date.UTC(2026, 10, 20, 15, 0));
    const ahead = async (t: { id: number }) => (await service.track(buildTrackingToken(t.id), now)).ahead;

    expect(await ahead(d)).toBe(0); // prioridad alta: es el próximo
    expect(await ahead(a)).toBe(1); // solo lo pasa d
    expect(await ahead(b)).toBe(2); // d y a
    expect(await ahead(e)).toBe(3); // d, a y b (volvió a la fila después de b)
    expect(await ahead(c)).toBe(4); // d, a, b y e
  });
});
