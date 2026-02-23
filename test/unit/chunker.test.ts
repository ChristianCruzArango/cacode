import { describe, it, expect } from 'vitest';
import { chunkFiles } from '../../src/llm/chunker.js';
import type { ProjectFile } from '../../src/types/index.js';

function makeFile(name: string, contentLength: number): ProjectFile {
  return {
    path: `/project/${name}`,
    relativePath: name,
    content: 'a'.repeat(contentLength),
    language: 'TypeScript',
    size: contentLength,
  };
}

describe('File Chunker', () => {
  it('should create a single chunk for small files', () => {
    const files = [
      makeFile('a.ts', 100),
      makeFile('b.ts', 200),
    ];
    const chunks = chunkFiles(files, 10000);
    expect(chunks.length).toBe(1);
    expect(chunks[0]!.files.length).toBe(2);
  });

  it('should split large files into separate chunks', () => {
    const files = [
      makeFile('large.ts', 200000), // ~50000 tokens
      makeFile('small.ts', 100),
    ];
    const chunks = chunkFiles(files, 10000);
    expect(chunks.length).toBe(2);
  });

  it('should group small files together', () => {
    const files = Array.from({ length: 20 }, (_, i) =>
      makeFile(`file${i}.ts`, 1000),
    );
    const chunks = chunkFiles(files, 5000); // ~5000 tokens = 20000 chars
    expect(chunks.length).toBeGreaterThan(0);
    // All files should be accounted for
    const totalFiles = chunks.reduce((sum, c) => sum + c.files.length, 0);
    expect(totalFiles).toBe(20);
  });

  it('should handle empty file list', () => {
    const chunks = chunkFiles([], 10000);
    expect(chunks.length).toBe(0);
  });
});
