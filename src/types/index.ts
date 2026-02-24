// ─── Analysis Categories ───
export type AnalysisCategory =
  | 'best-practices'
  | 'performance'
  | 'security'
  | 'rendering'
  | 'architecture'
  | 'database';

export type IssueSeverity = 'critical' | 'warning' | 'info';

export interface Issue {
  id: string;
  category: AnalysisCategory;
  severity: IssueSeverity;
  title: string;
  description: string;
  suggestion: string;
  filePath: string;
  startLine?: number;
  endLine?: number;
  codeSnippet?: string;
  source: 'llm' | 'mcp' | 'rule' | 'db-analysis';
  tableName?: string;
  queryText?: string;
}

// ─── Project File ───
export interface ProjectFile {
  path: string;
  relativePath: string;
  content: string;
  language: string;
  size: number;
}

// ─── Language Detection ───
export interface LanguageResult {
  language: string;
  percentage: number;
  files: number;
}

export interface FrameworkResult {
  name: string;
  confidence: number;
  language: string;
}

export interface DatabaseDetection {
  type: DatabaseType;
  connectionString?: string;
  orm?: string;
  detectedFrom: string;
}

export type DatabaseType = 'postgresql' | 'mysql' | 'mongodb' | 'sqlite' | 'mssql';

export interface DetectionResult {
  languages: LanguageResult[];
  frameworks: FrameworkResult[];
  database?: DatabaseDetection;
  primaryLanguage: string;
}

// ─── Database Schema ───
export interface TableInfo {
  name: string;
  schema?: string;
  columns: ColumnInfo[];
  primaryKey?: string[];
  rowCountEstimate?: number;
}

export interface ColumnInfo {
  name: string;
  type: string;
  nullable: boolean;
  defaultValue?: string;
  isPrimaryKey: boolean;
  isForeignKey: boolean;
  references?: {
    table: string;
    column: string;
  };
}

export interface RelationInfo {
  fromTable: string;
  fromColumn: string;
  toTable: string;
  toColumn: string;
  type: 'one-to-one' | 'one-to-many' | 'many-to-many';
}

export interface IndexInfo {
  name: string;
  table: string;
  columns: string[];
  unique: boolean;
  type: string;
}

export interface DatabaseSchema {
  type: DatabaseType;
  tables: TableInfo[];
  relations: RelationInfo[];
  indexes: IndexInfo[];
}

// ─── Query Analysis ───
export interface QueryInstance {
  query: string;
  filePath: string;
  line: number;
  type: 'raw' | 'orm';
  ormMethod?: string;
  estimatedTables?: string[];
}

export interface DataFlowTrace {
  endpoint: string;
  httpMethod?: string;
  filePath: string;
  line: number;
  services: string[];
  queries: QueryInstance[];
  tables: string[];
}

export interface DatabaseAnalysisResult {
  schema: DatabaseSchema;
  queriesFound: QueryInstance[];
  flows: DataFlowTrace[];
  issues: Issue[];
}

// ─── Analysis ───
export interface AnalysisRequest {
  files: ProjectFile[];
  category: AnalysisCategory;
  /** When set, analyze ALL these categories in a single call (saves tokens). */
  allCategories?: AnalysisCategory[];
  context: {
    detection: DetectionResult;
    dbSchema?: DatabaseSchema;
    mcpResults?: MCPToolResult[];
    skills?: SkillContext[];
    /** Report language — LLM will write issues in this language */
    language?: string;
  };
}

export interface AnalysisResponse {
  issues: Issue[];
  summary: string;
  score: number;
}

export interface CategoryScore {
  category: AnalysisCategory;
  score: number;
  weight: number;
  issues: Issue[];
  summary: string;
}

export interface AnalysisReport {
  projectPath: string;
  timestamp: string;
  detection: DetectionResult;
  overallScore: number;
  categories: CategoryScore[];
  issues: Issue[];
  dbAnalysis?: DatabaseAnalysisResult;
  metadata: {
    totalFiles: number;
    analyzedFiles: number;
    duration: number;
    provider: string;
    model: string;
  };
}

// ─── MCP ───
export interface MCPServerConfig {
  name: string;
  command: string;
  args: string[];
  env?: Record<string, string>;
}

export interface MCPToolResult {
  serverName: string;
  toolName: string;
  result: unknown;
  filePath?: string;
}

// ─── Skills ───
export interface SkillContext {
  name: string;
  description: string;
  content: string;
}

// ─── LLM ───
export type LLMProviderName = 'anthropic' | 'openai' | 'ollama' | 'gemini' | 'claude-code' | 'openrouter' | 'openai-compatible';

export interface LLMProvider {
  name: string;
  analyze(request: AnalysisRequest): Promise<AnalysisResponse>;
  dispose(): Promise<void>;
}

// ─── Chunk ───
export interface FileChunk {
  files: ProjectFile[];
  totalTokensEstimate: number;
  index: number;
}
