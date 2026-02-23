import type { CACodeConfig } from './types.js';

export const DEFAULT_CONFIG: CACodeConfig = {
  llm: {
    provider: 'anthropic',
    model: 'claude-sonnet-4-20250514',
    maxTokens: 4096,
    temperature: 0.2,
  },
  analysis: {
    categories: [
      'best-practices',
      'performance',
      'security',
      'rendering',
      'architecture',
      'database',
    ],
    exclude: [
      'node_modules/**',
      'dist/**',
      'build/**',
      '.git/**',
      'coverage/**',
      '*.min.js',
      '*.min.css',
      'package-lock.json',
      'yarn.lock',
      'pnpm-lock.yaml',
    ],
    include: ['**/*'],
    concurrency: 3,
    maxFileSize: 100_000,
    chunkSize: 50_000,
  },
  database: {
    enabled: true,
    readOnly: true,
    connectionTimeout: 10_000,
  },
  mcp: {
    autoDiscover: true,
    servers: [],
    installTimeout: 60_000,
    connectionTimeout: 30_000,
  },
  report: {
    outputDir: './cacode-reports',
    openInBrowser: true,
    format: 'html',
    includeSourceCode: true,
  },
};
