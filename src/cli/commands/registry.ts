import type { Command } from 'commander';
import { MCPRegistry } from '../../mcp/registry.js';
import { logger } from '../../utils/logger.js';

export function registerRegistryCommand(program: Command): void {
  const registry = program
    .command('registry')
    .description('Browse and manage MCP server registry');

  registry
    .command('search')
    .description('Search for MCP servers')
    .argument('<query>', 'Search query (language, framework, or keyword)')
    .action(async (query: string) => {
      try {
        const reg = new MCPRegistry();
        const results = await reg.search(query);
        if (results.length === 0) {
          logger.info(`No MCP servers found for "${query}"`);
          return;
        }
        console.log(`\nFound ${results.length} MCP server(s):\n`);
        for (const server of results) {
          console.log(`  ${server.name}`);
          console.log(`    ${server.description}`);
          console.log(`    Command: ${server.command} ${server.args.join(' ')}`);
          console.log('');
        }
      } catch (err) {
        logger.error(`Registry search failed: ${(err as Error).message}`);
      }
    });

  registry
    .command('list')
    .description('List all recommended MCP servers')
    .action(async () => {
      try {
        const reg = new MCPRegistry();
        const servers = await reg.listAll();
        console.log(`\n${servers.length} registered MCP server(s):\n`);
        for (const server of servers) {
          console.log(`  ${server.name} - ${server.description}`);
        }
      } catch (err) {
        logger.error(`Registry list failed: ${(err as Error).message}`);
      }
    });
}
