import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/**
 * Suscripción push (navegador del cliente) a los avisos de UN turno.
 * Se borra sola cuando el turno termina o pasan las 48 h del seguimiento.
 */
@Entity('tracking_push_subscriptions')
@Index('uq_tracking_push_ticket_endpoint', ['ticketId', 'endpointHash'], { unique: true })
@Index('idx_tracking_push_ticket', ['ticketId'])
export class TrackingPushSubscription {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'ticket_id', type: 'int' })
  ticketId: number;

  /** sha256 del endpoint: permite el índice único sin depender del largo de la URL. */
  @Column({ name: 'endpoint_hash', type: 'char', length: 64 })
  endpointHash: string;

  @Column({ type: 'text' })
  endpoint: string;

  @Column({ name: 'p256dh', type: 'varchar', length: 255 })
  p256dh: string;

  @Column({ name: 'auth', type: 'varchar', length: 255 })
  auth: string;

  /** Ya se avisó "falta poco" (o no hacía falta porque ya estaba cerca al suscribirse). */
  @Column({ name: 'notified_near_at', type: 'datetime', precision: 3, nullable: true })
  notifiedNearAt: Date | null;

  @Column({ name: 'notified_called_at', type: 'datetime', precision: 3, nullable: true })
  notifiedCalledAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 3 })
  createdAt: Date;
}
