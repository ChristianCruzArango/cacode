export type { MCPServerConfig, MCPToolResult } from '../types/index.js';

export interface MCPRegistryEntry {
  name: string;
  description: string;
  command: string;
  args: string[];
  languages?: string[];
  databases?: string[];
  tags?: string[];
}

export interface MCPConnection {
  name: string;
  transport: unknown;
  client: unknown;
  tools: MCPToolInfo[];
}

export interface MCPToolInfo {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}
