import { z } from 'zod';

const llmProviderSchema = z.enum([
  'anthropic', 'openai', 'ollama', 'gemini', 'claude-code',
  'openrouter', 'openai-compatible',
]);

const analysisCategorySchema = z.enum([
  'best-practices',
  'performance',
  'security',
  'rendering',
  'architecture',
  'database',
]);

const llmConfigSchema = z.object({
  provider: llmProviderSchema.default('anthropic'),
  model: z.string().default('claude-sonnet-4-20250514'),
  apiKey: z.string().optional(),
  baseUrl: z.string().url().optional(),
  maxTokens: z.number().int().positive().default(4096),
  temperature: z.number().min(0).max(2).default(0.2),
});

const analysisConfigSchema = z.object({
  categories: z.array(analysisCategorySchema).default([
    'best-practices',
    'performance',
    'security',
    'rendering',
    'architecture',
    'database',
  ]),
  exclude: z.array(z.string()).default([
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
    'vendor/**',
    'storage/**',
    'public/build/**',
    'public/vendor/**',
    'public/hot',
    'bootstrap/cache/**',
    '.next/**',
    '.nuxt/**',
    '.svelte-kit/**',
    '.angular/**',
    'out/**',
    'target/**',
    'bin/**',
    'obj/**',
    '__pycache__/**',
    '.venv/**',
    'venv/**',
    'tmp/**',
    'temp/**',
    'cache/**',
    '.cache/**',
    '.turbo/**',
    '.idea/**',
    '.vscode/**',
    'composer.lock',
    'Gemfile.lock',
    'poetry.lock',
  ]),
  include: z.array(z.string()).default(['**/*']),
  concurrency: z.number().int().min(1).max(10).default(3),
  maxFileSize: z.number().int().positive().default(100_000),
  chunkSize: z.number().int().positive().default(50_000),
});

const databaseConfigSchema = z.object({
  enabled: z.boolean().default(true),
  type: z.string().optional(),
  connectionString: z.string().optional(),
  readOnly: z.boolean().default(true),
  connectionTimeout: z.number().int().positive().default(10_000),
});

const mcpServerSchema = z.object({
  name: z.string(),
  command: z.string(),
  args: z.array(z.string()).default([]),
  env: z.record(z.string()).optional(),
});

const mcpConfigSchema = z.object({
  autoDiscover: z.boolean().default(true),
  servers: z.array(mcpServerSchema).default([]),
  installTimeout: z.number().int().positive().default(60_000),
  connectionTimeout: z.number().int().positive().default(30_000),
});

const reportConfigSchema = z.object({
  outputDir: z.string().default('./cacode-reports'),
  openInBrowser: z.boolean().default(true),
  format: z.enum(['html', 'json']).default('html'),
  includeSourceCode: z.boolean().default(true),
  language: z.enum(['en', 'es']).default('en'),
});

export const configSchema = z.object({
  llm: llmConfigSchema.default({}),
  analysis: analysisConfigSchema.default({}),
  database: databaseConfigSchema.default({}),
  mcp: mcpConfigSchema.default({}),
  report: reportConfigSchema.default({}),
});

export type ValidatedConfig = z.infer<typeof configSchema>;
