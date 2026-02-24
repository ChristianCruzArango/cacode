import type { CACodeConfig } from './types.js';
import type { SupportedLanguage } from '../i18n/index.js';

function detectSystemLanguage(): SupportedLanguage {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale;
    if (locale.startsWith('es')) return 'es';
  } catch { /* fallback */ }
  // Also check common env vars
  const lang = process.env['LANG'] ?? process.env['LC_ALL'] ?? process.env['LANGUAGE'] ?? '';
  if (lang.startsWith('es')) return 'es';
  return 'en';
}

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
      // PHP / Laravel
      'vendor/**',
      'storage/**',
      'public/build/**',
      'public/vendor/**',
      'public/hot',
      'bootstrap/cache/**',
      // Frontend frameworks build output
      '.next/**',
      '.nuxt/**',
      '.svelte-kit/**',
      '.angular/**',
      'out/**',
      // Compiled languages
      'target/**',
      'bin/**',
      'obj/**',
      // Python
      '__pycache__/**',
      '.venv/**',
      'venv/**',
      // Temp / cache / IDE
      'tmp/**',
      'temp/**',
      'cache/**',
      '.cache/**',
      '.turbo/**',
      '.idea/**',
      '.vscode/**',
      // Lock files
      'composer.lock',
      'Gemfile.lock',
      'poetry.lock',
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
    language: detectSystemLanguage(),
  },
};
