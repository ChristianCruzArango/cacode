import type { ProjectFile, FileChunk } from '../types/index.js';

// Rough estimate: 1 token ≈ 4 characters
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export function chunkFiles(files: ProjectFile[], maxChunkTokens: number): FileChunk[] {
  const chunks: FileChunk[] = [];
  let currentFiles: ProjectFile[] = [];
  let currentTokens = 0;
  let chunkIndex = 0;

  // Sort files by size descending so large files get their own chunk
  const sorted = [...files].sort((a, b) => b.size - a.size);

  for (const file of sorted) {
    const fileTokens = estimateTokens(file.content);

    // If a single file exceeds max, give it its own chunk
    if (fileTokens > maxChunkTokens) {
      // Flush current chunk first
      if (currentFiles.length > 0) {
        chunks.push({
          files: currentFiles,
          totalTokensEstimate: currentTokens,
          index: chunkIndex++,
        });
        currentFiles = [];
        currentTokens = 0;
      }

      // Truncate large file content
      const truncatedContent = file.content.slice(0, maxChunkTokens * 4);
      chunks.push({
        files: [{ ...file, content: truncatedContent }],
        totalTokensEstimate: maxChunkTokens,
        index: chunkIndex++,
      });
      continue;
    }

    // Would adding this file exceed the limit?
    if (currentTokens + fileTokens > maxChunkTokens && currentFiles.length > 0) {
      chunks.push({
        files: currentFiles,
        totalTokensEstimate: currentTokens,
        index: chunkIndex++,
      });
      currentFiles = [];
      currentTokens = 0;
    }

    currentFiles.push(file);
    currentTokens += fileTokens;
  }

  // Flush remaining
  if (currentFiles.length > 0) {
    chunks.push({
      files: currentFiles,
      totalTokensEstimate: currentTokens,
      index: chunkIndex,
    });
  }

  return chunks;
}
