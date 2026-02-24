import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import type { MCPServerConfig } from '../types/index.js';
import type { MCPConnection, MCPToolInfo } from './types.js';
import { MCPError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

export class MCPClientManager {
  private connections: Map<string, MCPConnection> = new Map();
  private connectionTimeout: number;

  constructor(connectionTimeout: number = 30_000) {
    this.connectionTimeout = connectionTimeout;
  }

  async connect(config: MCPServerConfig): Promise<MCPConnection> {
    if (this.connections.has(config.name)) {
      return this.connections.get(config.name)!;
    }

    logger.debug(`Connecting to MCP server: ${config.name} (${config.command} ${config.args.join(' ')})`);

    try {
      const transport = new StdioClientTransport({
        command: config.command,
        args: config.args,
        env: { ...process.env, ...(config.env ?? {}) } as Record<string, string>,
      });

      const client = new Client(
        { name: 'cacode', version: '1.0.0' },
        { capabilities: {} },
      );

      // Connect with timeout
      await Promise.race([
        client.connect(transport),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Connection timeout')), this.connectionTimeout),
        ),
      ]);

      // List available tools
      const toolsResult = await client.listTools();
      const tools: MCPToolInfo[] = (toolsResult.tools ?? []).map(t => ({
        name: t.name,
        description: t.description ?? '',
        inputSchema: (t.inputSchema ?? {}) as Record<string, unknown>,
      }));

      logger.debug(`${config.name}: ${tools.length} tools: ${tools.map(t => t.name).join(', ')}`);

      // List available resources (documentation, knowledge, etc.)
      let resources: { uri: string; name: string; description?: string }[] = [];
      try {
        const resourcesResult = await client.listResources();
        resources = (resourcesResult.resources ?? []).map(r => ({
          uri: r.uri,
          name: r.name ?? r.uri,
          description: (r as Record<string, unknown>).description as string | undefined,
        }));
        if (resources.length > 0) {
          logger.debug(`${config.name}: ${resources.length} resources: ${resources.map(r => r.name).join(', ')}`);
        }
      } catch {
        // Server doesn't support resources — that's fine
        logger.debug(`${config.name}: no resources exposed`);
      }

      const connection: MCPConnection = {
        name: config.name,
        transport,
        client,
        tools,
        resources,
      };

      this.connections.set(config.name, connection);
      logger.debug(`Connected to ${config.name}: ${tools.length} tools, ${resources.length} resources`);
      return connection;
    } catch (err) {
      throw new MCPError(
        `Failed to connect to MCP server ${config.name}: ${(err as Error).message}`,
        err as Error,
      );
    }
  }

  async callTool(
    serverName: string,
    toolName: string,
    args: Record<string, unknown>,
  ): Promise<unknown> {
    const connection = this.connections.get(serverName);
    if (!connection) {
      throw new MCPError(`No connection to MCP server: ${serverName}`);
    }

    const client = connection.client as Client;
    try {
      const result = await client.callTool({ name: toolName, arguments: args });
      return result;
    } catch (err) {
      throw new MCPError(
        `Tool call failed (${serverName}/${toolName}): ${(err as Error).message}`,
        err as Error,
      );
    }
  }

  async readResource(
    serverName: string,
    uri: string,
  ): Promise<string> {
    const connection = this.connections.get(serverName);
    if (!connection) {
      throw new MCPError(`No connection to MCP server: ${serverName}`);
    }

    const client = connection.client as Client;
    try {
      const result = await client.readResource({ uri });
      // Resources return contents as an array of { text } or { blob }
      const contents = result.contents ?? [];
      return contents
        .map(c => ('text' in c ? c.text : ''))
        .filter(Boolean)
        .join('\n');
    } catch (err) {
      throw new MCPError(
        `Resource read failed (${serverName}/${uri}): ${(err as Error).message}`,
        err as Error,
      );
    }
  }

  getConnections(): MCPConnection[] {
    return Array.from(this.connections.values());
  }

  async disconnectAll(): Promise<void> {
    for (const [name, connection] of this.connections) {
      try {
        const client = connection.client as Client;
        await client.close();
        logger.debug(`Disconnected from MCP server: ${name}`);
      } catch (err) {
        logger.warn(`Error disconnecting from ${name}: ${(err as Error).message}`);
      }
    }
    this.connections.clear();
  }
}
