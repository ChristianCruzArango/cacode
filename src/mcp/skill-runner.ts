import type { ProjectFile, MCPToolResult } from '../types/index.js';
import { MCPClientManager } from './client-manager.js';
import type { MCPConnection } from './types.js';
import { logger } from '../utils/logger.js';

export class MCPSkillRunner {
  private clientManager: MCPClientManager;

  constructor(clientManager: MCPClientManager) {
    this.clientManager = clientManager;
  }

  async runAnalysis(files: ProjectFile[]): Promise<MCPToolResult[]> {
    const results: MCPToolResult[] = [];
    const connections = this.clientManager.getConnections();

    for (const connection of connections) {
      const connResults = await this.runConnectionTools(connection, files);
      results.push(...connResults);
    }

    return results;
  }

  private async runConnectionTools(
    connection: MCPConnection,
    files: ProjectFile[],
  ): Promise<MCPToolResult[]> {
    const results: MCPToolResult[] = [];

    // Find analysis-related tools
    const analysisTools = connection.tools.filter(tool =>
      tool.name.includes('analyze') ||
      tool.name.includes('lint') ||
      tool.name.includes('check') ||
      tool.name.includes('scan') ||
      tool.name.includes('review'),
    );

    for (const tool of analysisTools) {
      for (const file of files) {
        try {
          const args = this.buildToolArgs(tool, file);
          const result = await this.clientManager.callTool(
            connection.name,
            tool.name,
            args,
          );

          results.push({
            serverName: connection.name,
            toolName: tool.name,
            result,
            filePath: file.relativePath,
          });
        } catch (err) {
          logger.debug(
            `MCP tool ${connection.name}/${tool.name} failed for ${file.relativePath}: ${(err as Error).message}`,
          );
        }
      }
    }

    return results;
  }

  private buildToolArgs(
    tool: { inputSchema: Record<string, unknown> },
    file: ProjectFile,
  ): Record<string, unknown> {
    const schema = tool.inputSchema;
    const properties = (schema.properties ?? {}) as Record<string, { type?: string }>;
    const args: Record<string, unknown> = {};

    // Auto-fill common parameter patterns
    for (const [key, prop] of Object.entries(properties)) {
      if (key === 'filePath' || key === 'file' || key === 'path') {
        args[key] = file.path;
      } else if (key === 'content' || key === 'source' || key === 'code') {
        args[key] = file.content;
      } else if (key === 'language' || key === 'lang') {
        args[key] = file.language;
      } else if (key === 'fileName' || key === 'filename') {
        args[key] = file.relativePath;
      }
    }

    return args;
  }
}
