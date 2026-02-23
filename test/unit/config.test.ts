import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { loadConfig } from '../../src/config/loader.js';

const FIXTURE_PATH = path.resolve('test/integration/fixtures/node-project');

describe('Config Loader', () => {
  it('should load default config when no config file exists', () => {
    const config = loadConfig(path.resolve('test'));
    expect(config.llm.provider).toBe('anthropic');
    expect(config.analysis.concurrency).toBe(3);
    expect(config.database.enabled).toBe(true);
    expect(config.report.format).toBe('html');
  });

  it('should load database config from .env', () => {
    const config = loadConfig(FIXTURE_PATH);
    expect(config.database.type).toBe('postgresql');
    expect(config.database.connectionString).toContain('postgresql://');
  });

  it('should apply CLI flag overrides', () => {
    const config = loadConfig(FIXTURE_PATH, {
      provider: 'openai',
      model: 'gpt-4o',
      output: './custom-output',
    });
    expect(config.llm.provider).toBe('openai');
    expect(config.llm.model).toBe('gpt-4o');
    expect(config.report.outputDir).toBe('./custom-output');
  });

  it('should validate config with Zod', () => {
    const config = loadConfig(FIXTURE_PATH);
    expect(config.analysis.categories).toContain('security');
    expect(config.analysis.categories).toContain('database');
    expect(config.llm.maxTokens).toBeGreaterThan(0);
    expect(config.llm.temperature).toBeGreaterThanOrEqual(0);
  });
});
