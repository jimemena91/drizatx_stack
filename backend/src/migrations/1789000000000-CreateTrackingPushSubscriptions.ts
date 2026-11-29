import { MigrationInterface, QueryRunner, Table, TableIndex } from 'typeorm';

const TABLE = 'tracking_push_subscriptions';

/**
 * Suscripciones push del seguimiento por QR (avisos "falta poco" y "es tu turno").
 * Idempotente: si la tabla ya existe no hace nada.
 */
export class CreateTrackingPushSubscriptions1789000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    if (await queryRunner.hasTable(TABLE)) return;

    await queryRunner.createTable(
      new Table({
        name: TABLE,
        columns: [
          { name: 'id', type: 'int', isPrimary: true, isGenerated: true, generationStrategy: 'increment' },
          { name: 'ticket_id', type: 'int', isNullable: false },
          { name: 'endpoint_hash', type: 'char', length: '64', isNullable: false },
          { name: 'endpoint', type: 'text', isNullable: false },
          { name: 'p256dh', type: 'varchar', length: '255', isNullable: false },
          { name: 'auth', type: 'varchar', length: '255', isNullable: false },
          { name: 'notified_near_at', type: 'datetime', precision: 3, isNullable: true },
          { name: 'notified_called_at', type: 'datetime', precision: 3, isNullable: true },
          { name: 'created_at', type: 'datetime', precision: 3, isNullable: false, default: 'CURRENT_TIMESTAMP(3)' },
        ],
      }),
      true,
    );
    await queryRunner.createIndex(
      TABLE,
      new TableIndex({ name: 'uq_tracking_push_ticket_endpoint', columnNames: ['ticket_id', 'endpoint_hash'], isUnique: true }),
    );
    await queryRunner.createIndex(TABLE, new TableIndex({ name: 'idx_tracking_push_ticket', columnNames: ['ticket_id'] }));
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    if (await queryRunner.hasTable(TABLE)) await queryRunner.dropTable(TABLE, true);
  }
}
