import { detectLanguages } from './languages.js';
import { detectFrameworks } from './frameworks.js';
import { detectDatabase } from './database.js';
import type { DetectionResult } from '../types/index.js';
import { logger } from '../utils/logger.js';

export async function detect(projectPath: string): Promise<DetectionResult> {
  logger.debug('Starting project detection...');

  const [languages, frameworks] = await Promise.all([
    detectLanguages(projectPath),
    Promise.resolve(detectFrameworks(projectPath)),
  ]);

  const database = detectDatabase(projectPath);

  const primaryLanguage = languages[0]?.language ?? 'Unknown';

  const result: DetectionResult = {
    languages,
    frameworks,
    database,
    primaryLanguage,
  };

  logger.debug('Detection complete:', JSON.stringify(result, null, 2));
  return result;
}

export { detectLanguages } from './languages.js';
export { detectFrameworks } from './frameworks.js';
export { detectDatabase } from './database.js';
