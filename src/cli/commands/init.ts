import fs from 'node:fs';
import path from 'node:path';
import type { Command } from 'commander';
import { getGlobalConfigDir } from '../../config/loader.js';
import { detect } from '../../detector/index.js';
import { MCPRegistry } from '../../mcp/registry.js';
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

# OpenRouter (access to 100+ models)
# OPENROUTER_API_KEY=

# OpenAI-compatible API (Together, Groq, DeepSeek, etc.)
# OPENAI_COMPATIBLE_API_KEY=
# Set base URL in .cacode.yml: llm.baseUrl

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
  provider: anthropic      # anthropic | openai | ollama | gemini | openrouter | openai-compatible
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
    - "*.min.js"
    - "*.min.css"
    - "vendor/**"
    - "storage/**"
    - "public/build/**"
    - "public/vendor/**"
    - ".next/**"
    - ".nuxt/**"
    - ".angular/**"
    - "__pycache__/**"
    - ".venv/**"
    - "target/**"
    - "bin/**"
    - "obj/**"
    - ".idea/**"
    - ".vscode/**"
  concurrency: 3

database:
  enabled: true

mcp:
  servers: []

report:
  outputDir: ./cacode-reports
  openInBrowser: true
`;

/**
 * Generates the MCP servers YAML block based on detected languages/database.
 */
function buildMCPServersYaml(
  languages: string[],
  dbType?: string,
): string {
  const registry = new MCPRegistry();
  const servers: Array<{ name: string; command: string; args: string[] }> = [];
  const seen = new Set<string>();

  // Get MCP servers for each detected language
  const langMap = registry.loadLanguageMap();
  for (const lang of languages) {
    const langServers = langMap[lang] ?? [];
    for (const s of langServers) {
      if (!seen.has(s.name)) {
        seen.add(s.name);
        servers.push({ name: s.name, command: s.command, args: s.args });
      }
    }
  }

  // Get MCP servers for detected database
  if (dbType) {
    const dbMap = registry.loadDatabaseMap();
    const dbServers = dbMap[dbType] ?? [];
    for (const s of dbServers) {
      if (!seen.has(s.name)) {
        seen.add(s.name);
        servers.push({ name: s.name, command: s.command, args: s.args });
      }
    }
  }

  if (servers.length === 0) {
    return `mcp:
  servers: []
  # No MCP servers found for your project.
  # You can add them manually:
  # servers:
  #   - name: my-mcp-server
  #     command: npx
  #     args: ["-y", "@scope/mcp-server"]`;
  }

  let yaml = `mcp:
  servers:`;

  for (const server of servers) {
    const argsStr = server.args.map(a => `"${a}"`).join(', ');
    yaml += `
    - name: ${server.name}
      command: ${server.command}
      args: [${argsStr}]`;
  }

  return yaml;
}

function buildProjectConfig(projectPath: string): string {
  let languages: string[] = [];
  let dbType: string | undefined;
  let langSummary = '';

  // Try to detect the project
  try {
    // Use synchronous detection hints from common files
    languages = detectLanguagesSync(projectPath);
    dbType = detectDatabaseSync(projectPath);

    if (languages.length > 0) {
      langSummary = `# Detected languages: ${languages.join(', ')}`;
      logger.info(`Lenguajes detectados: ${languages.join(', ')}`);
    }
    if (dbType) {
      langSummary += `\n# Detected database: ${dbType}`;
      logger.info(`Base de datos detectada: ${dbType}`);
    }
  } catch {
    // Detection failed, generate generic config
  }

  const mcpBlock = buildMCPServersYaml(languages, dbType);

  return `# ============================================
# CACode - Project Configuration
# ============================================
# Generated by: cacode init
# This config is specific to THIS project.
# Esta configuracion es especifica para ESTE proyecto.
#
# Global config: ~/.cacode/.cacode.yml
# ============================================
${langSummary ? '\n' + langSummary + '\n' : ''}
# llm:
#   provider: anthropic
#   model: claude-sonnet-4-20250514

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
    - "*.min.js"
    - "*.min.css"
    - "vendor/**"
    - "storage/**"
    - "public/build/**"
    - "public/vendor/**"
    - ".next/**"
    - ".nuxt/**"
    - ".angular/**"
    - "__pycache__/**"
    - ".venv/**"
    - "target/**"
    - "bin/**"
    - "obj/**"
    - ".idea/**"
    - ".vscode/**"

database:
  enabled: ${dbType ? 'true' : 'false'}

${mcpBlock}

report:
  outputDir: ./cacode-reports
  openInBrowser: true
`;
}

/**
 * Synchronous language detection from common project files.
 */
function detectLanguagesSync(projectPath: string): string[] {
  const languages: string[] = [];

  // Check package.json for JS/TS
  const pkgPath = path.join(projectPath, 'package.json');
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
      const deps = { ...pkg.dependencies, ...pkg.devDependencies };

      if (deps['typescript'] || fs.existsSync(path.join(projectPath, 'tsconfig.json'))) {
        languages.push('TypeScript');
      }
      languages.push('JavaScript');

      // Detect frameworks
      if (deps['@angular/core']) languages.push('Angular');
      if (deps['react']) languages.push('React');
      if (deps['vue']) languages.push('Vue');
      if (deps['svelte']) languages.push('Svelte');
      if (deps['next']) languages.push('Next.js');
      if (deps['express']) languages.push('Express');
      if (deps['nestjs'] || deps['@nestjs/core']) languages.push('NestJS');
    } catch { /* ignore */ }
  }

  // Check for Python
  if (
    fs.existsSync(path.join(projectPath, 'requirements.txt')) ||
    fs.existsSync(path.join(projectPath, 'pyproject.toml')) ||
    fs.existsSync(path.join(projectPath, 'setup.py')) ||
    fs.existsSync(path.join(projectPath, 'Pipfile'))
  ) {
    languages.push('Python');

    // Check for Django
    if (fs.existsSync(path.join(projectPath, 'manage.py'))) {
      languages.push('Django');
    }
  }

  // Check for Go
  if (fs.existsSync(path.join(projectPath, 'go.mod'))) {
    languages.push('Go');
  }

  // Check for Rust
  if (fs.existsSync(path.join(projectPath, 'Cargo.toml'))) {
    languages.push('Rust');
  }

  // Check for Java
  if (fs.existsSync(path.join(projectPath, 'pom.xml')) || fs.existsSync(path.join(projectPath, 'build.gradle'))) {
    languages.push('Java');
  }

  // Check for PHP / Laravel
  const composerPath = path.join(projectPath, 'composer.json');
  if (fs.existsSync(composerPath)) {
    languages.push('PHP');
    try {
      const composer = JSON.parse(fs.readFileSync(composerPath, 'utf-8'));
      const deps = { ...composer.require, ...composer['require-dev'] };
      if (deps['laravel/framework'] || fs.existsSync(path.join(projectPath, 'artisan'))) {
        languages.push('Laravel');
      }
      if (deps['symfony/framework-bundle']) {
        languages.push('Symfony');
      }
    } catch { /* ignore */ }
  }

  return [...new Set(languages)];
}

/**
 * Synchronous database detection from project files.
 */
function detectDatabaseSync(projectPath: string): string | undefined {
  // Check .env file
  const envPath = path.join(projectPath, '.env');
  if (fs.existsSync(envPath)) {
    try {
      const envContent = fs.readFileSync(envPath, 'utf-8');
      const dbTypeMatch = envContent.match(/DB_TYPE\s*=\s*(\w+)/i);
      if (dbTypeMatch) return dbTypeMatch[1].toLowerCase();

      const urlMatch = envContent.match(/DATABASE_URL\s*=\s*(\S+)/i);
      if (urlMatch) {
        const url = urlMatch[1];
        if (url.startsWith('postgresql://') || url.startsWith('postgres://')) return 'postgresql';
        if (url.startsWith('mysql://')) return 'mysql';
        if (url.startsWith('mongodb://') || url.startsWith('mongodb+srv://')) return 'mongodb';
        if (url.startsWith('sqlite:')) return 'sqlite';
      }
    } catch { /* ignore */ }
  }

  // Check package.json for DB drivers
  const pkgPath = path.join(projectPath, 'package.json');
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
      const deps = { ...pkg.dependencies, ...pkg.devDependencies };

      if (deps['pg'] || deps['@prisma/client'] || deps['typeorm']) {
        if (deps['pg']) return 'postgresql';
        if (deps['mysql2'] || deps['mysql']) return 'mysql';
      }
      if (deps['mongoose'] || deps['mongodb']) return 'mongodb';
      if (deps['better-sqlite3'] || deps['sqlite3']) return 'sqlite';
    } catch { /* ignore */ }
  }

  return undefined;
}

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
  console.log(`  3. Initialize per-project (in your project dir) / Inicializa por proyecto:`);
  console.log(`     cd ./my-project && cacode init`);
  console.log('');
  console.log(`  4. Analyze / Analiza:`);
  console.log(`     cacode analyze ./my-project`);
  console.log('');
}

function initProject(force: boolean): void {
  const configPath = path.join(process.cwd(), '.cacode.yml');

  if (fs.existsSync(configPath) && !force) {
    logger.error('.cacode.yml already exists. Use --force to overwrite.');
    process.exit(1);
  }

  const projectConfig = buildProjectConfig(process.cwd());
  fs.writeFileSync(configPath, projectConfig, 'utf-8');
  logger.success('Created .cacode.yml');

  // Show what was configured
  console.log('');
  logger.info('MCP servers configured in .cacode.yml based on your project.');
  logger.info('Edit .cacode.yml to add, remove, or customize MCP servers.');
  console.log('');

  const globalDir = getGlobalConfigDir();
  const globalEnv = path.join(globalDir, '.env');
  if (!fs.existsSync(globalEnv)) {
    logger.warn('Global config not found. Run this first:');
    console.log('');
    console.log('  cacode init --global');
    console.log('');
  } else {
    console.log('  Ready! Run: cacode analyze .');
    console.log('');
  }
}
