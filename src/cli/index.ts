import { Command } from 'commander';
import { registerAnalyzeCommand } from './commands/analyze.js';
import { registerInitCommand } from './commands/init.js';
import { registerRegistryCommand } from './commands/registry.js';

const program = new Command();

program
  .name('cacode')
  .description('CACode - AI-powered code analysis: best practices, performance, security, architecture, and database')
  .version('1.0.0');

registerAnalyzeCommand(program);
registerInitCommand(program);
registerRegistryCommand(program);

program.parse();
