import pLimit from 'p-limit';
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
} from '../types/index.js';
import type { CACodeConfig } from '../config/types.js';
import { createProvider } from '../llm/factory.js';
import { chunkFiles } from '../llm/chunker.js';
import { calculateCategoryScore, calculateOverallScore } from './scorer.js';
import { logger } from '../utils/logger.js';

// Import static rules from categories
import { STATIC_RULES as BP_RULES } from './categories/best-practices.js';
import { STATIC_RULES as PERF_RULES } from './categories/performance.js';
import { STATIC_RULES as SEC_RULES } from './categories/security.js';
import { STATIC_RULES as RENDER_RULES } from './categories/rendering.js';
import { STATIC_RULES as ARCH_RULES } from './categories/architecture.js';
import { STATIC_RULES as DB_RULES } from './categories/database.js';

import type { StaticRule } from './categories/best-practices.js';

const CATEGORY_RULES: Record<AnalysisCategory, StaticRule[]> = {
  'best-practices': BP_RULES,
  'performance': PERF_RULES,
  'security': SEC_RULES,
  'rendering': RENDER_RULES,
  'architecture': ARCH_RULES,
  'database': DB_RULES,
};

export class AnalysisEngine {
  private config: CACodeConfig;
  private detection: DetectionResult;
  private mcpResults: MCPToolResult[] = [];
  private startTime: number = 0;

  constructor(config: CACodeConfig, detection: DetectionResult) {
    this.config = config;
    this.detection = detection;
  }

  setMCPResults(results: MCPToolResult[]): void {
    this.mcpResults = results;
  }

  async analyze(files: ProjectFile[]): Promise<AnalysisReport> {
    this.startTime = Date.now();
    // claude-code must run sequentially (one subprocess at a time)
    const concurrency = this.config.llm.provider === 'claude-code' ? 1 : this.config.analysis.concurrency;
    const limit = pLimit(concurrency);

    const categories = this.config.analysis.categories.filter(
      cat => cat !== 'database', // DB analysis is separate
    );

    // Run static analysis first
    const staticIssues = this.runStaticAnalysis(files, categories);
    logger.info(`Static analysis found ${staticIssues.length} issues`);

    // Chunk files for LLM analysis
    // claude-code via CLI needs smaller chunks to avoid timeouts
    const effectiveChunkSize = this.config.llm.provider === 'claude-code'
      ? Math.min(this.config.analysis.chunkSize, 8_000)
      : this.config.analysis.chunkSize;
    const chunks = chunkFiles(files, effectiveChunkSize);
    logger.debug(`Split ${files.length} files into ${chunks.length} chunks (chunkSize: ${effectiveChunkSize})`);

    // Run LLM analysis per category
    const categoryResults: CategoryScore[] = [];

    const provider = createProvider(this.config.llm);

    try {
      const tasks = categories.map(category =>
        limit(async () => {
          logger.debug(`Analyzing category: ${category}`);
          let allIssues: Issue[] = staticIssues.filter(i => i.category === category);
          let totalScore = 100;
          let chunkCount = 0;

          for (const chunk of chunks) {
            try {
              const response = await provider.analyze({
                files: chunk.files,
                category,
                context: {
                  detection: this.detection,
                  mcpResults: this.mcpResults,
                },
              });

              allIssues = [...allIssues, ...response.issues];
              totalScore = Math.min(totalScore, response.score);
              chunkCount++;
            } catch (err) {
              logger.warn(`LLM analysis failed for ${category} chunk ${chunk.index}: ${(err as Error).message}`);
            }
          }

          const avgScore = chunkCount > 0 ? totalScore : 100;
          return calculateCategoryScore(category, allIssues, avgScore);
        }),
      );

      const results = await Promise.all(tasks);
      categoryResults.push(...results);
    } finally {
      await provider.dispose();
    }

    const duration = Date.now() - this.startTime;
    const overallScore = calculateOverallScore(categoryResults);
    const allIssues = categoryResults.flatMap(c => c.issues);

    return {
      projectPath: '',
      timestamp: new Date().toISOString(),
      detection: this.detection,
      overallScore,
      categories: categoryResults,
      issues: allIssues,
      metadata: {
        totalFiles: files.length,
        analyzedFiles: files.length,
        duration,
        provider: this.config.llm.provider,
        model: this.config.llm.model,
      },
    };
  }

  async analyzeDatabase(
    projectPath: string,
    dbDetection: DatabaseDetection,
    files: ProjectFile[],
  ): Promise<DatabaseAnalysisResult | null> {
    // Dynamic import of DB modules to keep them optional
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

    // 1. Try to connect and extract schema
    if (dbDetection.connectionString) {
      const connector = new DatabaseConnector(dbDetection);
      try {
        await connector.connect();
        const extractor = new SchemaExtractor(connector);
        result.schema = await extractor.extract();
        await connector.disconnect();
      } catch (err) {
        logger.warn(`DB connection failed: ${(err as Error).message}`);
        logger.info('Continuing with code-only database analysis');
      }
    }

    // 2. Find queries in code
    const queryFinder = new QueryFinder();
    result.queriesFound = queryFinder.findQueries(files);
    logger.debug(`Found ${result.queriesFound.length} queries in code`);

    // 3. Trace data flows
    const flowTracer = new FlowTracer();
    result.flows = flowTracer.trace(files, result.queriesFound);

    // 4. Run DB-specific static rules
    const staticIssues = this.runStaticAnalysis(files, ['database']);
    result.issues.push(...staticIssues);

    // 5. Run LLM analysis for database category
    const provider = createProvider(this.config.llm);
    try {
      const dbFiles = files.filter(f =>
        f.content.match(/(?:query|prisma|sequelize|typeorm|knex|sql|SELECT|INSERT|UPDATE|DELETE)/i),
      );

      if (dbFiles.length > 0) {
        const chunks = chunkFiles(dbFiles, this.config.analysis.chunkSize);
        for (const chunk of chunks) {
          try {
            const response = await provider.analyze({
              files: chunk.files,
              category: 'database',
              context: {
                detection: this.detection,
                dbSchema: result.schema,
                mcpResults: this.mcpResults,
              },
            });
            result.issues.push(...response.issues);
          } catch (err) {
            logger.warn(`LLM DB analysis failed: ${(err as Error).message}`);
          }
        }
      }
    } finally {
      await provider.dispose();
    }

    return result;
  }

  private runStaticAnalysis(files: ProjectFile[], categories: AnalysisCategory[]): Issue[] {
    const issues: Issue[] = [];
    let issueId = 0;

    for (const category of categories) {
      const rules = CATEGORY_RULES[category] ?? [];

      for (const file of files) {
        for (const rule of rules) {
          if (!rule.languages.includes(file.language)) continue;

          const lines = file.content.split('\n');
          for (let i = 0; i < lines.length; i++) {
            const line = lines[i]!;
            if (rule.pattern.test(line)) {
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
