import open from 'open';
import { logger } from '../utils/logger.js';

export async function openReport(reportPath: string): Promise<void> {
  try {
    await open(reportPath);
  } catch (err) {
    logger.warn(`Could not open browser: ${(err as Error).message}`);
    logger.info(`Open manually: ${reportPath}`);
  }
}
