import type { LanguageResult } from '../types/index.js';

export async function detectLanguages(projectPath: string): Promise<LanguageResult[]> {
  const linguist = await import('linguist-js');
  const analyse = linguist.default ?? linguist;

  const result = await analyse(projectPath, {
    ignoredLanguages: ['Markdown', 'JSON', 'YAML', 'TOML', 'Text', 'XML'],
  });

  const languages = result.languages?.results ?? {};
  const totalBytes = Object.values(languages).reduce(
    (sum: number, v: unknown) => sum + ((v as Record<string, number>).bytes ?? 0),
    0,
  );

  if (totalBytes === 0) return [];

  return Object.entries(languages)
    .map(([language, data]) => {
      const info = data as Record<string, number>;
      return {
        language,
        percentage: Math.round(((info.bytes ?? 0) / totalBytes) * 100),
        files: info.files ?? 0,
      };
    })
    .sort((a, b) => b.percentage - a.percentage);
}
