import type {
  DatabaseSchema,
  TableInfo,
  ColumnInfo,
  RelationInfo,
  IndexInfo,
} from '../../types/index.js';
import type { DatabaseConnector } from './connector.js';
import { logger } from '../../utils/logger.js';

export class SchemaExtractor {
  private connector: DatabaseConnector;

  constructor(connector: DatabaseConnector) {
    this.connector = connector;
  }

  async extract(): Promise<DatabaseSchema> {
    const type = this.connector.getType();

    switch (type) {
      case 'postgresql':
        return this.extractPostgres();
      case 'mysql':
        return this.extractMySQL();
      case 'sqlite':
        return this.extractSQLite();
      case 'mongodb':
        return this.extractMongoDB();
      default:
        return { type, tables: [], relations: [], indexes: [] };
    }
  }

  private async extractPostgres(): Promise<DatabaseSchema> {
    const client = this.connector.getClient();

    // Get tables
    const tablesResult = await client.query(`
      SELECT table_name, table_schema
      FROM information_schema.tables
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `);

    const tables: TableInfo[] = [];

    for (const row of tablesResult.rows) {
      const tableName = row['table_name'] as string;

      // Get columns
      const columnsResult = await client.query(`
        SELECT
          c.column_name, c.data_type, c.is_nullable, c.column_default,
          CASE WHEN pk.column_name IS NOT NULL THEN true ELSE false END as is_pk,
          CASE WHEN fk.column_name IS NOT NULL THEN true ELSE false END as is_fk,
          fk.foreign_table_name, fk.foreign_column_name
        FROM information_schema.columns c
        LEFT JOIN (
          SELECT ku.column_name
          FROM information_schema.table_constraints tc
          JOIN information_schema.key_column_usage ku ON tc.constraint_name = ku.constraint_name
          WHERE tc.table_name = $1 AND tc.constraint_type = 'PRIMARY KEY'
        ) pk ON c.column_name = pk.column_name
        LEFT JOIN (
          SELECT
            kcu.column_name,
            ccu.table_name as foreign_table_name,
            ccu.column_name as foreign_column_name
          FROM information_schema.table_constraints tc
          JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
          JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = tc.constraint_name
          WHERE tc.table_name = $1 AND tc.constraint_type = 'FOREIGN KEY'
        ) fk ON c.column_name = fk.column_name
        WHERE c.table_name = $1 AND c.table_schema = 'public'
        ORDER BY c.ordinal_position
      `, [tableName]);

      const columns: ColumnInfo[] = columnsResult.rows.map(col => ({
        name: col['column_name'] as string,
        type: col['data_type'] as string,
        nullable: col['is_nullable'] === 'YES',
        defaultValue: col['column_default'] as string | undefined,
        isPrimaryKey: col['is_pk'] as boolean,
        isForeignKey: col['is_fk'] as boolean,
        references: col['foreign_table_name'] ? {
          table: col['foreign_table_name'] as string,
          column: col['foreign_column_name'] as string,
        } : undefined,
      }));

      tables.push({
        name: tableName,
        schema: 'public',
        columns,
        primaryKey: columns.filter(c => c.isPrimaryKey).map(c => c.name),
      });
    }

    // Get relations
    const relationsResult = await client.query(`
      SELECT
        tc.table_name as from_table,
        kcu.column_name as from_column,
        ccu.table_name as to_table,
        ccu.column_name as to_column
      FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
      JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = tc.constraint_name
      WHERE tc.constraint_type = 'FOREIGN KEY'
    `);

    const relations: RelationInfo[] = relationsResult.rows.map(r => ({
      fromTable: r['from_table'] as string,
      fromColumn: r['from_column'] as string,
      toTable: r['to_table'] as string,
      toColumn: r['to_column'] as string,
      type: 'one-to-many' as const,
    }));

    // Get indexes
    const indexesResult = await client.query(`
      SELECT
        i.relname as index_name,
        t.relname as table_name,
        array_agg(a.attname ORDER BY x.n) as columns,
        ix.indisunique as is_unique,
        am.amname as index_type
      FROM pg_index ix
      JOIN pg_class i ON i.oid = ix.indexrelid
      JOIN pg_class t ON t.oid = ix.indrelid
      JOIN pg_am am ON am.oid = i.relam
      JOIN pg_namespace ns ON ns.oid = t.relnamespace
      CROSS JOIN LATERAL unnest(ix.indkey) WITH ORDINALITY AS x(attnum, n)
      JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = x.attnum
      WHERE ns.nspname = 'public' AND NOT ix.indisprimary
      GROUP BY i.relname, t.relname, ix.indisunique, am.amname
    `);

    const indexes: IndexInfo[] = indexesResult.rows.map(idx => ({
      name: idx['index_name'] as string,
      table: idx['table_name'] as string,
      columns: idx['columns'] as string[],
      unique: idx['is_unique'] as boolean,
      type: idx['index_type'] as string,
    }));

    logger.debug(`Extracted ${tables.length} tables, ${relations.length} relations, ${indexes.length} indexes`);

    return { type: 'postgresql', tables, relations, indexes };
  }

  private async extractMySQL(): Promise<DatabaseSchema> {
    const client = this.connector.getClient();

    const tablesResult = await client.query(`
      SELECT TABLE_NAME as table_name
      FROM information_schema.TABLES
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE'
    `);

    const tables: TableInfo[] = [];

    for (const row of tablesResult.rows) {
      const tableName = row['table_name'] as string;

      const columnsResult = await client.query(`
        SELECT
          COLUMN_NAME as column_name,
          DATA_TYPE as data_type,
          IS_NULLABLE as is_nullable,
          COLUMN_DEFAULT as column_default,
          COLUMN_KEY as column_key
        FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?
        ORDER BY ORDINAL_POSITION
      `, [tableName]);

      const columns: ColumnInfo[] = columnsResult.rows.map(col => ({
        name: col['column_name'] as string,
        type: col['data_type'] as string,
        nullable: col['is_nullable'] === 'YES',
        defaultValue: col['column_default'] as string | undefined,
        isPrimaryKey: col['column_key'] === 'PRI',
        isForeignKey: col['column_key'] === 'MUL',
      }));

      tables.push({
        name: tableName,
        columns,
        primaryKey: columns.filter(c => c.isPrimaryKey).map(c => c.name),
      });
    }

    // Get foreign keys
    const fkResult = await client.query(`
      SELECT
        TABLE_NAME as from_table,
        COLUMN_NAME as from_column,
        REFERENCED_TABLE_NAME as to_table,
        REFERENCED_COLUMN_NAME as to_column
      FROM information_schema.KEY_COLUMN_USAGE
      WHERE TABLE_SCHEMA = DATABASE() AND REFERENCED_TABLE_NAME IS NOT NULL
    `);

    const relations: RelationInfo[] = fkResult.rows.map(r => ({
      fromTable: r['from_table'] as string,
      fromColumn: r['from_column'] as string,
      toTable: r['to_table'] as string,
      toColumn: r['to_column'] as string,
      type: 'one-to-many' as const,
    }));

    // Get indexes
    const indexResult = await client.query(`
      SELECT
        INDEX_NAME as index_name,
        TABLE_NAME as table_name,
        GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX) as columns,
        NOT NON_UNIQUE as is_unique,
        INDEX_TYPE as index_type
      FROM information_schema.STATISTICS
      WHERE TABLE_SCHEMA = DATABASE()
      GROUP BY INDEX_NAME, TABLE_NAME, NON_UNIQUE, INDEX_TYPE
    `);

    const indexes: IndexInfo[] = indexResult.rows.map(idx => ({
      name: idx['index_name'] as string,
      table: idx['table_name'] as string,
      columns: ((idx['columns'] as string) ?? '').split(','),
      unique: idx['is_unique'] as boolean,
      type: idx['index_type'] as string,
    }));

    return { type: 'mysql', tables, relations, indexes };
  }

  private async extractSQLite(): Promise<DatabaseSchema> {
    const client = this.connector.getClient();

    const tablesResult = await client.query(`
      SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'
    `);

    const tables: TableInfo[] = [];

    for (const row of tablesResult.rows) {
      const tableName = row['name'] as string;

      const columnsResult = await client.query(`PRAGMA table_info('${tableName}')`);

      const columns: ColumnInfo[] = columnsResult.rows.map(col => ({
        name: col['name'] as string,
        type: col['type'] as string,
        nullable: col['notnull'] === 0,
        defaultValue: col['dflt_value'] as string | undefined,
        isPrimaryKey: col['pk'] === 1,
        isForeignKey: false,
      }));

      tables.push({ name: tableName, columns, primaryKey: columns.filter(c => c.isPrimaryKey).map(c => c.name) });
    }

    // Get foreign keys
    const relations: RelationInfo[] = [];
    for (const table of tables) {
      const fkResult = await client.query(`PRAGMA foreign_key_list('${table.name}')`);
      for (const fk of fkResult.rows) {
        relations.push({
          fromTable: table.name,
          fromColumn: fk['from'] as string,
          toTable: fk['table'] as string,
          toColumn: fk['to'] as string,
          type: 'one-to-many',
        });
      }
    }

    // Get indexes
    const indexResult = await client.query(`
      SELECT name, tbl_name FROM sqlite_master WHERE type='index'
    `);
    const indexes: IndexInfo[] = [];
    for (const idx of indexResult.rows) {
      const infoResult = await client.query(`PRAGMA index_info('${idx['name']}')`);
      indexes.push({
        name: idx['name'] as string,
        table: idx['tbl_name'] as string,
        columns: infoResult.rows.map(r => r['name'] as string),
        unique: false,
        type: 'btree',
      });
    }

    return { type: 'sqlite', tables, relations, indexes };
  }

  private async extractMongoDB(): Promise<DatabaseSchema> {
    const rawClient = this.connector.getRawClient() as any;
    if (!rawClient) {
      return { type: 'mongodb', tables: [], relations: [], indexes: [] };
    }

    const db = rawClient.db();
    const collections = await db.listCollections().toArray();
    const tables: TableInfo[] = [];
    const indexes: IndexInfo[] = [];

    for (const coll of collections) {
      const collName = coll.name as string;

      // Sample documents to infer schema
      const sample = await db.collection(collName).find().limit(10).toArray();
      const columns: ColumnInfo[] = [];

      if (sample.length > 0) {
        const fieldTypes = new Map<string, Set<string>>();
        for (const doc of sample) {
          for (const [key, value] of Object.entries(doc)) {
            if (!fieldTypes.has(key)) fieldTypes.set(key, new Set());
            fieldTypes.get(key)!.add(typeof value);
          }
        }
        for (const [name, types] of fieldTypes) {
          columns.push({
            name,
            type: Array.from(types).join('|'),
            nullable: true,
            isPrimaryKey: name === '_id',
            isForeignKey: false,
          });
        }
      }

      tables.push({ name: collName, columns });

      // Get indexes
      const collIndexes = await db.collection(collName).indexes();
      for (const idx of collIndexes) {
        indexes.push({
          name: idx.name ?? 'unknown',
          table: collName,
          columns: Object.keys(idx.key ?? {}),
          unique: idx.unique ?? false,
          type: 'mongodb',
        });
      }
    }

    return { type: 'mongodb', tables, relations: [], indexes };
  }
}
