import type { AnalysisCategory, LLMProviderName, MCPServerConfig } from '../types/index.js';

export interface CACodeConfig {
  llm: LLMConfig;
  analysis: AnalysisConfig;
  database: DatabaseConfig;
  mcp: MCPConfig;
  report: ReportConfig;
}

export interface LLMConfig {
  provider: LLMProviderName;
  model: string;
  apiKey?: string;
  baseUrl?: string;
  maxTokens: number;
  temperature: number;
}

export interface AnalysisConfig {
  categories: AnalysisCategory[];
  exclude: string[];
  include: string[];
  concurrency: number;
  maxFileSize: number;
  chunkSize: number;
}

export interface DatabaseConfig {
  enabled: boolean;
  type?: string;
  connectionString?: string;
  readOnly: boolean;
  connectionTimeout: number;
}

export interface MCPConfig {
  autoDiscover: boolean;
  servers: MCPServerConfig[];
  installTimeout: number;
  connectionTimeout: number;
}

export interface ReportConfig {
  outputDir: string;
  openInBrowser: boolean;
  format: 'html' | 'json';
  includeSourceCode: boolean;
  language?: 'en' | 'es';
}
