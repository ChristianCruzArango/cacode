import { Option } from 'commander';

export const providerOption = new Option(
  '--provider <provider>',
  'LLM provider to use',
).choices(['anthropic', 'openai', 'ollama', 'gemini', 'claude-code', 'openrouter', 'openai-compatible']);

export const modelOption = new Option(
  '--model <model>',
  'LLM model to use',
);

export const configOption = new Option(
  '--config <path>',
  'Path to .cacode.yml config file',
);

export const outputOption = new Option(
  '--output <dir>',
  'Output directory for reports',
);

export const noBrowserOption = new Option(
  '--no-browser',
  'Do not open report in browser',
);

export const verboseOption = new Option(
  '-v, --verbose',
  'Enable verbose logging',
);

export const ciOption = new Option(
  '--ci',
  'CI mode: exit with non-zero code if score below threshold',
);

export const thresholdOption = new Option(
  '--threshold <score>',
  'Minimum score threshold for CI mode',
).argParser(parseFloat);

export const formatOption = new Option(
  '--format <format>',
  'Output format',
).choices(['html', 'json']);

export const sinceOption = new Option(
  '--since <ref>',
  'Only analyze files changed since git ref (e.g., HEAD~5)',
);

export const branchOption = new Option(
  '--branch <branch>',
  'Git branch to clone when analyzing a remote repository',
);

export const langOption = new Option(
  '--lang <language>',
  'Report language (en = English, es = Spanish)',
).choices(['en', 'es']);
