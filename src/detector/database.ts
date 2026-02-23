import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseDetection, DatabaseType } from '../types/index.js';

const DB_URL_PATTERNS: Record<string, DatabaseType> = {
  'postgresql://': 'postgresql',
  'postgres://': 'postgresql',
  'mysql://': 'mysql',
  'mongodb://': 'mongodb',
  'mongodb+srv://': 'mongodb',
  'sqlite:': 'sqlite',
  'mssql://': 'mssql',
};

const ORM_DB_MAP: Record<string, DatabaseType | undefined> = {
  prisma: undefined,     // Detected from schema.prisma
  typeorm: undefined,
  sequelize: undefined,
  'better-sqlite3': 'sqlite',
  pg: 'postgresql',
  mysql2: 'mysql',
  mongodb: 'mongodb',
  mssql: 'mssql',
  'django.db.backends.postgresql': 'postgresql',
  'django.db.backends.mysql': 'mysql',
  'django.db.backends.sqlite3': 'sqlite',
};

function readFileSafe(filePath: string): string | null {
  try {
    return fs.readFileSync(filePath, 'utf-8');
  } catch {
    return null;
  }
}

function detectFromEnv(projectPath: string): Partial<DatabaseDetection> | null {
  const envContent = readFileSafe(path.join(projectPath, '.env'))
    ?? readFileSafe(path.join(projectPath, '.env.local'))
    ?? readFileSafe(path.join(projectPath, '.env.development'));

  if (!envContent) return null;

  const lines = envContent.split('\n');
  let dbType: DatabaseType | undefined;
  let connectionString: string | undefined;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('#') || !trimmed.includes('=')) continue;

    const eqIdx = trimmed.indexOf('=');
    const key = trimmed.slice(0, eqIdx).trim();
    const value = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');

    if (key === 'DB_TYPE') {
      dbType = value.toLowerCase() as DatabaseType;
    }

    if (key === 'DATABASE_URL' || key === 'DB_URL' || key === 'DB_CONNECTION_STRING') {
      connectionString = value;
      // Infer type from URL
      for (const [prefix, type] of Object.entries(DB_URL_PATTERNS)) {
        if (value.startsWith(prefix)) {
          dbType = type;
          break;
        }
      }
    }
  }

  if (dbType || connectionString) {
    return { type: dbType, connectionString, detectedFrom: '.env' };
  }
  return null;
}

function detectFromORM(projectPath: string): Partial<DatabaseDetection> | null {
  // Check package.json
  try {
    const pkgJson = JSON.parse(fs.readFileSync(path.join(projectPath, 'package.json'), 'utf-8'));
    const allDeps = {
      ...(pkgJson.dependencies ?? {}),
      ...(pkgJson.devDependencies ?? {}),
    };

    // Check for Prisma schema
    if (allDeps.prisma || allDeps['@prisma/client']) {
      const prismaSchema = readFileSafe(path.join(projectPath, 'prisma', 'schema.prisma'));
      if (prismaSchema) {
        const providerMatch = prismaSchema.match(/provider\s*=\s*"(\w+)"/);
        if (providerMatch) {
          const providerMap: Record<string, DatabaseType> = {
            postgresql: 'postgresql',
            postgres: 'postgresql',
            mysql: 'mysql',
            sqlite: 'sqlite',
            mongodb: 'mongodb',
            sqlserver: 'mssql',
          };
          const dbType = providerMap[providerMatch[1] ?? ''];
          if (dbType) {
            return { type: dbType, orm: 'Prisma', detectedFrom: 'prisma/schema.prisma' };
          }
        }
      }
      return { orm: 'Prisma', detectedFrom: 'package.json' };
    }

    // Other ORMs
    for (const [dep, type] of Object.entries(ORM_DB_MAP)) {
      if (allDeps[dep]) {
        return { type: type, orm: dep, detectedFrom: 'package.json' };
      }
    }
  } catch {
    // No package.json
  }

  // Check Python
  const reqContent = readFileSafe(path.join(projectPath, 'requirements.txt'));
  if (reqContent) {
    if (reqContent.includes('sqlalchemy')) {
      return { orm: 'SQLAlchemy', detectedFrom: 'requirements.txt' };
    }
    if (reqContent.includes('django')) {
      return { orm: 'Django ORM', detectedFrom: 'requirements.txt' };
    }
  }

  return null;
}

export function detectDatabase(projectPath: string): DatabaseDetection | undefined {
  // Priority: .env → ORM detection
  const fromEnv = detectFromEnv(projectPath);
  const fromOrm = detectFromORM(projectPath);

  if (!fromEnv && !fromOrm) return undefined;

  const merged: Partial<DatabaseDetection> = {
    ...fromOrm,
    ...fromEnv,
  };

  if (!merged.type) return undefined;

  return {
    type: merged.type,
    connectionString: merged.connectionString,
    orm: merged.orm ?? fromOrm?.orm,
    detectedFrom: merged.detectedFrom ?? 'unknown',
  };
}
