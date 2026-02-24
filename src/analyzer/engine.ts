import type {
  ProjectFile,
  Issue,
  AnalysisCategory,
  AnalysisReport,
  CategoryScore,
  DetectionResult,
  DatabaseDetection,
  DatabaseAnalysisResult,
  MCPToolResult,
  AnalysisResponse,
  SkillContext,
} from '../types/index.js';
import type { CACodeConfig, LLMConfig } from '../config/types.js';
import { createProvider } from '../llm/factory.js';
// Prompt builders are used internally by LLM providers
import { chunkFiles } from '../llm/chunker.js';
import { calculateCategoryScore, calculateOverallScore } from './scorer.js';
import { RateLimitError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { getTranslations, getRuleTranslation } from '../i18n/index.js';
import type { SupportedLanguage } from '../i18n/index.js';

import { STATIC_RULES as BP_RULES } from './categories/best-practices.js';
import { STATIC_RULES as PERF_RULES } from './categories/performance.js';
import { STATIC_RULES as SEC_RULES } from './categories/security.js';
import { STATIC_RULES as RENDER_RULES } from './categories/rendering.js';
import { STATIC_RULES as ARCH_RULES } from './categories/architecture.js';
import { STATIC_RULES as DB_RULES } from './categories/database.js';
import { runStructuralAnalysis } from './structural.js';

import type { StaticRule } from './categories/best-practices.js';

const CATEGORY_RULES: Record<AnalysisCategory, StaticRule[]> = {
  'best-practices': BP_RULES,
  'performance': PERF_RULES,
  'security': SEC_RULES,
  'rendering': RENDER_RULES,
  'architecture': ARCH_RULES,
  'database': DB_RULES,
};

// Max number of LLM calls to make (to avoid burning tokens)
const MAX_LLM_CALLS = 3;

export class AnalysisEngine {
  private config: CACodeConfig;
  private detection: DetectionResult;
  private mcpResults: MCPToolResult[] = [];
  private skillsContext: SkillContext[] = [];
  private startTime: number = 0;

  constructor(config: CACodeConfig, detection: DetectionResult) {
    this.config = config;
    this.detection = detection;
  }

  setMCPResults(results: MCPToolResult[]): void {
    this.mcpResults = results;
  }

  setSkillsContext(skills: SkillContext[]): void {
    this.skillsContext = skills;
  }

  async analyze(files: ProjectFile[]): Promise<AnalysisReport> {
    this.startTime = Date.now();

    const categories = this.config.analysis.categories.filter(
      cat => cat !== 'database',
    );

    // ── 1. Static analysis (free, instant, no limits) ──
    const staticIssues = this.runStaticAnalysis(files, categories);

    // ── 1b. Structural analysis (function length, complexity, duplicates, etc.) ──
    const structuralIssues = runStructuralAnalysis(files);
    logger.info(`Análisis estático: ${staticIssues.length} reglas + ${structuralIssues.length} estructurales`);

    // ── 2. LLM analysis: max MAX_LLM_CALLS calls, ALL categories per call ──
    //   Before: 5 categories × N chunks = 5N calls
    //   Now:    min(N, MAX_LLM_CALLS) calls = max 3 calls
    let llmIssues: Issue[] = [];
    const llmScores: Record<string, number[]> = {};
    let llmUsed = false;
    let llmStopped = false; // rate limit OR timeout → stop immediately

    const chunkSize = this.config.llm.provider === 'claude-code'
      ? Math.min(this.config.analysis.chunkSize, 8_000)
      : this.config.analysis.chunkSize;

    // Sort files by importance before chunking
    const sortedFiles = this.sortByImportance(files);
    const chunks = chunkFiles(sortedFiles, chunkSize);

    // Limit chunks to MAX_LLM_CALLS
    const chunksToAnalyze = chunks.slice(0, MAX_LLM_CALLS);
    const skippedChunks = chunks.length - chunksToAnalyze.length;

    if (skippedChunks > 0) {
      logger.debug(`LLM: analizando ${chunksToAnalyze.length} lotes (${skippedChunks} omitidos para ahorrar tokens)`);
    }

    let provider = createProvider(this.config.llm);

    try {
      for (const chunk of chunksToAnalyze) {
        if (llmStopped) break;

        try {
          logger.debug(`LLM lote ${chunk.index + 1}/${chunksToAnalyze.length}: ${chunk.files.length} archivos`);

          const response = await provider.analyze({
            files: chunk.files,
            category: 'best-practices',
            allCategories: categories, // Analyze ALL categories in one call
            context: {
              detection: this.detection,
              mcpResults: this.mcpResults,
              skills: this.skillsContext,
              language: this.config.report.language,
            },
          });

          // Parse multi-category results
          const parsed = this.parseLLMResponse(response, categories);

          // If provider returned 0 issues, it likely failed to parse — try fallback
          if (parsed.issues.length === 0 && !llmUsed) {
            const fallbackProvider = this.tryCreateFallbackProvider();
            if (fallbackProvider) {
              logger.info('LLM devolvió 0 issues (posible error de parseo). Intentando Anthropic API...');
              await provider.dispose();
              provider = fallbackProvider;
              const fbResponse = await provider.analyze({
                files: chunk.files,
                category: 'best-practices',
                allCategories: categories,
                context: { detection: this.detection, mcpResults: this.mcpResults, language: this.config.report.language },
              });
              const fbParsed = this.parseLLMResponse(fbResponse, categories);
              llmIssues.push(...fbParsed.issues);
              for (const [cat, score] of Object.entries(fbParsed.scores)) {
                if (!llmScores[cat]) llmScores[cat] = [];
                llmScores[cat].push(score);
              }
              if (fbParsed.issues.length > 0) {
                llmUsed = true;
                logger.info(`Fallback exitoso: ${fbParsed.issues.length} issues del LLM.`);
              }
              continue;
            }
          }

          llmIssues.push(...parsed.issues);
          for (const [cat, score] of Object.entries(parsed.scores)) {
            if (!llmScores[cat]) llmScores[cat] = [];
            llmScores[cat].push(score);
          }
          llmUsed = true;

        } catch (err) {
          if (err instanceof RateLimitError) {
            llmStopped = true;
            logger.warn('Rate limit alcanzado. Usando resultados obtenidos hasta ahora.');
          } else {
            logger.warn(`LLM falló: ${(err as Error).message}`);

            // ── Auto-fallback: claude-code → anthropic API ──
            const fallbackProvider = this.tryCreateFallbackProvider();
            if (fallbackProvider) {
              logger.info('Intentando con Anthropic API como fallback...');
              await provider.dispose();
              provider = fallbackProvider;
              // Retry this chunk with the fallback provider
              try {
                const response = await provider.analyze({
                  files: chunk.files,
                  category: 'best-practices',
                  allCategories: categories,
                  context: {
                    detection: this.detection,
                    mcpResults: this.mcpResults,
                    language: this.config.report.language,
                  },
                });
                const parsed = this.parseLLMResponse(response, categories);
                llmIssues.push(...parsed.issues);
                for (const [cat, score] of Object.entries(parsed.scores)) {
                  if (!llmScores[cat]) llmScores[cat] = [];
                  llmScores[cat].push(score);
                }
                llmUsed = true;
                logger.info('Fallback a Anthropic API exitoso.');
                continue; // Continue with remaining chunks using fallback
              } catch (fallbackErr) {
                llmStopped = true;
                logger.warn(`Fallback también falló: ${(fallbackErr as Error).message}. Continuando con análisis estático.`);
              }
            } else {
              llmStopped = true;
              logger.warn('Continuando con análisis estático.');
            }
          }
        }
      }
    } finally {
      await provider.dispose();
    }

    if (llmUsed) {
      logger.info(`Análisis LLM: ${llmIssues.length} issues adicionales`);
    } else {
      const totalRules = Object.values(CATEGORY_RULES).reduce((sum, rules) => sum + rules.length, 0);
      logger.warn(`LLM no disponible. Reporte basado en análisis estático + estructural (${totalRules} reglas).`);
      logger.info('Para análisis de lógica, patrones y código profundo: configura una API key (ANTHROPIC_API_KEY, OPENAI_API_KEY, OPENROUTER_API_KEY, etc.)');

      // Add an info issue so the report itself communicates the limitation
      const t = getTranslations((this.config.report.language ?? 'en') as SupportedLanguage);
      llmIssues.push({
        id: 'static-only-notice',
        category: 'best-practices',
        severity: 'info',
        title: t.staticOnlyTitle,
        description: t.staticOnlySummary,
        suggestion: t.staticOnlySuggestion,
        filePath: 'project',
        source: 'rule',
      });
    }

    // ── 3. Merge: static + structural + LLM ──
    const allIssues = [...staticIssues, ...structuralIssues, ...llmIssues];

    // ── 3b. Translate static/structural issues if language != en ──
    const reportLang = this.config.report.language ?? 'en';
    if (reportLang !== 'en') {
      for (const issue of allIssues) {
        if (issue.source !== 'rule') continue;
        // Extract rule ID from static issue IDs like "static-bp-console-log-3"
        const ruleIdMatch = issue.id.match(/^static-(.+)-\d+$/);
        const ruleId = ruleIdMatch ? ruleIdMatch[1] : null;
        if (ruleId) {
          const tr = getRuleTranslation(reportLang, ruleId);
          if (tr) {
            issue.title = tr.title;
            issue.description = tr.description;
            issue.suggestion = tr.suggestion;
          }
        }
        // Structural issues: match by struct- prefix and title pattern
        if (issue.id.startsWith('struct-')) {
          this.translateStructuralIssue(issue, reportLang);
        }
      }
    }

    const categoryResults: CategoryScore[] = categories.map(category => {
      const catIssues = allIssues.filter(i => i.category === category);
      const scores = llmScores[category];
      const avgScore = scores && scores.length > 0
        ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
        : undefined;
      return calculateCategoryScore(category, catIssues, avgScore);
    });

    const duration = Date.now() - this.startTime;

    return {
      projectPath: '',
      timestamp: new Date().toISOString(),
      detection: this.detection,
      overallScore: calculateOverallScore(categoryResults),
      categories: categoryResults,
      issues: allIssues,
      metadata: {
        totalFiles: files.length,
        analyzedFiles: files.length,
        duration,
        provider: llmUsed ? this.config.llm.provider : 'static-only',
        model: llmUsed ? this.config.llm.model : 'rules',
      },
    };
  }

  /**
   * When claude-code times out, try to create an Anthropic API provider as fallback.
   * Only works if ANTHROPIC_API_KEY is available in environment.
   */
  private tryCreateFallbackProvider(): import('../types/index.js').LLMProvider | null {
    // Only fallback from claude-code
    if (this.config.llm.provider !== 'claude-code') return null;

    const apiKey = process.env['ANTHROPIC_API_KEY'];
    if (!apiKey) {
      logger.debug('No ANTHROPIC_API_KEY found, cannot fallback to Anthropic API.');
      return null;
    }

    const fallbackConfig: LLMConfig = {
      provider: 'anthropic',
      model: 'claude-sonnet-4-20250514',
      apiKey,
      maxTokens: this.config.llm.maxTokens,
      temperature: this.config.llm.temperature,
    };

    return createProvider(fallbackConfig);
  }

  /**
   * Parse a multi-category LLM response.
   * The LLM might return { results: [...] } (multi-cat) or { issues: [...] } (single).
   */
  private parseLLMResponse(
    response: AnalysisResponse,
    categories: AnalysisCategory[],
  ): { issues: Issue[]; scores: Record<string, number> } {
    // The provider already parsed the response — just return what we got
    // Issues may have their own category set by the LLM
    const issues = response.issues.map(issue => ({
      ...issue,
      category: (categories.includes(issue.category as AnalysisCategory)
        ? issue.category
        : 'best-practices') as AnalysisCategory,
    }));

    return {
      issues,
      scores: { [response.issues[0]?.category ?? 'best-practices']: response.score },
    };
  }

  /**
   * Sort files by importance for LLM analysis.
   * Critical files (routes, auth, models) go first.
   */
  private sortByImportance(files: ProjectFile[]): ProjectFile[] {
    return [...files].sort((a, b) => {
      return this.fileImportance(b) - this.fileImportance(a);
    });
  }

  private fileImportance(file: ProjectFile): number {
    const p = file.relativePath.toLowerCase();
    if (p.includes('route') || p.includes('controller') || p.includes('handler')) return 10;
    if (p.includes('auth') || p.includes('login') || p.includes('security')) return 10;
    if (p.includes('model') || p.includes('schema') || p.includes('entity')) return 9;
    if (p.includes('service') || p.includes('middleware')) return 8;
    if (p.includes('app.') || p.includes('main.') || p.includes('index.')) return 8;
    if (p.includes('api') || p.includes('endpoint')) return 8;
    if (p.includes('component') || p.includes('view') || p.includes('page')) return 6;
    if (p.includes('util') || p.includes('helper') || p.includes('lib')) return 5;
    if (p.includes('config') || p.includes('setting')) return 4;
    if (p.includes('test') || p.includes('spec') || p.includes('mock')) return 1;
    if (p.includes('migration') || p.includes('seed')) return 2;
    return 3;
  }

  /**
   * Translate structural analysis issues using template-based translations.
   */
  private translateStructuralIssue(issue: Issue, lang: string): void {
    const templates: Record<string, { match: RegExp; key: string }> = {
      'large-file': { match: /^Large file \((\d+) lines\)$/, key: 'struct-large-file' },
      'long-function': { match: /^Long function: (.+) \((\d+) lines\)$/, key: 'struct-long-function' },
      'high-complexity': { match: /^High complexity: (.+) \(complexity: (\d+)\)$/, key: 'struct-high-complexity' },
      'deep-nesting': { match: /^Deep nesting in (.+) \((\d+) levels\)$/, key: 'struct-deep-nesting' },
      'too-many-params': { match: /^Too many parameters: (.+) \((\d+) params\)$/, key: 'struct-too-many-params' },
      'async-no-error': { match: /^Async without error handling: (.+)$/, key: 'struct-async-no-error' },
      'god-class': { match: /^God class: (.+) \((\d+) methods\)$/, key: 'struct-god-class' },
    };

    for (const tmpl of Object.values(templates)) {
      const m = issue.title.match(tmpl.match);
      if (m) {
        const tr = getRuleTranslation(lang, tmpl.key);
        if (tr) {
          issue.title = tr.title.replace('{0}', m[1] ?? '').replace('{1}', m[2] ?? '');
          issue.description = tr.description.replace('{0}', m[1] ?? '').replace('{1}', m[2] ?? issue.filePath);
          issue.suggestion = tr.suggestion;
        }
        return;
      }
    }
  }

  async analyzeDatabase(
    projectPath: string,
    dbDetection: DatabaseDetection,
    files: ProjectFile[],
  ): Promise<DatabaseAnalysisResult | null> {
    const { DatabaseConnector } = await import('./db/connector.js');
    const { SchemaExtractor } = await import('./db/schema-extractor.js');
    const { QueryFinder } = await import('./db/query-finder.js');
    const { FlowTracer } = await import('./db/flow-tracer.js');

    const result: DatabaseAnalysisResult = {
      schema: { type: dbDetection.type, tables: [], relations: [], indexes: [] },
      queriesFound: [],
      flows: [],
      issues: [],
    };

    if (dbDetection.connectionString) {
      const connector = new DatabaseConnector(dbDetection);
      try {
        await connector.connect();
        const extractor = new SchemaExtractor(connector);
        result.schema = await extractor.extract();
        await connector.disconnect();
      } catch (err) {
        logger.warn(`DB connection failed: ${(err as Error).message}`);
      }
    }

    const queryFinder = new QueryFinder();
    result.queriesFound = queryFinder.findQueries(files);

    const flowTracer = new FlowTracer();
    result.flows = flowTracer.trace(files, result.queriesFound);

    // Static DB rules
    result.issues.push(...this.runStaticAnalysis(files, ['database']));

    // ONE optional LLM call for DB
    try {
      const dbFiles = files.filter(f =>
        f.content.match(/(?:query|prisma|sequelize|typeorm|knex|sql|SELECT|INSERT|UPDATE|DELETE)/i),
      );
      if (dbFiles.length > 0) {
        const provider = createProvider(this.config.llm);
        try {
          const response = await provider.analyze({
            files: dbFiles.slice(0, 10), // Max 10 DB-related files
            category: 'database',
            context: {
              detection: this.detection,
              dbSchema: result.schema,
              mcpResults: this.mcpResults,
              skills: this.skillsContext,
              language: this.config.report.language,
            },
          });
          result.issues.push(...response.issues);
        } finally {
          await provider.dispose();
        }
      }
    } catch (err) {
      if (err instanceof RateLimitError) {
        logger.warn('Rate limit en análisis DB. Usando reglas estáticas.');
      } else {
        logger.debug(`LLM DB skipped: ${(err as Error).message}`);
      }
    }

    return result;
  }

  private runStaticAnalysis(files: ProjectFile[], categories: AnalysisCategory[]): Issue[] {
    const issues: Issue[] = [];
    let issueId = 0;
    // Cap per rule: avoid 100x "deeply nested code" drowning real issues
    const MAX_PER_RULE = 5;

    for (const category of categories) {
      const rules = CATEGORY_RULES[category] ?? [];
      for (const file of files) {
        for (const rule of rules) {
          if (!rule.languages.includes(file.language)) continue;
          // Count how many times THIS rule has already fired (across all files)
          const ruleCount = issues.filter(i => i.title === rule.title).length;
          if (ruleCount >= MAX_PER_RULE) continue;

          const lines = file.content.split('\n');
          let fileRuleHits = 0;
          for (let i = 0; i < lines.length; i++) {
            const line = lines[i]!;
            if (rule.pattern.test(line)) {
              if (ruleCount + fileRuleHits >= MAX_PER_RULE) break;
              fileRuleHits++;
              issues.push({
                id: `static-${rule.id}-${issueId++}`,
                category,
                severity: rule.severity,
                title: rule.title,
                description: rule.description,
                suggestion: rule.suggestion ?? '',
                filePath: file.relativePath,
                startLine: i + 1,
                endLine: i + 1,
                codeSnippet: line.trim(),
                source: 'rule',
              });
            }
          }
        }
      }
    }

    return issues;
  }
}
