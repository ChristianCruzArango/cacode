# CACode

**Open-source code analysis tool** that reviews your projects for code quality, best practices, performance, security, architecture, and database issues. Connects to any LLM, discovers MCP servers automatically, analyzes your database schema, and generates an interactive HTML report.

**Herramienta open-source de analisis de codigo** que revisa tus proyectos en busca de calidad de codigo, buenas practicas, rendimiento, seguridad, arquitectura y problemas de base de datos. Se conecta a cualquier LLM, descubre servidores MCP automaticamente, analiza el esquema de tu base de datos y genera un reporte HTML interactivo.

---

## Table of Contents / Tabla de Contenidos

- [Installation / Instalacion](#installation--instalacion)
- [Initial Setup / Configuracion Inicial](#initial-setup--configuracion-inicial)
- [Quick Start / Inicio Rapido](#quick-start--inicio-rapido)
- [Commands / Comandos](#commands--comandos)
- [Configuration / Configuracion](#configuration--configuracion)
- [LLM Providers / Proveedores LLM](#llm-providers--proveedores-llm)
- [Database Analysis / Analisis de Base de Datos](#database-analysis--analisis-de-base-de-datos)
- [MCP Integration / Integracion MCP](#mcp-integration--integracion-mcp)
- [Git Remote Analysis / Analisis de Repositorios Git](#git-remote-analysis--analisis-de-repositorios-git)
- [CI/CD Integration / Integracion CI/CD](#cicd-integration--integracion-cicd)
- [Report / Reporte](#report--reporte)
- [Custom Rules / Reglas Personalizadas](#custom-rules--reglas-personalizadas)
- [Examples / Ejemplos](#examples--ejemplos)

---

## Installation / Instalacion

```bash
npm install -g cacode
```

**Requirements / Requisitos:** Node.js >= 18.0.0

---

## Initial Setup / Configuracion Inicial

### Option A: You have Claude Code installed (zero config)

If you already have [Claude Code](https://claude.com/claude-code) installed and authenticated, **you don't need to configure anything**. CACode will detect it automatically and ask if you want to use it:

Si ya tienes [Claude Code](https://claude.com/claude-code) instalado y autenticado, **no necesitas configurar nada**. CACode lo detecta automaticamente y te pregunta si quieres usarlo:

```bash
cacode analyze ./my-project
# > Claude Code detectado en tu sistema.
# > ¿Deseas usar Claude Code para el analisis? (y/n): y
# > Usando Claude Code como proveedor LLM
```

No API keys needed. Uses your existing Claude Code subscription transparently.

Sin API keys. Usa tu suscripcion existente de Claude Code de forma transparente.

### Option B: Configure an API key (any provider)

If you prefer to use a specific provider, or don't have Claude Code, configure an API key:

Si prefieres usar un proveedor especifico, o no tienes Claude Code, configura una API key:

```bash
cacode init --global
```

This creates two files / Esto crea dos archivos:

```
~/.cacode/
  ├── .env                # API keys + database credentials
  └── .cacode.yml         # Default analysis settings
```

| OS | Location / Ubicacion |
|---|---|
| **Windows** | `C:\Users\<you>\.cacode\` |
| **macOS** | `/Users/<you>/.cacode/` |
| **Linux** | `/home/<you>/.cacode/` |

### 1. Set your API key / Configura tu API key

Edit `~/.cacode/.env`:

```env
# Choose ONE provider / Elige UN proveedor:

# Anthropic (Claude) - Default / Por defecto
ANTHROPIC_API_KEY=sk-ant-xxxxxxxxxxxxxxxxxxxx

# OpenAI (GPT)
# OPENAI_API_KEY=sk-xxxxxxxxxxxxxxxxxxxx

# Google Gemini
# GEMINI_API_KEY=AIxxxxxxxxxxxxxxxxxxxxx

# OpenRouter (200+ models with one key / 200+ modelos con una key)
# OPENROUTER_API_KEY=sk-or-xxxxxxxxxxxxxxxxxxxx

# Ollama - No API key needed / No necesita API key
# Just run: ollama serve
```

### 2. (Optional) Set database credentials / (Opcional) Configura credenciales de BD

In the same `~/.cacode/.env`:

En el mismo `~/.cacode/.env`:

```env
# Database connection / Conexion a base de datos
DB_TYPE=postgresql
DATABASE_URL=postgresql://user:password@localhost:5432/mydb
```

That's it. You configure once, analyze any project.

Eso es todo. Configuras una vez, analizas cualquier proyecto.

---

## Quick Start / Inicio Rapido

**English:**

```bash
# 1. Install
npm install -g cacode

# 2. Configure (one time only)
cacode init --global
# Edit ~/.cacode/.env with your API key

# 3. Analyze any project (3 modes)
cacode analyze ./my-project                          # Local project
cacode analyze https://github.com/user/repo.git      # Git repository
cacode analyze ./src/controllers/auth.ts             # Single file

# The report opens automatically in your browser
```

**Espanol:**

```bash
# 1. Instalar
npm install -g cacode

# 2. Configurar (solo una vez)
cacode init --global
# Edita ~/.cacode/.env con tu API key

# 3. Analiza lo que necesites (3 modos)
cacode analyze ./mi-proyecto                         # Proyecto local
cacode analyze https://github.com/user/repo.git      # Repositorio Git
cacode analyze ./src/controllers/auth.ts             # Archivo individual

# El reporte se abre automaticamente en tu navegador
```

---

## Commands / Comandos

### `cacode init`

Initialize configuration files.

Inicializa archivos de configuracion.

```bash
# Global setup (one time) - creates ~/.cacode/.env and ~/.cacode/.cacode.yml
# Configuracion global (una vez) - crea ~/.cacode/.env y ~/.cacode/.cacode.yml
cacode init --global

# Per-project overrides (optional) - creates .cacode.yml in current directory
# Sobreescrituras por proyecto (opcional) - crea .cacode.yml en directorio actual
cacode init

# Overwrite existing / Sobreescribir existente
cacode init --global --force
```

### `cacode analyze [path]`

Main command. Analyzes a local project, a remote Git repository, or a single file.

Comando principal. Analiza un proyecto local, un repositorio Git remoto, o un archivo individual.

```bash
# ── Local project / Proyecto local ──
cacode analyze                     # Current directory / Directorio actual
cacode analyze ./my-project        # Specific path / Ruta especifica

# ── Git repository / Repositorio Git ──
cacode analyze https://github.com/user/repo.git
cacode analyze https://github.com/user/repo.git --branch develop

# ── Single file / Archivo individual ──
cacode analyze ./src/auth/login.ts
cacode analyze ./app/Http/Controllers/UserController.php
cacode analyze C:\Projects\my-app\src\index.js
```

**Single file mode** runs a fast, focused analysis on just one file. Perfect for quick reviews during development. It detects the project context (language, framework) from the parent directory but only analyzes the specified file.

**El modo archivo individual** ejecuta un analisis rapido y enfocado en un solo archivo. Perfecto para revisiones rapidas durante el desarrollo. Detecta el contexto del proyecto (lenguaje, framework) desde el directorio padre pero solo analiza el archivo especificado.

**Options / Opciones:**

| Option / Opcion | Description (EN) | Descripcion (ES) |
|---|---|---|
| `--provider <name>` | LLM provider: `anthropic`, `openai`, `gemini`, `ollama`, `openrouter`, `openai-compatible`, `claude-code` | Proveedor LLM |
| `--model <model>` | LLM model to use | Modelo LLM a usar |
| `--config <path>` | Path to `.cacode.yml` | Ruta al archivo `.cacode.yml` |
| `--output <dir>` | Output directory for reports | Directorio de salida para reportes |
| `--no-browser` | Don't open report in browser | No abrir reporte en navegador |
| `-v, --verbose` | Enable debug logging | Habilitar logs de depuracion |
| `--ci` | CI mode: non-zero exit if score < threshold | Modo CI: codigo de salida no-zero si score < threshold |
| `--threshold <n>` | Minimum score for CI mode (default: 70) | Score minimo para modo CI (default: 70) |
| `--format <fmt>` | Output format: `html` or `json` | Formato de salida: `html` o `json` |
| `--since <ref>` | Only analyze files changed since git ref | Solo analizar archivos cambiados desde ref de git |
| `--branch <branch>` | Git branch to clone (remote repos) | Rama de git a clonar (repos remotos) |
| `--lang <lang>` | Report language: `en` or `es` | Idioma del reporte: `en` o `es` |

### `cacode registry`

Search for available MCP servers.

Busca servidores MCP disponibles.

```bash
cacode registry search typescript
cacode registry search postgresql
cacode registry list
```

---

## Configuration / Configuracion

CACode uses a layered configuration system. You configure everything once globally, and optionally override per project.

CACode usa un sistema de configuracion por capas. Configuras todo una vez de forma global, y opcionalmente sobreescribes por proyecto.

### File locations / Ubicacion de archivos

```
~/.cacode/                             # GLOBAL (all projects / todos los proyectos)
  ├── .env                             # API keys, database credentials
  └── .cacode.yml                      # Default analysis settings

./my-project/                          # PER-PROJECT overrides (optional / opcional)
  └── .cacode.yml                      # Only what you want to change
```

### Priority order / Orden de prioridad

Later sources override earlier ones / Las fuentes posteriores sobreescriben las anteriores:

```
1. Built-in defaults          (lowest priority / menor prioridad)
2. ~/.cacode/.cacode.yml             (global config)
3. ./project/.cacode.yml             (project config)
4. ~/.cacode/.env                    (global env vars)
5. ./project/.env                    (project env vars - DB only)
6. CLI flags                  (highest priority / mayor prioridad)
```

### Global config / Configuracion global

`~/.cacode/.cacode.yml`:

```yaml
llm:
  provider: anthropic                    # anthropic | openai | ollama | gemini
  model: claude-sonnet-4-20250514  # Model name / Nombre del modelo
  maxTokens: 4096
  temperature: 0.2

analysis:
  categories:
    - best-practices    # Code quality / Calidad de codigo
    - performance       # Bottlenecks / Cuellos de botella
    - security          # Vulnerabilities / Vulnerabilidades
    - rendering         # UI optimization / Optimizacion de UI
    - architecture      # Design patterns / Patrones de diseno
    - database          # DB schema & queries / Esquema y queries de BD
  exclude:
    - "node_modules/**"
    - "dist/**"
    - "build/**"
    - ".git/**"
    - "coverage/**"
  concurrency: 3        # Parallel analysis / Analisis paralelo
  maxFileSize: 100000   # Max file size in bytes / Tamano maximo en bytes

database:
  enabled: true
  readOnly: true         # Read-only connection / Conexion solo lectura
  connectionTimeout: 10000

mcp:
  autoDiscover: true     # Auto-discover MCP servers / Auto-descubrir servidores MCP
  servers: []            # Custom servers / Servidores personalizados

report:
  outputDir: ./cacode-reports
  openInBrowser: true
  format: html           # html | json
  includeSourceCode: true
```

### Per-project override / Sobreescritura por proyecto

If a specific project needs different settings, create `./project/.cacode.yml` with **only the fields you want to change**:

Si un proyecto necesita ajustes diferentes, crea `./project/.cacode.yml` con **solo los campos que quieras cambiar**:

```yaml
# Only analyze security for this project
# Solo analizar seguridad para este proyecto
analysis:
  categories:
    - security
    - performance

# Disable database for this project
# Deshabilitar base de datos para este proyecto
database:
  enabled: false
```

---

## LLM Providers / Proveedores LLM

### Claude Code (zero config / sin configuracion)

If Claude Code is installed on your system, CACode can use it directly. No API key needed.

Si Claude Code esta instalado en tu sistema, CACode puede usarlo directamente. No necesita API key.

```bash
# Auto-detected / Auto-detectado
cacode analyze ./my-project
# CACode asks: "¿Deseas usar Claude Code para el analisis?"

# Or explicitly / O explicitamente
cacode analyze ./my-project --provider claude-code
cacode analyze ./my-project --provider claude-code --model opus
```

Available models via Claude Code: `sonnet` (default), `opus`, `haiku`

### API Key Providers / Proveedores con API Key

All API keys go in `~/.cacode/.env`. You set them once.

Todas las API keys van en `~/.cacode/.env`. Las configuras una vez.

### Anthropic (Claude)

```env
# ~/.cacode/.env
ANTHROPIC_API_KEY=sk-ant-...
```

```bash
cacode analyze . --provider anthropic --model claude-sonnet-4-20250514
```

### OpenAI (GPT)

```env
# ~/.cacode/.env
OPENAI_API_KEY=sk-...
```

```bash
cacode analyze . --provider openai --model gpt-4o
```

### Ollama (Local Models / Modelos Locales)

No API key needed. Ollama must be running locally.

No necesita API key. Ollama debe estar ejecutandose localmente.

```bash
# Start Ollama first / Inicia Ollama primero
ollama serve

# Then analyze / Luego analiza
cacode analyze . --provider ollama --model llama3
cacode analyze . --provider ollama --model deepseek-coder
cacode analyze . --provider ollama --model mistral
```

### Google Gemini

```env
# ~/.cacode/.env
GEMINI_API_KEY=AI...
```

```bash
cacode analyze . --provider gemini --model gemini-pro
```

### OpenRouter (access 200+ models / acceso a 200+ modelos)

Use any model from [OpenRouter](https://openrouter.ai/) (Anthropic, OpenAI, Meta, Mistral, etc.) with a single API key.

Usa cualquier modelo de [OpenRouter](https://openrouter.ai/) (Anthropic, OpenAI, Meta, Mistral, etc.) con una sola API key.

```env
# ~/.cacode/.env
OPENROUTER_API_KEY=sk-or-...
```

```bash
cacode analyze . --provider openrouter --model anthropic/claude-sonnet-4
cacode analyze . --provider openrouter --model openai/gpt-4o
cacode analyze . --provider openrouter --model meta-llama/llama-3-70b
```

### OpenAI-Compatible (custom endpoints / endpoints personalizados)

Use any API that follows the OpenAI format (LM Studio, vLLM, Azure OpenAI, etc.).

Usa cualquier API que siga el formato OpenAI (LM Studio, vLLM, Azure OpenAI, etc.).

```env
# ~/.cacode/.env
OPENAI_COMPATIBLE_API_KEY=your-key
```

```yaml
# ~/.cacode/.cacode.yml
llm:
  provider: openai-compatible
  model: my-custom-model
  baseUrl: http://localhost:8080/v1
```

### Auto-detection / Auto-deteccion

The provider is auto-detected from the API key in your `.env` if `--provider` is not specified:

El proveedor se auto-detecta desde la API key en tu `.env` si no se especifica `--provider`:

| API Key / Variable | Provider detected / Proveedor detectado | Default model / Modelo default |
|---|---|---|
| `ANTHROPIC_API_KEY` | Anthropic | claude-sonnet-4-20250514 |
| `OPENAI_API_KEY` | OpenAI | gpt-4o |
| `GEMINI_API_KEY` | Gemini | gemini-pro |
| `OPENROUTER_API_KEY` | OpenRouter | anthropic/claude-sonnet-4 |
| (none - Claude Code installed) | Claude Code CLI | sonnet |

Priority order: Anthropic > OpenAI > Gemini > OpenRouter > Claude Code CLI

Orden de prioridad: Anthropic > OpenAI > Gemini > OpenRouter > Claude Code CLI

---

## Database Analysis / Analisis de Base de Datos

CACode connects to your database to analyze schema, indexes, queries, and data flow.

CACode se conecta a tu base de datos para analizar esquema, indices, queries y flujo de datos.

### Setup / Configuracion

Add database credentials to `~/.cacode/.env`:

Agrega credenciales de BD a `~/.cacode/.env`:

```env
DB_TYPE=postgresql
DATABASE_URL=postgresql://user:password@localhost:5432/mydb
```

Or, if different projects use different databases, put them in the project's own `.env`:

O, si diferentes proyectos usan diferentes bases de datos, ponlos en el `.env` del propio proyecto:

```env
# ./my-project/.env
DB_TYPE=mysql
DATABASE_URL=mysql://user:password@localhost:3306/projectdb
```

### Supported Databases / Bases de Datos Soportadas

| Database | Driver | URL format |
|---|---|---|
| PostgreSQL | `pg` | `postgresql://user:pass@host:5432/db` |
| MySQL / MariaDB | `mysql2` | `mysql://user:pass@host:3306/db` |
| SQLite | `better-sqlite3` | `sqlite:./path/to/file.db` |
| MongoDB | `mongodb` | `mongodb://user:pass@host:27017/db` |

### ORM Detection / Deteccion de ORM

Automatically detects your ORM from project files:

Detecta automaticamente tu ORM desde los archivos del proyecto:

- **Prisma** - from `prisma/schema.prisma` or `package.json`
- **TypeORM** - from `package.json` (`typeorm`)
- **Sequelize** - from `package.json` (`sequelize`)
- **Drizzle** - from `package.json` (`drizzle-orm`)
- **SQLAlchemy** - from `requirements.txt`
- **Django ORM** - from `requirements.txt` or `manage.py`

### What Gets Analyzed / Que Se Analiza

- **Schema**: Tables, columns, types, primary keys, foreign keys / Tablas, columnas, tipos, PKs, FKs
- **Indexes**: Missing indexes, redundant indexes / Indices faltantes, indices redundantes
- **Queries**: Raw SQL and ORM queries found in code / SQL crudo y queries ORM en el codigo
- **Data Flow**: Endpoint -> Service -> Query -> Table tracing / Trazado de flujo
- **N+1 Detection**: Queries inside loops / Queries dentro de loops
- **Security**: SQL injection, hardcoded credentials / Inyeccion SQL, credenciales hardcodeadas
- **ER Diagram**: Visual entity-relationship diagram in the report / Diagrama ER visual en el reporte

---

## MCP Integration / Integracion MCP

CACode discovers and installs [MCP (Model Context Protocol)](https://modelcontextprotocol.io/) servers to enhance analysis with specialized tools.

CACode descubre e instala servidores [MCP (Model Context Protocol)](https://modelcontextprotocol.io/) para mejorar el analisis con herramientas especializadas.

### Auto-Discovery / Auto-Descubrimiento

When `mcp.autoDiscover` is enabled (default), CACode:

Cuando `mcp.autoDiscover` esta habilitado (por defecto), CACode:

1. Detects your project's languages and database / Detecta los lenguajes y base de datos
2. Searches the MCP registry for matching servers / Busca servidores en el registro MCP
3. Installs them via `npx` (no manual setup) / Los instala via `npx` (sin configuracion manual)
4. Runs their analysis tools against your code / Ejecuta sus herramientas de analisis contra tu codigo
5. Feeds results as context to the LLM / Alimenta los resultados como contexto al LLM

### Custom MCP Servers / Servidores MCP Personalizados

Add to `~/.cacode/.cacode.yml` (global) or `./project/.cacode.yml` (per-project):

Agrega a `~/.cacode/.cacode.yml` (global) o `./project/.cacode.yml` (por proyecto):

```yaml
mcp:
  servers:
    - name: my-custom-linter
      command: npx
      args: ["-y", "@my-org/mcp-linter"]
      env:
        CUSTOM_VAR: "value"

    - name: security-scanner
      command: npx
      args: ["-y", "@security/mcp-scanner"]
```

---

## Skills Integration / Integracion de Skills

CACode automatically fetches community best practices from [skills.sh](https://skills.sh/) based on your detected frameworks and languages. These guidelines are injected into the LLM prompt for more accurate, framework-aware analysis.

CACode obtiene automaticamente mejores practicas de la comunidad desde [skills.sh](https://skills.sh/) basandose en los frameworks y lenguajes detectados. Estas guias se inyectan en el prompt del LLM para un analisis mas preciso y consciente del framework.

### How it works / Como funciona

1. CACode detects your project's frameworks (React, Angular, Laravel, etc.)
2. Resolves matching skills from the `skills-map.json` registry
3. Fetches skill content (markdown best practices) from GitHub
4. Injects them as LLM context alongside MCP results and framework knowledge

### Available skills / Skills disponibles

| Framework | Skills |
|---|---|
| React / Next.js | `vercel-react-best-practices`, `next-best-practices` |
| Angular | `angular-component`, `angular-signals` |
| Vue | `vue-best-practices`, `vue-pinia-best-practices`, `vue-testing-best-practices` |
| Svelte | `svelte5-best-practices` |
| NestJS | `nestjs-best-practices` (architecture, security, database, performance) |
| Laravel | `laravel-specialist` (Eloquent, routing, queues) |
| Express | `nodejs-backend-patterns` |
| Django | `python-design-patterns`, `python-performance-optimization` |
| TypeScript | `vercel-composition-patterns` |
| Python | `python-anti-patterns`, `python-type-safety` |
| Security | `secrets-management` |
| Database | `postgresql-table-design`, `sql-optimization-patterns` |
| Architecture | `architecture-patterns` |

Skills are fetched from public GitHub repos and cached during analysis. No configuration needed.

Los skills se obtienen de repos publicos de GitHub y se cachean durante el analisis. No necesita configuracion.

---

## Git Remote Analysis / Analisis de Repositorios Git

Analyze any public Git repository directly by URL. Just paste the GitHub (or GitLab/Bitbucket) link and CACode handles everything: cloning, analyzing, generating the report, and cleaning up.

Analiza cualquier repositorio Git publico directamente por URL. Solo pega el enlace de GitHub (o GitLab/Bitbucket) y CACode se encarga de todo: clonar, analizar, generar el reporte y limpiar.

### Supported URL formats / Formatos de URL soportados

```bash
# GitHub - HTTPS (with or without .git)
cacode analyze https://github.com/user/repo.git
cacode analyze https://github.com/user/repo

# GitLab
cacode analyze https://gitlab.com/user/repo.git

# Bitbucket
cacode analyze https://bitbucket.org/user/repo.git

# Specific branch / Rama especifica
cacode analyze https://github.com/user/repo.git --branch develop
cacode analyze https://github.com/user/repo --branch feature/auth

# SSH (requires SSH key configured / requiere clave SSH configurada)
cacode analyze git@github.com:user/repo.git
```

### How it works / Como funciona

When you provide a Git URL instead of a local path, CACode runs the following process automatically:

Cuando proporcionas una URL de Git en lugar de una ruta local, CACode ejecuta el siguiente proceso automaticamente:

```
cacode analyze https://github.com/user/repo.git
                        │
                        ▼
           ┌────────────────────────┐
           │  1. Detect Git URL     │  Recognizes GitHub, GitLab, Bitbucket
           │     Detectar URL Git   │  URLs automatically (HTTPS or SSH)
           └───────────┬────────────┘
                       ▼
           ┌────────────────────────┐
           │  2. Shallow clone      │  git clone --depth 1 to temp directory
           │     Clonar superficial │  Fast: only downloads latest commit
           └───────────┬────────────┘
                       ▼
           ┌────────────────────────┐
           │  3. Full analysis      │  Same pipeline as local projects:
           │     Analisis completo  │  languages, MCP, LLM, DB, report
           └───────────┬────────────┘
                       ▼
           ┌────────────────────────┐
           │  4. Generate report    │  HTML report saved locally and
           │     Generar reporte    │  opened in your browser
           └───────────┬────────────┘
                       ▼
           ┌────────────────────────┐
           │  5. Cleanup            │  Temporary clone deleted
           │     Limpiar            │  automatically after analysis
           └────────────────────────┘
```

### Step by step example / Ejemplo paso a paso

**English:**

```bash
# 1. You find a GitHub project you want to review
#    No need to fork, clone, or download anything

# 2. Run CACode with the GitHub URL
cacode analyze https://github.com/expressjs/express.git

# 3. CACode will:
#    - Clone the repo to a temp folder (fast shallow clone)
#    - Detect languages (JavaScript 92%, etc.)
#    - Search and connect MCP servers for detected frameworks
#    - Analyze all source code files with the configured LLM
#    - Generate an HTML report and open it in your browser
#    - Delete the temp folder automatically

# 4. Want a specific branch?
cacode analyze https://github.com/expressjs/express.git --branch 5.x

# 5. Want verbose output to see every step?
cacode analyze https://github.com/user/repo --verbose
```

**Espanol:**

```bash
# 1. Encuentras un proyecto en GitHub que quieres revisar
#    No necesitas hacer fork, clonar ni descargar nada

# 2. Ejecuta CACode con la URL de GitHub
cacode analyze https://github.com/expressjs/express.git

# 3. CACode hara:
#    - Clonar el repo a una carpeta temporal (clone superficial rapido)
#    - Detectar lenguajes (JavaScript 92%, etc.)
#    - Buscar y conectar MCP servers para los frameworks detectados
#    - Analizar todos los archivos de codigo con el LLM configurado
#    - Generar un reporte HTML y abrirlo en tu navegador
#    - Eliminar la carpeta temporal automaticamente

# 4. ¿Quieres una rama especifica?
cacode analyze https://github.com/expressjs/express.git --branch 5.x

# 5. ¿Quieres ver cada paso en detalle?
cacode analyze https://github.com/user/repo --verbose
```

### Important notes / Notas importantes

- **Public repos only** (unless you have SSH keys configured for private repos) / **Solo repos publicos** (a menos que tengas claves SSH configuradas para repos privados)
- **Requires `git` installed** on your system / **Requiere `git` instalado** en tu sistema
- Uses `--depth 1` (shallow clone) for speed — only the latest commit is downloaded / Usa `--depth 1` (clone superficial) para velocidad — solo se descarga el ultimo commit
- Clone timeout is 2 minutes — large repos may need a good connection / El timeout del clone es 2 minutos — repos grandes pueden necesitar buena conexion
- The temp folder is **always cleaned up**, even if the analysis fails / La carpeta temporal **siempre se limpia**, incluso si el analisis falla
- The `--branch` flag works with branch names and tags / El flag `--branch` funciona con nombres de rama y tags

---

## CI/CD Integration / Integracion CI/CD

Use CACode in your CI pipeline to enforce code quality standards.

Usa CACode en tu pipeline de CI para aplicar estandares de calidad de codigo.

### GitHub Actions

```yaml
name: Code Review
on: [push, pull_request]

jobs:
  review:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: '20'

      - name: Install CACode
        run: npm install -g cacode

      - name: Run Analysis
        env:
          ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
        run: cacode analyze . --ci --threshold 70 --format json --no-browser
```

### GitLab CI

```yaml
code-review:
  image: node:20
  script:
    - npm install -g cacode
    - cacode analyze . --ci --threshold 70 --format json --no-browser
  variables:
    ANTHROPIC_API_KEY: $ANTHROPIC_API_KEY
```

### CI Mode Options / Opciones de Modo CI

```bash
# Fail if score < 70 (default) / Falla si score < 70 (default)
cacode analyze . --ci

# Custom threshold / Threshold personalizado
cacode analyze . --ci --threshold 80

# JSON output for machine parsing / Salida JSON para parseo automatico
cacode analyze . --ci --threshold 75 --format json

# Only analyze changed files / Solo analizar archivos cambiados
cacode analyze . --ci --since HEAD~1

# Combined / Combinado
cacode analyze . --ci --threshold 80 --format json --no-browser --since HEAD~5
```

**Exit codes / Codigos de salida:**
- `0` - Score >= threshold (pass / aprobado)
- `1` - Score < threshold (fail / reprobado)

---

## Report / Reporte

### HTML Report Features / Caracteristicas del Reporte HTML

- **Overall Score**: Animated donut chart (0-100) / Puntaje general con grafico donut animado
- **Category Breakdown**: Individual scores per category / Puntajes individuales por categoria
- **Issue Cards**: Detailed issues with severity, description, suggestion, and code snippets / Tarjetas de issues con severidad, descripcion, sugerencia y fragmentos de codigo
- **Severity Filters**: Toggle Critical / Warning / Info / Filtros de severidad
- **Category Filters**: Filter by analysis category / Filtrar por categoria de analisis
- **Search**: Search issues by keyword / Buscar issues por palabra clave
- **Dark/Light Mode**: Toggle theme / Cambiar tema
- **Collapsible Sections**: Expand/collapse categories / Secciones colapsables
- **Database Section**: ER diagram, table cards, DB-specific issues / Diagrama ER, tarjetas de tablas, issues de BD
- **Print-Friendly**: Clean output for printing / Salida limpia para imprimir

### JSON Report / Reporte JSON

```bash
cacode analyze . --format json
```

Output structure / Estructura de salida:

```json
{
  "projectPath": "./my-project",
  "timestamp": "2026-02-23T...",
  "overallScore": 72,
  "categories": [
    { "category": "security", "score": 65, "issues": [...] },
    { "category": "performance", "score": 80, "issues": [...] }
  ],
  "issues": [...],
  "dbAnalysis": {
    "schema": { "tables": [...], "relations": [...], "indexes": [...] },
    "queriesFound": [...],
    "flows": [...]
  },
  "metadata": {
    "totalFiles": 51,
    "analyzedFiles": 38,
    "duration": 45000,
    "provider": "anthropic",
    "model": "claude-sonnet-4-20250514"
  }
}
```

---

## Custom Rules / Reglas Personalizadas

Create custom analysis rules in a `.cacode-rules/` directory (in the project or globally):

Crea reglas de analisis personalizadas en un directorio `.cacode-rules/` (en el proyecto o globalmente):

```yaml
# .cacode-rules/my-rules.yml
rules:
  - id: no-console-error
    category: best-practices
    severity: warning
    title: "console.error should use logger"
    description: "Use the project logger instead of console.error for consistent error handling."
    pattern: "console\\.error\\("
    languages: ["TypeScript", "JavaScript"]

  - id: no-any-params
    category: best-practices
    severity: warning
    title: "Function parameter typed as any"
    description: "Avoid using 'any' for function parameters. Use specific types."
    pattern: "\\(\\w+:\\s*any"
    languages: ["TypeScript"]
    filePattern: "src/.*\\.ts$"
```

### Rule Fields / Campos de Regla

| Field / Campo | Required / Requerido | Description (EN) | Descripcion (ES) |
|---|---|---|---|
| `id` | Yes / Si | Unique rule identifier | Identificador unico |
| `category` | Yes / Si | `best-practices`, `performance`, `security`, `rendering`, `architecture`, `database` | Categoria |
| `severity` | Yes / Si | `critical`, `warning`, `info` | Severidad |
| `title` | Yes / Si | Short issue title | Titulo corto del issue |
| `description` | Yes / Si | Detailed description | Descripcion detallada |
| `pattern` | Yes / Si | Regex pattern to match | Patron regex a buscar |
| `languages` | No | Limit to specific languages | Limitar a lenguajes especificos |
| `filePattern` | No | Regex to filter file paths | Regex para filtrar rutas |
| `suggestion` | No | How to fix the issue | Como corregir el issue |

---

## Analysis Categories / Categorias de Analisis

| Category / Categoria | What it checks / Que revisa |
|---|---|
| `best-practices` | Naming conventions, DRY, SOLID, error handling, code complexity / Convenciones, DRY, SOLID, manejo de errores |
| `performance` | Memory leaks, O(n^2), sync operations, N+1 queries, caching / Fugas de memoria, operaciones sincronas, N+1 |
| `security` | SQL injection, XSS, CSRF, hardcoded secrets, eval(), insecure URLs / Inyeccion SQL, XSS, secretos hardcodeados |
| `rendering` | Re-renders, missing memoization, missing keys, code splitting / Re-renders, memoizacion faltante |
| `architecture` | Separation of concerns, circular deps, god objects, coupling / Separacion de responsabilidades, acoplamiento |
| `database` | Schema normalization, missing indexes, N+1, transactions, SQL injection / Normalizacion, indices, transacciones |

---

## Examples / Ejemplos

### Basic analysis / Analisis basico

```bash
cacode analyze ./my-express-app
```

### Analyze with OpenAI / Analizar con OpenAI

```bash
# Set key once in ~/.cacode/.env: OPENAI_API_KEY=sk-...
cacode analyze . --provider openai --model gpt-4o
```

### Analyze with local model / Analizar con modelo local

```bash
ollama serve  # In another terminal / En otra terminal
cacode analyze . --provider ollama --model llama3
```

### Analyze only security and performance / Analizar solo seguridad y rendimiento

Create `./project/.cacode.yml`:

```yaml
analysis:
  categories:
    - security
    - performance
```

### Analyze remote repo / Analizar repo remoto

```bash
cacode analyze https://github.com/expressjs/express.git --branch 5.x
```

### JSON output for scripts / Salida JSON para scripts

```bash
cacode analyze . --format json --no-browser
cat cacode-reports/report-2026-02-23.json | jq '.overallScore'
```

### Full analysis with database / Analisis completo con base de datos

```bash
# ~/.cacode/.env already has:
# DB_TYPE=postgresql
# DATABASE_URL=postgresql://user:pass@localhost:5432/mydb

cacode analyze . --verbose
```

Output / Salida:

```
✓ Usando openrouter API (anthropic/claude-sonnet-4) para analisis profundo
[1/8] Detectando lenguajes...
  ✓ Lenguajes: TypeScript (65%), Python (30%), SQL (5%)
  ✓ Frameworks: NestJS, Prisma
[2/8] Detectando base de datos...
  ✓ postgresql via .env (ORM: Prisma)
[3/8] Configurando MCP servers...
  ✓ 2 MCP server(s) conectados
[4/8] Ejecutando MCP skills...
  ℹ MCP: 15 tool results + 3 resources obtenidos
[5/8] Obteniendo skills de best practices...
  ✓ 2 skills obtenidos de skills.sh
[6/8] Analizando codigo...
  ℹ 38 archivos de codigo recolectados
[7/8] Analizando base de datos...
  ✓ 12 tablas, 8 relaciones, 15 indices
[8/8] Generando reporte...
  ✓ Reporte: ./cacode-reports/report-2026-02-24.html

Score: 72/100
Critical: 3  Warning: 12  Info: 24
```

**Single file analysis / Analisis de archivo individual:**

```bash
cacode analyze ./src/auth/login.ts
```

```
ℹ Archivo: login.ts
[1/4] Detectando lenguajes...
  ✓ Lenguajes: TypeScript (100%)
  ✓ Frameworks: Express
[2/4] Analizando codigo...
  ℹ Archivo: login.ts (TypeScript, 2450 bytes)
[3/4] Generando reporte...
  ✓ Reporte: ./cacode-reports/report-2026-02-24.html

Score: 68/100
Critical: 1  Warning: 4  Info: 2
```

---

## All Environment Variables / Todas las Variables de Entorno

All variables go in `~/.cacode/.env`:

Todas las variables van en `~/.cacode/.env`:

| Variable | Description (EN) | Descripcion (ES) |
|---|---|---|
| `ANTHROPIC_API_KEY` | Anthropic/Claude API key | API key de Anthropic/Claude |
| `OPENAI_API_KEY` | OpenAI API key | API key de OpenAI |
| `GEMINI_API_KEY` | Google Gemini API key | API key de Google Gemini |
| `OPENROUTER_API_KEY` | OpenRouter API key (sk-or-...) | API key de OpenRouter |
| `OPENAI_COMPATIBLE_API_KEY` | Custom OpenAI-compatible API key | API key para API compatible con OpenAI |
| `DB_TYPE` | Database type: `postgresql`, `mysql`, `mongodb`, `sqlite` | Tipo de base de datos |
| `DATABASE_URL` | Database connection string | String de conexion a BD |

---

## Development / Desarrollo

```bash
# Clone the repo / Clonar el repo
git clone https://github.com/your-org/cacode.git
cd cacode

# Install dependencies / Instalar dependencias
npm install

# Build / Compilar
npm run build

# Run tests / Ejecutar tests
npm test

# Watch mode / Modo watch
npm run dev
```

---

## License / Licencia

MIT
