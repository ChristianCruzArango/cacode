import type { ProjectFile, MCPToolResult } from '../types/index.js';
import { MCPClientManager } from './client-manager.js';
import type { MCPConnection } from './types.js';
import { logger } from '../utils/logger.js';

/**
 * Tool names that are clearly NOT analysis-related.
 * We use a blocklist instead of allowlist so we pick up unknown analysis tools.
 */
const TOOL_BLOCKLIST = [
  'generate', 'create', 'new', 'init', 'serve', 'build', 'deploy',
  'install', 'uninstall', 'add', 'remove', 'delete', 'update', 'upgrade',
  'publish', 'login', 'logout', 'configure', 'set', 'get_config',
];

export class MCPSkillRunner {
  private clientManager: MCPClientManager;

  constructor(clientManager: MCPClientManager) {
    this.clientManager = clientManager;
  }

  async runAnalysis(files: ProjectFile[]): Promise<MCPToolResult[]> {
    const results: MCPToolResult[] = [];
    const connections = this.clientManager.getConnections();

    for (const connection of connections) {
      // 1. Read resources (documentation, best practices, knowledge)
      const resourceResults = await this.readResources(connection);
      results.push(...resourceResults);

      // 2. Run analysis tools
      const toolResults = await this.runConnectionTools(connection, files);
      results.push(...toolResults);
    }

    return results;
  }

  /**
   * Read all resources from an MCP server.
   * Resources typically contain documentation, best practices, guidelines
   * that should be included in the LLM prompt context.
   */
  private async readResources(connection: MCPConnection): Promise<MCPToolResult[]> {
    const results: MCPToolResult[] = [];

    if (!connection.resources || connection.resources.length === 0) {
      return results;
    }

    // Read up to 10 resources (avoid overwhelming the context)
    const resourcesToRead = connection.resources.slice(0, 10);
    logger.debug(`${connection.name}: reading ${resourcesToRead.length} resources`);

    for (const resource of resourcesToRead) {
      try {
        const content = await this.clientManager.readResource(
          connection.name,
          resource.uri,
        );

        if (content && content.trim().length > 0) {
          results.push({
            serverName: connection.name,
            toolName: `resource:${resource.name}`,
            result: content.slice(0, 5000), // Cap resource size
          });
          logger.debug(`${connection.name}: resource "${resource.name}" → ${content.length} chars`);
        }
      } catch (err) {
        logger.debug(
          `MCP resource ${connection.name}/${resource.name} failed: ${(err as Error).message}`,
        );
      }
    }

    return results;
  }

  private async runConnectionTools(
    connection: MCPConnection,
    files: ProjectFile[],
  ): Promise<MCPToolResult[]> {
    const results: MCPToolResult[] = [];

    // Use all tools except those clearly non-analysis (generators, deployers, etc.)
    const analysisTools = connection.tools.filter(tool => {
      const name = tool.name.toLowerCase();
      return !TOOL_BLOCKLIST.some(blocked => name === blocked || name.startsWith(blocked + '_'));
    });

    if (analysisTools.length === 0 && connection.tools.length > 0) {
      // If all tools were blocklisted, try all of them anyway
      logger.debug(`${connection.name}: all ${connection.tools.length} tools blocklisted, using all`);
      analysisTools.push(...connection.tools);
    }

    logger.debug(`${connection.name}: running ${analysisTools.length} tools on ${files.length} files`);

    for (const tool of analysisTools) {
      // Check if the tool expects file input
      const schema = tool.inputSchema;
      const properties = (schema.properties ?? {}) as Record<string, { type?: string }>;
      const expectsFile = Object.keys(properties).some(key =>
        ['filePath', 'file', 'path', 'content', 'source', 'code', 'fileName', 'filename'].includes(key),
      );

      if (expectsFile) {
        // Run tool per-file (max 20 files to avoid excessive calls)
        const filesToCheck = files.slice(0, 20);
        for (const file of filesToCheck) {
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
      } else {
        // Tool doesn't need file input — call once (might be a project-level tool)
        try {
          const args = this.buildProjectArgs(tool);
          const result = await this.clientManager.callTool(
            connection.name,
            tool.name,
            args,
          );

          results.push({
            serverName: connection.name,
            toolName: tool.name,
            result,
          });
        } catch (err) {
          logger.debug(
            `MCP tool ${connection.name}/${tool.name} failed: ${(err as Error).message}`,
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
    for (const [key] of Object.entries(properties)) {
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

  /**
   * Build args for project-level tools (no file context).
   */
  private buildProjectArgs(
    tool: { inputSchema: Record<string, unknown> },
  ): Record<string, unknown> {
    const schema = tool.inputSchema;
    const properties = (schema.properties ?? {}) as Record<string, { type?: string }>;
    const required = (schema.required ?? []) as string[];
    const args: Record<string, unknown> = {};

    // Only fill required params with sensible defaults
    for (const key of required) {
      const prop = properties[key];
      if (!prop) continue;

      if (key === 'projectPath' || key === 'project' || key === 'directory' || key === 'dir' || key === 'cwd') {
        args[key] = process.cwd();
      }
    }

    return args;
  }
}
