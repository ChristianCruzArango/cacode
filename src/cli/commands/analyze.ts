import path from 'node:path';
import fs from 'node:fs';
import type { Command } from 'commander';
import chalk from 'chalk';
import { loadConfig, loadEnvFiles } from '../../config/loader.js';
import type { CLIFlags } from '../../config/loader.js';
import { detect } from '../../detector/index.js';
import { collectFiles, collectSingleFile } from '../../analyzer/file-collector.js';
import { AnalysisEngine } from '../../analyzer/engine.js';
import { generateReport } from '../../report/generator.js';
import { openReport } from '../../report/browser.js';
import { resolveSource, cleanupSource } from '../../analyzer/git-source.js';
import { isClaudeCodeAvailable, detectAvailableProvider } from '../../llm/factory.js';
import { askYesNo } from '../../utils/prompt.js';
import { logger, setLogLevel } from '../../utils/logger.js';
import { MCPRegistry } from '../../mcp/registry.js';
import { MCPClientManager } from '../../mcp/client-manager.js';
import { MCPSkillRunner } from '../../mcp/skill-runner.js';
import { resolveSkills } from '../../skills/resolver.js';
import { fetchSkills } from '../../skills/fetcher.js';
import type { MCPServerConfig, MCPToolResult, SkillContext } from '../../types/index.js';
import {
  providerOption,
  modelOption,
  configOption,
  outputOption,
  noBrowserOption,
  verboseOption,
  ciOption,
  thresholdOption,
  formatOption,
  sinceOption,
  langOption,
} from '../options.js';

function hasApiKeyConfigured(): boolean {
  return !!(
    process.env['ANTHROPIC_API_KEY'] ||
    process.env['OPENAI_API_KEY'] ||
    process.env['GEMINI_API_KEY'] ||
    process.env['OPENROUTER_API_KEY'] ||
    process.env['OPENAI_COMPATIBLE_API_KEY']
  );
}

/**
 * Auto-resolves MCP servers based on detected languages and database.
 * Uses the local verified registry only (no remote/npm search).
 */
function resolveMCPServers(
  detection: {
    languages: Array<{ language: string }>;
    frameworks: Array<{ name: string }>;
    database?: { type: string };
  },
): MCPServerConfig[] {
  const registry = new MCPRegistry();
  const servers: MCPServerConfig[] = [];
  const seen = new Set<string>();

  // By language
  const langMap = registry.loadLanguageMap();
  for (const lang of detection.languages) {
    for (const s of langMap[lang.language] ?? []) {
      if (!seen.has(s.name)) {
        seen.add(s.name);
        servers.push({ name: s.name, command: s.command, args: s.args });
      }
    }
  }

  // By framework
  const fwMap = registry.loadFrameworkMap();
  for (const fw of detection.frameworks) {
    for (const s of fwMap[fw.name] ?? []) {
      if (!seen.has(s.name)) {
        seen.add(s.name);
        servers.push({ name: s.name, command: s.command, args: s.args });
      }
    }
  }

  // By database
  if (detection.database) {
    const dbMap = registry.loadDatabaseMap();
    for (const s of dbMap[detection.database.type] ?? []) {
      if (!seen.has(s.name)) {
        seen.add(s.name);
        servers.push({ name: s.name, command: s.command, args: s.args });
      }
    }
  }

  return servers;
}

/**
 * Add framework-specific file exclusions so we only analyze user-written code,
 * not framework boilerplate, generated files, or config stubs.
 */
function addFrameworkExcludes(
  detection: { frameworks: Array<{ name: string }> },
  config: { analysis: { exclude: string[] } },
): void {
  const frameworks = detection.frameworks.map(f => f.name.toLowerCase());
  const excl = config.analysis.exclude;

  if (frameworks.includes('laravel')) {
    excl.push(
      'config/**',
      'bootstrap/**',
      'database/migrations/**',
      'database/factories/**',
      'database/seeders/**',
      'public/index.php',
      'resources/lang/**',
      'resources/css/**',
      'resources/js/bootstrap.js',
      'routes/console.php',
      'routes/channels.php',
      'server.php',
      'artisan',
      'tests/**',
    );
  }

  if (frameworks.includes('django')) {
    excl.push(
      'manage.py',
      '**/settings.py',
      '**/wsgi.py',
      '**/asgi.py',
      '**/migrations/**',
      '**/admin.py',
      'tests/**',
      '**/tests.py',
    );
  }

  if (frameworks.includes('next.js')) {
    excl.push(
      'next.config.*',
      'postcss.config.*',
      'tailwind.config.*',
      'next-env.d.ts',
    );
  }

  if (frameworks.includes('angular')) {
    excl.push(
      'angular.json',
      'karma.conf.js',
      'tsconfig.app.json',
      'tsconfig.spec.json',
      'src/main.ts',
      'src/polyfills.ts',
      'src/test.ts',
      'src/environments/**',
    );
  }

  if (frameworks.includes('react')) {
    excl.push(
      'craco.config.*',
      'postcss.config.*',
      'tailwind.config.*',
      'src/reportWebVitals.*',
      'src/setupTests.*',
    );
  }

  if (frameworks.includes('express') || frameworks.includes('nestjs')) {
    excl.push(
      'jest.config.*',
      'tsconfig.build.json',
    );
  }

  if (frameworks.includes('symfony')) {
    excl.push(
      'config/**',
      'bin/console',
      'public/index.php',
      'migrations/**',
      'tests/**',
    );
  }
}

export function registerAnalyzeCommand(program: Command): void {
  program
    .command('analyze')
    .description('Analyze a project for code quality, performance, security, and more')
    .argument('[path]', 'Path to the project or Git URL to analyze', '.')
    .addOption(providerOption)
    .addOption(modelOption)
    .addOption(configOption)
    .addOption(outputOption)
    .addOption(noBrowserOption)
    .addOption(verboseOption)
    .addOption(ciOption)
    .addOption(thresholdOption)
    .addOption(formatOption)
    .addOption(sinceOption)
    .addOption(langOption)
    .action(async (projectPath: string, opts: Record<string, unknown>) => {
      if (opts.verbose) {
        setLogLevel('debug');
      }

      const flags: CLIFlags = {
        provider: opts.provider as string | undefined,
        model: opts.model as string | undefined,
        config: opts.config as string | undefined,
        output: opts.output as string | undefined,
        noBrowser: opts.browser === false,
        verbose: opts.verbose as boolean | undefined,
        ci: opts.ci as boolean | undefined,
        threshold: opts.threshold as number | undefined,
        format: opts.format as string | undefined,
        since: opts.since as string | undefined,
      };

      // ── Load .env files early so API keys are in process.env ──
      // Use CWD (where user runs the command), not projectPath (could be a URL).
      loadEnvFiles(process.cwd());

      // ── LLM provider auto-detection ──
      // Priority: 1) API key in env → use API directly (most reliable)
      //           2) Claude Code CLI → use as subprocess (less reliable)
      //           3) No LLM → static analysis only (limited)
      if (!flags.provider) {
        const apiProvider = detectAvailableProvider();
        if (apiProvider) {
          // API key found — use it directly (much more reliable than CLI)
          flags.provider = apiProvider.provider;
          flags.apiKey = apiProvider.apiKey;
          if (!flags.model) flags.model = apiProvider.model;
          logger.success(`Usando ${apiProvider.provider} API (${apiProvider.model}) para análisis profundo`);
        } else if (!flags.ci) {
          // No API key — try Claude Code CLI
          const claudeAvailable = await isClaudeCodeAvailable();
          if (claudeAvailable) {
            console.log('');
            logger.info(chalk.cyan('Claude Code detectado en tu sistema.'));
            console.log(chalk.dim('  Puedes usarlo para el analisis sin necesidad de configurar API keys.'));
            console.log(chalk.dim('  Tip: Configura ANTHROPIC_API_KEY para análisis más rápido y estable.'));
            console.log('');

            const useIt = await askYesNo(chalk.bold('¿Deseas usar Claude Code para el analisis?'));
            if (useIt) {
              flags.provider = 'claude-code';
              if (!flags.model) flags.model = 'sonnet';
              logger.success('Usando Claude Code como proveedor LLM');
            }
            console.log('');
          }

          if (!flags.provider) {
            console.log('');
            logger.warn(chalk.yellow('No se detectó un proveedor LLM configurado.'));
            console.log(chalk.dim('  El análisis se basará solo en reglas estáticas (más limitado).'));
            console.log(chalk.dim('  Para análisis profundo de lógica y patrones, configura una API key:'));
            console.log(chalk.cyan('    export ANTHROPIC_API_KEY=sk-ant-...'));
            console.log(chalk.dim('    o: export OPENAI_API_KEY=sk-...'));
            console.log(chalk.dim('    o: export GEMINI_API_KEY=...'));
            console.log(chalk.dim('    o: export OPENROUTER_API_KEY=sk-or-...'));
            console.log('');
          }
        } else {
          // CI mode
          const claudeAvailable = await isClaudeCodeAvailable();
          if (claudeAvailable) {
            flags.provider = 'claude-code';
            if (!flags.model) flags.model = 'sonnet';
            logger.info('CI mode: Claude Code detectado, usando automaticamente.');
          }
        }
      }

      // ── Resolve source: local path or Git URL ──
      let source;
      try {
        source = await resolveSource(projectPath);
      } catch (err) {
        logger.error((err as Error).message);
        process.exit(1);
      }

      const resolvedPath = source.localPath;
      const isSingleFile = !!source.singleFile;
      const clientManager = new MCPClientManager();

      try {
        if (source.repoUrl) {
          logger.success(`Repositorio clonado: ${source.repoUrl}`);
        }
        if (isSingleFile) {
          logger.info(`Archivo: ${path.basename(source.singleFile!)}`);
        }

        // 1. Load config (from .cacode.yml if exists, otherwise defaults)
        const config = loadConfig(resolvedPath, flags);
        if (opts.lang) {
          config.report.language = opts.lang as 'en' | 'es';
        }
        const totalSteps = isSingleFile ? 4 : 8;

        // 2. Detect languages & frameworks
        logger.step(1, totalSteps, 'Detectando lenguajes...');
        const detection = await detect(resolvedPath);
        const langSummary = detection.languages
          .slice(0, 3)
          .map(l => `${l.language} (${l.percentage}%)`)
          .join(', ');
        logger.success(`Lenguajes: ${langSummary}`);
        if (detection.frameworks.length > 0) {
          const fwSummary = detection.frameworks.map(f => f.name).join(', ');
          logger.success(`Frameworks: ${fwSummary}`);
        }

        // 3. Detect database
        logger.step(2, totalSteps, 'Detectando base de datos...');
        if (detection.database) {
          logger.success(
            `${detection.database.type} via ${detection.database.detectedFrom}` +
            (detection.database.orm ? ` (ORM: ${detection.database.orm})` : ''),
          );
        } else {
          logger.info('No se detectó base de datos');
        }

        // ── Single file mode: simplified flow ──
        if (isSingleFile) {
          const singleFileObj = collectSingleFile(source.singleFile!);
          if (!singleFileObj) {
            logger.error(`No se pudo leer el archivo: ${source.singleFile}`);
            process.exit(1);
          }

          logger.step(2, totalSteps, 'Analizando código...');
          logger.info(`Archivo: ${singleFileObj.relativePath} (${singleFileObj.language}, ${singleFileObj.size} bytes)`);

          const engine = new AnalysisEngine(config, detection);
          const report = await engine.analyze([singleFileObj]);

          logger.step(3, totalSteps, 'Generando reporte...');
          report.projectPath = resolvedPath;
          const reportPath = await generateReport(report, config.report);
          logger.success(`Reporte: ${reportPath}`);

          // Summary
          console.log('');
          console.log(chalk.bold(`Score: ${report.overallScore}/100`));
          const criticals = report.issues.filter(i => i.severity === 'critical').length;
          const warnings = report.issues.filter(i => i.severity === 'warning').length;
          const infos = report.issues.filter(i => i.severity === 'info').length;
          console.log(
            `${chalk.red(`Critical: ${criticals}`)}  ` +
            `${chalk.yellow(`Warning: ${warnings}`)}  ` +
            `${chalk.blue(`Info: ${infos}`)}`,
          );
          console.log('');

          if (config.report.openInBrowser && !flags.noBrowser && config.report.format === 'html') {
            logger.info('Abriendo reporte en el navegador...');
            await openReport(reportPath);
          }

          if (flags.ci) {
            const threshold = flags.threshold ?? 70;
            if (report.overallScore < threshold) {
              logger.error(`Score ${report.overallScore} below threshold ${threshold}`);
              process.exit(1);
            }
          }
          return;
        }

        // ── Full project mode ──

        // 4. MCP — auto-configure from detected project + config extras
        logger.step(3, totalSteps, 'Configurando MCP servers...');
        let mcpResults: MCPToolResult[] = [];

        // Always auto-resolve from detected languages/DB
        const autoServers = resolveMCPServers(detection);

        // Merge with any custom servers from .cacode.yml (user extras)
        const configServers = config.mcp.servers ?? [];
        const seen = new Set(autoServers.map(s => s.name));
        for (const cs of configServers) {
          if (!seen.has(cs.name)) {
            seen.add(cs.name);
            autoServers.push(cs);
          }
        }

        const allMcpServers = autoServers;

        if (allMcpServers.length > 0) {
          logger.info(`${allMcpServers.length} MCP server(s) para este proyecto: ${allMcpServers.map(s => s.name).join(', ')}`);

          const MCP_TIMEOUT = 60_000;
          const mcpWork = async (): Promise<MCPToolResult[]> => {
            let connectedCount = 0;

            for (const server of allMcpServers) {
              try {
                logger.debug(`Conectando MCP: ${server.name} (${server.command} ${server.args.join(' ')})`);
                await clientManager.connect(server);
                connectedCount++;
                logger.debug(`MCP conectado: ${server.name}`);
              } catch (err) {
                logger.debug(`MCP ${server.name} no disponible: ${(err as Error).message}`);
              }
            }

            if (connectedCount > 0) {
              logger.success(`${connectedCount} MCP server(s) conectados`);

              // Log discovered tools and resources
              for (const conn of clientManager.getConnections()) {
                if (conn.tools.length > 0) {
                  logger.debug(`  ${conn.name} tools: ${conn.tools.map(t => t.name).join(', ')}`);
                }
                if (conn.resources.length > 0) {
                  logger.info(`  ${conn.name}: ${conn.resources.length} recursos (docs/knowledge)`);
                }
              }

              logger.step(4, totalSteps, 'Ejecutando MCP skills...');
              const mcpFiles = await collectFiles(resolvedPath, config.analysis);
              const skillRunner = new MCPSkillRunner(clientManager);
              const results = await skillRunner.runAnalysis(mcpFiles);

              const resourceCount = results.filter(r => r.toolName.startsWith('resource:')).length;
              const toolCount = results.length - resourceCount;
              logger.info(`MCP: ${toolCount} tool results + ${resourceCount} resources obtenidos`);
              return results;
            }

            logger.info('MCP servers no disponibles, continuando sin MCP');
            return [];
          };

          try {
            mcpResults = await Promise.race([
              mcpWork(),
              new Promise<MCPToolResult[]>((_, reject) =>
                setTimeout(() => reject(new Error('MCP timeout (60s)')), MCP_TIMEOUT),
              ),
            ]);
          } catch (err) {
            logger.warn(`MCP: ${(err as Error).message}`);
            logger.info('Continuando análisis sin MCP...');
          }
        } else {
          logger.info('No se encontraron MCP servers para los lenguajes detectados');
        }

        // 5. Fetch skills from skills.sh (best practices for detected frameworks)
        logger.step(5, totalSteps, 'Obteniendo skills de best practices...');
        let skillsContext: SkillContext[] = [];
        try {
          const skillEntries = resolveSkills(detection, config.analysis.categories);
          if (skillEntries.length > 0) {
            logger.info(`${skillEntries.length} skills relevantes: ${skillEntries.map(s => s.name).join(', ')}`);
            const fetched = await fetchSkills(skillEntries);
            skillsContext = fetched.map(s => ({
              name: s.name,
              description: s.description,
              content: s.content,
            }));
            if (skillsContext.length > 0) {
              logger.success(`${skillsContext.length} skills obtenidos de skills.sh`);
            } else {
              logger.info('No se pudieron descargar skills (sin internet o repos no disponibles)');
            }
          } else {
            logger.info('No se encontraron skills para este stack');
          }
        } catch (err) {
          logger.debug(`Skills fetch failed: ${(err as Error).message}`);
        }

        // 6. Collect source files (with framework-aware excludes)
        addFrameworkExcludes(detection, config);
        logger.step(6, totalSteps, 'Analizando código...');
        const files = await collectFiles(resolvedPath, config.analysis);
        logger.info(`${files.length} archivos de código recolectados`);

        // 7. Run LLM + static analysis
        const engine = new AnalysisEngine(config, detection);
        if (mcpResults.length > 0) {
          engine.setMCPResults(mcpResults);
        }
        if (skillsContext.length > 0) {
          engine.setSkillsContext(skillsContext);
        }
        const report = await engine.analyze(files);

        // 7b. Database analysis
        logger.step(7, totalSteps, 'Analizando base de datos...');
        if (config.database.enabled && detection.database) {
          try {
            const dbResult = await engine.analyzeDatabase(resolvedPath, detection.database, files);
            if (dbResult) {
              report.dbAnalysis = dbResult;
              logger.success(
                `${dbResult.schema.tables.length} tablas, ` +
                `${dbResult.schema.relations.length} relaciones, ` +
                `${dbResult.schema.indexes.length} índices`,
              );
            }
          } catch (err) {
            logger.warn(`DB: ${(err as Error).message}`);
          }
        } else {
          logger.info('Análisis de base de datos omitido');
        }

        // 8. Generate report
        logger.step(8, totalSteps, 'Generando reporte...');
        report.projectPath = resolvedPath;
        const reportPath = await generateReport(report, config.report);
        logger.success(`Reporte: ${reportPath}`);

        // Summary
        console.log('');
        console.log(chalk.bold(`Score: ${report.overallScore}/100`));
        const criticals = report.issues.filter(i => i.severity === 'critical').length;
        const warnings = report.issues.filter(i => i.severity === 'warning').length;
        const infos = report.issues.filter(i => i.severity === 'info').length;
        console.log(
          `${chalk.red(`Critical: ${criticals}`)}  ` +
          `${chalk.yellow(`Warning: ${warnings}`)}  ` +
          `${chalk.blue(`Info: ${infos}`)}`,
        );
        console.log('');

        // Open in browser
        if (config.report.openInBrowser && !flags.noBrowser && config.report.format === 'html') {
          logger.info('Abriendo reporte en el navegador...');
          await openReport(reportPath);
        }

        // CI mode exit code
        if (flags.ci) {
          const threshold = flags.threshold ?? 70;
          if (report.overallScore < threshold) {
            logger.error(`Score ${report.overallScore} below threshold ${threshold}`);
            process.exit(1);
          }
        }
      } catch (err) {
        logger.error((err as Error).message);
        if (opts.verbose) console.error(err);
        process.exit(1);
      } finally {
        try { await clientManager.disconnectAll(); } catch { /* ok */ }
        if (source) cleanupSource(source);
      }
    });
}
