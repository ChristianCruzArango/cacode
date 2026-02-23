import type { DatabaseDetection, DatabaseType } from '../../types/index.js';
import { DatabaseError } from '../../utils/errors.js';
import { logger } from '../../utils/logger.js';

export interface DBClient {
  query(sql: string, params?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
}

export class DatabaseConnector {
  private detection: DatabaseDetection;
  private client: DBClient | null = null;
  private rawClient: unknown = null;

  constructor(detection: DatabaseDetection) {
    this.detection = detection;
  }

  async connect(): Promise<void> {
    if (!this.detection.connectionString) {
      throw new DatabaseError('No connection string available');
    }

    logger.debug(`Connecting to ${this.detection.type} database...`);

    switch (this.detection.type) {
      case 'postgresql':
        await this.connectPostgres();
        break;
      case 'mysql':
        await this.connectMySQL();
        break;
      case 'sqlite':
        await this.connectSQLite();
        break;
      case 'mongodb':
        await this.connectMongoDB();
        break;
      default:
        throw new DatabaseError(`Unsupported database type: ${this.detection.type}`);
    }
  }

  private async connectPostgres(): Promise<void> {
    try {
      const pg = await import('pg');
      const Pool = pg.default?.Pool ?? pg.Pool;
      const pool = new Pool({
        connectionString: this.detection.connectionString,
        max: 1,
        idleTimeoutMillis: 10000,
        connectionTimeoutMillis: 10000,
      });
      this.rawClient = pool;
      this.client = {
        async query(sql: string, params?: unknown[]) {
          const result = await pool.query(sql, params);
          return { rows: result.rows };
        },
      };
      // Test connection
      await pool.query('SELECT 1');
      logger.debug('PostgreSQL connected');
    } catch (err) {
      throw new DatabaseError(`PostgreSQL connection failed: ${(err as Error).message}`, err as Error);
    }
  }

  private async connectMySQL(): Promise<void> {
    try {
      const mysql = await import('mysql2/promise');
      const createPool = mysql.default?.createPool ?? mysql.createPool;
      const pool = createPool({
        uri: this.detection.connectionString,
        waitForConnections: true,
        connectionLimit: 1,
        connectTimeout: 10000,
      });
      this.rawClient = pool;
      this.client = {
        async query(sql: string, params?: unknown[]) {
          const [rows] = await pool.execute(sql, params);
          return { rows: rows as Record<string, unknown>[] };
        },
      };
      logger.debug('MySQL connected');
    } catch (err) {
      throw new DatabaseError(`MySQL connection failed: ${(err as Error).message}`, err as Error);
    }
  }

  private async connectSQLite(): Promise<void> {
    try {
      const betterSqlite3 = await import('better-sqlite3');
      const Database = betterSqlite3.default ?? betterSqlite3;
      const dbPath = this.detection.connectionString?.replace('sqlite:', '') ?? ':memory:';
      const db = new (Database as any)(dbPath, { readonly: true });
      this.rawClient = db;
      this.client = {
        async query(sql: string, params?: unknown[]) {
          const stmt = db.prepare(sql);
          const rows = params ? stmt.all(...params) : stmt.all();
          return { rows: rows as Record<string, unknown>[] };
        },
      };
      logger.debug('SQLite connected');
    } catch (err) {
      throw new DatabaseError(`SQLite connection failed: ${(err as Error).message}`, err as Error);
    }
  }

  private async connectMongoDB(): Promise<void> {
    try {
      const mongodb = await import('mongodb');
      const MongoClient = mongodb.MongoClient;
      const client = new MongoClient(this.detection.connectionString!, {
        serverSelectionTimeoutMS: 10000,
      });
      await client.connect();
      this.rawClient = client;

      // For MongoDB, queries work differently
      this.client = {
        async query(collectionOrCommand: string, _params?: unknown[]) {
          // This is a simplified adapter; real queries go through MongoClient
          const db = client.db();
          if (collectionOrCommand === '__list_collections') {
            const collections = await db.listCollections().toArray();
            return { rows: collections as unknown as Record<string, unknown>[] };
          }
          return { rows: [] };
        },
      };
      logger.debug('MongoDB connected');
    } catch (err) {
      throw new DatabaseError(`MongoDB connection failed: ${(err as Error).message}`, err as Error);
    }
  }

  getClient(): DBClient {
    if (!this.client) {
      throw new DatabaseError('Not connected to database');
    }
    return this.client;
  }

  getRawClient(): unknown {
    return this.rawClient;
  }

  getType(): DatabaseType {
    return this.detection.type;
  }

  async disconnect(): Promise<void> {
    try {
      if (this.rawClient) {
        if (typeof (this.rawClient as any).end === 'function') {
          await (this.rawClient as any).end();
        } else if (typeof (this.rawClient as any).close === 'function') {
          await (this.rawClient as any).close();
        }
      }
      this.client = null;
      this.rawClient = null;
      logger.debug('Database disconnected');
    } catch (err) {
      logger.warn(`Error disconnecting: ${(err as Error).message}`);
    }
  }
}
