import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import yaml from 'js-yaml';
import dotenv from 'dotenv';
import { configSchema } from './schema.js';
import { DEFAULT_CONFIG } from './defaults.js';
import type { CACodeConfig } from './types.js';

/**
 * Returns the global config directory for CACode.
 * - Windows: %USERPROFILE%\.cacode
 * - macOS/Linux: ~/.cacode
 */
export function getGlobalConfigDir(): string {
  const home = os.homedir();
  return path.join(home, '.cacode');
}

function deepMerge<T extends Record<string, unknown>>(target: T, ...sources: Partial<T>[]): T {
  const result = { ...target };
  for (const source of sources) {
    for (const key in source) {
      const val = source[key];
      if (val !== undefined && val !== null) {
        if (typeof val === 'object' && !Array.isArray(val) && typeof result[key] === 'object' && !Array.isArray(result[key])) {
          (result as Record<string, unknown>)[key] = deepMerge(
            result[key] as Record<string, unknown>,
            val as Record<string, unknown>,
          );
        } else {
          (result as Record<string, unknown>)[key] = val;
        }
      }
    }
  }
  return result;
}

function resolveEnvVars(obj: unknown): unknown {
  if (typeof obj === 'string') {
    return obj.replace(/\$\{(\w+)\}/g, (_, varName: string) => process.env[varName] ?? '');
  }
  if (Array.isArray(obj)) {
    return obj.map(resolveEnvVars);
  }
  if (typeof obj === 'object' && obj !== null) {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj)) {
      result[key] = resolveEnvVars(value);
    }
    return result;
  }
  return obj;
}

export interface CLIFlags {
  provider?: string;
  model?: string;
  config?: string;
  output?: string;
  noBrowser?: boolean;
  verbose?: boolean;
  ci?: boolean;
  threshold?: number;
  format?: string;
  since?: string;
}

export function loadConfig(projectPath: string, flags: CLIFlags = {}): CACodeConfig {
  const globalDir = getGlobalConfigDir();

  // ──────────────────────────────────────────────
  // 1. Load GLOBAL .env  (~/.cacode/.env)
  //    API keys, default provider, etc.
  // ──────────────────────────────────────────────
  const globalEnvPath = path.join(globalDir, '.env');
  if (fs.existsSync(globalEnvPath)) {
    dotenv.config({ path: globalEnvPath });
  }

  // ──────────────────────────────────────────────
  // 2. Load PROJECT .env  (target project's .env)
  //    Database credentials specific to this project.
  //    Does NOT override keys already set by global .env.
  // ──────────────────────────────────────────────
  const projectEnvPath = path.join(projectPath, '.env');
  if (fs.existsSync(projectEnvPath)) {
    dotenv.config({ path: projectEnvPath, override: false });
  }

  // ──────────────────────────────────────────────
  // 3. Load config file (.cacode.yml)
  //    Priority: --config flag → global → project
  // ──────────────────────────────────────────────
  let fileConfig: Partial<CACodeConfig> = {};

  const configCandidates = [
    flags.config ? path.resolve(flags.config) : null,
    path.join(globalDir, '.cacode.yml'),
    path.join(projectPath, '.cacode.yml'),
  ].filter(Boolean) as string[];

  for (const configPath of configCandidates) {
    if (fs.existsSync(configPath)) {
      const raw = fs.readFileSync(configPath, 'utf-8');
      const parsed = yaml.load(raw) as Record<string, unknown>;
      const resolved = resolveEnvVars(parsed) as Partial<CACodeConfig>;
      // Merge each config found (later ones add to earlier ones)
      fileConfig = deepMerge(fileConfig as Record<string, unknown>, resolved as Record<string, unknown>) as Partial<CACodeConfig>;
    }
  }

  // ──────────────────────────────────────────────
  // 4. Build env overrides (DB from env vars)
  // ──────────────────────────────────────────────
  const envOverrides: Record<string, unknown> = {};
  if (process.env['DB_TYPE'] || process.env['DATABASE_URL']) {
    envOverrides.database = {
      type: process.env['DB_TYPE'],
      connectionString: process.env['DATABASE_URL'],
    };
  }

  // ──────────────────────────────────────────────
  // 5. Build CLI flag overrides
  // ──────────────────────────────────────────────
  const cliOverrides: Record<string, unknown> = {};
  if (flags.provider || flags.model) {
    cliOverrides.llm = {
      ...(flags.provider ? { provider: flags.provider } : {}),
      ...(flags.model ? { model: flags.model } : {}),
    };
  }
  if (flags.output || flags.noBrowser !== undefined || flags.format) {
    cliOverrides.report = {
      ...(flags.output ? { outputDir: flags.output } : {}),
      ...(flags.noBrowser ? { openInBrowser: false } : {}),
      ...(flags.format ? { format: flags.format } : {}),
    };
  }

  // ──────────────────────────────────────────────
  // 6. Merge: defaults → config files → env → CLI
  // ──────────────────────────────────────────────
  const merged = deepMerge(
    DEFAULT_CONFIG as Record<string, unknown>,
    fileConfig as Record<string, unknown>,
    envOverrides,
    cliOverrides,
  );

  // ──────────────────────────────────────────────
  // 7. Resolve API keys from env vars
  // ──────────────────────────────────────────────
  if (!merged.llm || typeof merged.llm !== 'object') {
    merged.llm = {};
  }
  const llm = merged.llm as Record<string, unknown>;
  if (!llm.apiKey) {
    const providerName = (llm.provider as string) ?? 'anthropic';
    const envKeyMap: Record<string, string> = {
      anthropic: 'ANTHROPIC_API_KEY',
      openai: 'OPENAI_API_KEY',
      gemini: 'GEMINI_API_KEY',
    };
    const envKey = envKeyMap[providerName];
    if (envKey && process.env[envKey]) {
      llm.apiKey = process.env[envKey];
    }
  }

  // ──────────────────────────────────────────────
  // 8. Validate with Zod
  // ──────────────────────────────────────────────
  const validated = configSchema.parse(merged);
  return validated as CACodeConfig;
}
