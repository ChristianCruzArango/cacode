import path from 'node:path';
import fs from 'node:fs';
import type { Command } from 'commander';
import chalk from 'chalk';
import { loadConfig } from '../../config/loader.js';
import type { CLIFlags } from '../../config/loader.js';
import { detect } from '../../detector/index.js';
import { collectFiles } from '../../analyzer/file-collector.js';
import { AnalysisEngine } from '../../analyzer/engine.js';
import { generateReport } from '../../report/generator.js';
import { openReport } from '../../report/browser.js';
import { resolveSource, cleanupSource, isGitUrl } from '../../analyzer/git-source.js';
import { isClaudeCodeAvailable } from '../../llm/factory.js';
import { askYesNo } from '../../utils/prompt.js';
import { logger, setLogLevel } from '../../utils/logger.js';
import { MCPResolver } from '../../mcp/resolver.js';
import { MCPInstaller } from '../../mcp/installer.js';
import { MCPClientManager } from '../../mcp/client-manager.js';
import { MCPSkillRunner } from '../../mcp/skill-runner.js';
import type { MCPToolResult } from '../../types/index.js';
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
} from '../options.js';

/**
 * Determines if the user has any API key configured for LLM providers.
 */
function hasApiKeyConfigured(): boolean {
  return !!(
    process.env['ANTHROPIC_API_KEY'] ||
    process.env['OPENAI_API_KEY'] ||
    process.env['GEMINI_API_KEY']
  );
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

      // ─────────────────────────────────────────────
      // Claude Code auto-detection
      // Only triggers when:
      //   1. User did NOT explicitly set --provider
      //   2. No API key is configured
      //   3. Claude Code CLI is installed
      //   4. Not in CI mode (can't ask questions in CI)
      // ─────────────────────────────────────────────
      if (!flags.provider && !hasApiKeyConfigured() && !flags.ci) {
        const claudeAvailable = await isClaudeCodeAvailable();
        if (claudeAvailable) {
          console.log('');
          logger.info(chalk.cyan('Claude Code detectado en tu sistema.'));
          console.log(chalk.dim('  Puedes usarlo para el analisis sin necesidad de configurar API keys.'));
          console.log(chalk.dim('  (Si prefieres otro proveedor, usa --provider o configura una API key en ~/.cacode/.env)'));
          console.log('');

          const useIt = await askYesNo(chalk.bold('¿Deseas usar Claude Code para el analisis?'));

          if (useIt) {
            flags.provider = 'claude-code';
            if (!flags.model) {
              flags.model = 'sonnet';
            }
            logger.success('Usando Claude Code como proveedor LLM');
          } else {
            logger.info('Claude Code omitido. Usando proveedor por defecto.');
            logger.info('Configura una API key en ~/.cacode/.env si no lo has hecho.');
          }
          console.log('');
        }
      }

      // In CI mode with Claude Code: auto-use if no other provider
      if (flags.ci && !flags.provider && !hasApiKeyConfigured()) {
        const claudeAvailable = await isClaudeCodeAvailable();
        if (claudeAvailable) {
          flags.provider = 'claude-code';
          if (!flags.model) {
            flags.model = 'sonnet';
          }
          logger.info('CI mode: Claude Code detectado, usando automaticamente.');
        }
      }

      // Resolve source: local path or Git URL
      let source;
      try {
        source = await resolveSource(projectPath);
      } catch (err) {
        logger.error((err as Error).message);
        process.exit(1);
      }

      const resolvedPath = source.localPath;

      try {
        if (source.repoUrl) {
          logger.success(`Repositorio clonado: ${source.repoUrl}`);
        }

        // 1. Load config
        const config = loadConfig(resolvedPath, flags);
        const totalSteps = 7;

        // 2. Detect languages
        logger.step(1, totalSteps, 'Detectando lenguajes...');
        const detection = await detect(resolvedPath);
        const langSummary = detection.languages
          .slice(0, 3)
          .map(l => `${l.language} (${l.percentage}%)`)
          .join(', ');
        logger.success(`Lenguajes: ${langSummary}`);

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

        // 4. MCP Discovery & Installation
        logger.step(3, totalSteps, 'Buscando MCP servers...');
        let mcpResults: MCPToolResult[] = [];
        const clientManager = new MCPClientManager();

        if (config.mcp.autoDiscover) {
          try {
            const resolver = new MCPResolver();
            const mcpServers = await resolver.resolve(detection);

            if (mcpServers.length > 0) {
              logger.success(`${mcpServers.length} MCP server(s) encontrados`);

              // 5. Install & Connect MCPs
              logger.step(4, totalSteps, 'Instalando MCP servers...');
              const installer = new MCPInstaller();
              let connectedCount = 0;

              for (const server of mcpServers) {
                try {
                  const installed = await installer.install(server);
                  await clientManager.connect({
                    name: server.name,
                    command: installed.command,
                    args: installed.args,
                  });
                  connectedCount++;
                  logger.debug(`MCP server conectado: ${server.name}`);
                } catch (err) {
                  logger.debug(`MCP server ${server.name} no disponible: ${(err as Error).message}`);
                }
              }

              if (connectedCount > 0) {
                logger.success(`${connectedCount} MCP server(s) conectados`);

                // Run MCP skills against project files
                const tempFiles = await collectFiles(resolvedPath, config.analysis);
                const skillRunner = new MCPSkillRunner(clientManager);
                mcpResults = await skillRunner.runAnalysis(tempFiles);
                logger.info(`MCP skills ejecutados: ${mcpResults.length} resultados`);
              } else {
                logger.info('No se pudieron conectar MCP servers (continuando sin MCP)');
              }
            } else {
              logger.info('No se encontraron MCP servers para este proyecto');
            }
          } catch (err) {
            logger.warn(`MCP discovery falló: ${(err as Error).message}`);
            logger.info('Continuando análisis sin MCP...');
          }
        } else {
          logger.info('MCP discovery deshabilitado');
        }

        // Also connect any custom MCP servers from config
        if (config.mcp.servers && config.mcp.servers.length > 0) {
          logger.info(`Conectando ${config.mcp.servers.length} MCP server(s) custom...`);
          for (const serverConfig of config.mcp.servers) {
            try {
              await clientManager.connect(serverConfig);
              logger.debug(`MCP custom server conectado: ${serverConfig.name}`);
            } catch (err) {
              logger.warn(`MCP custom server ${serverConfig.name} falló: ${(err as Error).message}`);
            }
          }
        }

        // 6. Collect files
        logger.step(5, totalSteps, 'Analizando código...');
        const files = await collectFiles(resolvedPath, config.analysis);
        logger.info(`${files.length} archivos recolectados`);

        // 7. Run analysis
        const engine = new AnalysisEngine(config, detection);
        if (mcpResults.length > 0) {
          engine.setMCPResults(mcpResults);
        }
        const report = await engine.analyze(files);

        // 8. Analyze database
        logger.step(6, totalSteps, 'Analizando base de datos...');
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
            logger.warn(`No se pudo analizar la base de datos: ${(err as Error).message}`);
          }
        } else {
          logger.info('Análisis de base de datos omitido');
        }

        // 9. Generate report
        logger.step(7, totalSteps, 'Generando reporte...');
        report.projectPath = resolvedPath;
        const reportPath = await generateReport(report, config.report);
        logger.success(`Reporte generado: ${reportPath}`);

        // Print summary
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

        // CI mode
        if (flags.ci) {
          const threshold = flags.threshold ?? 70;
          if (report.overallScore < threshold) {
            logger.error(`Score ${report.overallScore} is below threshold ${threshold}`);
            process.exit(1);
          }
        }
      } catch (err) {
        logger.error((err as Error).message);
        if (opts.verbose) {
          console.error(err);
        }
        process.exit(1);
      } finally {
        // Disconnect MCP servers
        try {
          await clientManager.disconnectAll();
        } catch { /* non-critical */ }

        // Cleanup temporary Git clone if needed
        if (source) {
          cleanupSource(source);
        }
      }
    });
}
