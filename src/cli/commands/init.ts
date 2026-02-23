import fs from 'node:fs';
import path from 'node:path';
import type { Command } from 'commander';
import { getGlobalConfigDir } from '../../config/loader.js';
import { logger } from '../../utils/logger.js';

const GLOBAL_ENV_CONTENT = `# ============================================
# CACode - Global Configuration
# ============================================
# This file stores your API keys and global settings.
# Este archivo guarda tus API keys y configuracion global.
#
# Location / Ubicacion: ~/.cacode/.env
# ============================================

# --- LLM API Keys / Claves API de LLM ---
# Set the key for your preferred provider.
# Configura la clave de tu proveedor preferido.

# Anthropic (Claude) - Default / Por defecto
ANTHROPIC_API_KEY=

# OpenAI (GPT)
# OPENAI_API_KEY=

# Google Gemini
# GEMINI_API_KEY=

# Ollama - No API key needed / No necesita API key
# Just run: ollama serve

# --- Default Database Credentials (optional) ---
# --- Credenciales de BD por defecto (opcional) ---
# These will be used if the target project has no .env
# Se usaran si el proyecto destino no tiene .env
#
# DB_TYPE=postgresql
# DATABASE_URL=postgresql://user:password@localhost:5432/mydb
`;

const GLOBAL_CONFIG_CONTENT = `# ============================================
# CACode - Global Configuration
# ============================================
# This config applies to ALL projects you analyze.
# Esta configuracion aplica a TODOS los proyectos que analices.
#
# Per-project overrides: place .cacode.yml in the project root.
# Sobreescrituras por proyecto: coloca .cacode.yml en la raiz del proyecto.
#
# Location / Ubicacion: ~/.cacode/.cacode.yml
# ============================================

llm:
  provider: anthropic      # anthropic | openai | ollama | gemini
  model: claude-sonnet-4-20250514
  # apiKey is read from ~/.cacode/.env automatically
  # apiKey se lee de ~/.cacode/.env automaticamente

analysis:
  categories:
    - best-practices
    - performance
    - security
    - rendering
    - architecture
    - database
  exclude:
    - "node_modules/**"
    - "dist/**"
    - "build/**"
    - ".git/**"
    - "coverage/**"
  concurrency: 3

database:
  enabled: true

mcp:
  autoDiscover: true
  servers: []

report:
  outputDir: ./cacode-reports
  openInBrowser: true
`;

const PROJECT_CONFIG_CONTENT = `# ============================================
# CACode - Project Configuration
# ============================================
# This config overrides the global config for THIS project only.
# Esta configuracion sobreescribe la config global solo para ESTE proyecto.
#
# Global config location / Config global en: ~/.cacode/
# ============================================

# Uncomment and modify only what you need to override:
# Descomenta y modifica solo lo que necesites sobreescribir:

# llm:
#   provider: openai
#   model: gpt-4o

# analysis:
#   categories:
#     - security
#     - performance
#   exclude:
#     - "legacy/**"

# database:
#   enabled: false

# mcp:
#   servers:
#     - name: my-custom-linter
#       command: npx
#       args: ["-y", "@my-org/mcp-linter"]

# report:
#   outputDir: ./reports
`;

export function registerInitCommand(program: Command): void {
  program
    .command('init')
    .description('Initialize CACode configuration (global or per-project)')
    .option('-g, --global', 'Initialize global config in ~/.cacode/')
    .option('-f, --force', 'Overwrite existing config files')
    .action((opts: { global?: boolean; force?: boolean }) => {
      if (opts.global) {
        initGlobal(opts.force ?? false);
      } else {
        initProject(opts.force ?? false);
      }
    });
}

function initGlobal(force: boolean): void {
  const globalDir = getGlobalConfigDir();
  fs.mkdirSync(globalDir, { recursive: true });

  const envPath = path.join(globalDir, '.env');
  const configPath = path.join(globalDir, '.cacode.yml');

  // Create .env
  if (fs.existsSync(envPath) && !force) {
    logger.warn(`${envPath} already exists. Use --force to overwrite.`);
  } else {
    fs.writeFileSync(envPath, GLOBAL_ENV_CONTENT, 'utf-8');
    logger.success(`Created ${envPath}`);
  }

  // Create .cacode.yml
  if (fs.existsSync(configPath) && !force) {
    logger.warn(`${configPath} already exists. Use --force to overwrite.`);
  } else {
    fs.writeFileSync(configPath, GLOBAL_CONFIG_CONTENT, 'utf-8');
    logger.success(`Created ${configPath}`);
  }

  console.log('');
  logger.info('Next steps / Siguientes pasos:');
  console.log('');
  console.log(`  1. Edit your API key / Edita tu API key:`);
  console.log(`     ${envPath}`);
  console.log('');
  console.log(`  2. (Optional) Customize defaults / Personaliza valores por defecto:`);
  console.log(`     ${configPath}`);
  console.log('');
  console.log(`  3. Analyze a project / Analiza un proyecto:`);
  console.log(`     cacode analyze ./my-project`);
  console.log('');
}

function initProject(force: boolean): void {
  const configPath = path.join(process.cwd(), '.cacode.yml');

  if (fs.existsSync(configPath) && !force) {
    logger.error('.cacode.yml already exists. Use --force to overwrite.');
    process.exit(1);
  }

  fs.writeFileSync(configPath, PROJECT_CONFIG_CONTENT, 'utf-8');
  logger.success('Created .cacode.yml (project-level overrides)');

  const globalDir = getGlobalConfigDir();
  const globalEnv = path.join(globalDir, '.env');
  if (!fs.existsSync(globalEnv)) {
    console.log('');
    logger.warn('Global config not found. Run this first:');
    console.log('');
    console.log('  cacode init --global');
    console.log('');
  }
}
