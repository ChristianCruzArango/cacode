import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { detectFrameworks } from '../../src/detector/frameworks.js';
import { detectDatabase } from '../../src/detector/database.js';

const FIXTURE_PATH = path.resolve('test/integration/fixtures/node-project');

describe('Framework Detector', () => {
  it('should detect Express framework', () => {
    const frameworks = detectFrameworks(FIXTURE_PATH);
    const express = frameworks.find(f => f.name === 'Express');
    expect(express).toBeDefined();
    expect(express!.confidence).toBeGreaterThan(0);
  });

  it('should detect Prisma ORM', () => {
    const frameworks = detectFrameworks(FIXTURE_PATH);
    const prisma = frameworks.find(f => f.name === 'Prisma');
    expect(prisma).toBeDefined();
  });
});

describe('Database Detector', () => {
  it('should detect PostgreSQL from .env', () => {
    const db = detectDatabase(FIXTURE_PATH);
    expect(db).toBeDefined();
    expect(db!.type).toBe('postgresql');
    expect(db!.connectionString).toContain('postgresql://');
  });

  it('should detect ORM from package.json', () => {
    const db = detectDatabase(FIXTURE_PATH);
    expect(db).toBeDefined();
    // Should detect Prisma as ORM
    expect(db!.orm).toBe('Prisma');
  });

  it('should return undefined for projects without DB', () => {
    const db = detectDatabase(path.resolve('test'));
    expect(db).toBeUndefined();
  });
});
