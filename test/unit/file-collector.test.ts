import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { collectFiles } from '../../src/analyzer/file-collector.js';
import { DEFAULT_CONFIG } from '../../src/config/defaults.js';

const FIXTURE_PATH = path.resolve('test/integration/fixtures/node-project');

describe('File Collector', () => {
  it('should collect project files', async () => {
    const files = await collectFiles(FIXTURE_PATH, DEFAULT_CONFIG.analysis);
    expect(files.length).toBeGreaterThan(0);
  });

  it('should detect TypeScript files', async () => {
    const files = await collectFiles(FIXTURE_PATH, DEFAULT_CONFIG.analysis);
    const tsFiles = files.filter(f => f.language === 'TypeScript');
    expect(tsFiles.length).toBeGreaterThan(0);
  });

  it('should include file content', async () => {
    const files = await collectFiles(FIXTURE_PATH, DEFAULT_CONFIG.analysis);
    for (const file of files) {
      expect(file.content.length).toBeGreaterThan(0);
      expect(file.relativePath).toBeTruthy();
      expect(file.size).toBeGreaterThan(0);
    }
  });

  it('should respect exclude patterns', async () => {
    const files = await collectFiles(FIXTURE_PATH, {
      ...DEFAULT_CONFIG.analysis,
      exclude: [...DEFAULT_CONFIG.analysis.exclude, '**/*.json'],
    });
    const jsonFiles = files.filter(f => f.relativePath.endsWith('.json'));
    expect(jsonFiles.length).toBe(0);
  });
});
