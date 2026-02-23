import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import type { MCPRegistryEntry } from './types.js';
import { MCPError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

const execAsync = promisify(exec);

export class MCPInstaller {
  constructor() {}

  async install(server: MCPRegistryEntry): Promise<{ command: string; args: string[] }> {
    logger.debug(`Preparing MCP server: ${server.name} (${server.command} ${server.args.join(' ')})`);

    // Just verify the runner command exists (npx, uvx, node, etc.)
    const cmd = server.command;
    const exists = await this.commandExists(cmd);

    if (!exists) {
      throw new MCPError(
        `Command "${cmd}" not found. Cannot run MCP server "${server.name}".`,
      );
    }

    // Return the command as-is. The actual package will be downloaded
    // on first run by npx/uvx. No need to pre-verify the package.
    return { command: server.command, args: server.args };
  }

  private async commandExists(cmd: string): Promise<boolean> {
    try {
      await execAsync(`${cmd} --version`, { timeout: 5000 });
      return true;
    } catch {
      return false;
    }
  }
}
