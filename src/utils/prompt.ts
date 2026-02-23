import readline from 'node:readline';

/**
 * Ask the user a yes/no question in the terminal.
 * Returns true for yes, false for no.
 */
export function askYesNo(question: string): Promise<boolean> {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    rl.question(`${question} (y/n): `, (answer) => {
      rl.close();
      const normalized = answer.trim().toLowerCase();
      resolve(normalized === 'y' || normalized === 'yes' || normalized === 'si' || normalized === 's');
    });
  });
}
