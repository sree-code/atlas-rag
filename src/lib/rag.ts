import { keywordScore } from "./text";
import { ChunkRecord, DocRecord } from "./store";

export type Filters = {
  types?: string[];
  docIds?: string[];
  tags?: string[];
  uploadedFrom?: string;
  uploadedTo?: string;
  topK?: number;
};

export type ScoredChunk = ChunkRecord & {
  score: number;
  vectorScore: number;
  keywordScore: number;
};

export function cosineSimilarity(a: number[], b: number[]) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  const length = Math.min(a.length, b.length);
  for (let i = 0; i < length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (!normA || !normB) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function applyFilters(
  chunks: ChunkRecord[],
  docs: DocRecord[],
  filters: Filters
) {
  const typeSet = filters.types?.length ? new Set(filters.types) : null;
  const docSet = filters.docIds?.length ? new Set(filters.docIds) : null;
  const tagSet = filters.tags?.length ? new Set(filters.tags) : null;
  const from = filters.uploadedFrom ? new Date(filters.uploadedFrom) : null;
  const to = filters.uploadedTo ? new Date(filters.uploadedTo) : null;
  const docMap = new Map(docs.map((doc) => [doc.id, doc]));

  return chunks.filter((chunk) => {
    const doc = docMap.get(chunk.docId);
    if (!doc) return false;
    if (typeSet && !typeSet.has(chunk.metadata.type)) return false;
    if (docSet && !docSet.has(chunk.docId)) return false;
    if (tagSet) {
      const tags = chunk.metadata.tags ?? [];
      const matches = tags.some((tag) => tagSet.has(tag));
      if (!matches) return false;
    }
    if (from || to) {
      const uploadedAt = new Date(chunk.metadata.uploadedAt);
      if (from && uploadedAt < from) return false;
      if (to && uploadedAt > to) return false;
    }
    return true;
  });
}

export function scoreChunks(
  query: string,
  queryEmbedding: number[],
  chunks: ChunkRecord[]
): ScoredChunk[] {
  return chunks.map((chunk) => {
    const vectorScore = cosineSimilarity(queryEmbedding, chunk.embedding);
    const keyword = keywordScore(query, chunk.text);
    const score = vectorScore * 0.75 + keyword * 0.25;
    return { ...chunk, score, vectorScore, keywordScore: keyword };
  });
}

export function topChunks(scored: ScoredChunk[], topK: number) {
  return scored.sort((a, b) => b.score - a.score).slice(0, topK);
}
