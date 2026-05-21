import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

/**
 * Add `color` column to habit table. NULL falls back to the global brand
 * tint in the mobile client, so existing rows don't need a default value.
 *
 * SQLite supports ADD COLUMN since 3.x; Postgres has had it since forever.
 * Idempotent guard via column existence check so re-runs are safe.
 */
export class HabitColor1747700000000 implements MigrationInterface {
    name = 'HabitColor1747700000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        const table = await queryRunner.getTable('habit');
        if (!table) return;
        if (table.columns.find((c) => c.name === 'color')) return; // already added
        await queryRunner.addColumn('habit', new TableColumn({
            name: 'color',
            type: 'varchar',
            length: '7',
            isNullable: true,
        }));
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        const table = await queryRunner.getTable('habit');
        if (!table) return;
        if (!table.columns.find((c) => c.name === 'color')) return;
        await queryRunner.dropColumn('habit', 'color');
    }
}
