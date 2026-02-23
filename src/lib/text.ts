export function normalizeText(text: string) {
  return text.replace(/\s+/g, " ").replace(/\u0000/g, "").trim();
}

export function chunkText(
  text: string,
  options: { maxLength?: number; overlap?: number } = {}
) {
  const maxLength = options.maxLength ?? 1200;
  const overlap = options.overlap ?? 200;
  const clean = normalizeText(text);
  if (!clean) return [];

  const paragraphs = clean.split(/\n{2,}/);
  const chunks: string[] = [];
  let buffer = "";

  for (const paragraph of paragraphs) {
    if ((buffer + " " + paragraph).length > maxLength) {
      if (buffer) chunks.push(buffer.trim());
      buffer = paragraph;
      continue;
    }
    buffer += ` ${paragraph}`;
  }
  if (buffer.trim()) chunks.push(buffer.trim());

  if (chunks.every((chunk) => chunk.length <= maxLength)) return chunks;

  const fallback: string[] = [];
  const step = maxLength - overlap;
  for (let i = 0; i < clean.length; i += step) {
    fallback.push(clean.slice(i, i + maxLength));
  }
  return fallback;
}

export function keywordScore(query: string, text: string) {
  const tokens = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 2);
  if (!tokens.length) return 0;
  const unique = Array.from(new Set(tokens));
  const lower = text.toLowerCase();
  let hits = 0;
  for (const token of unique) {
    if (lower.includes(token)) hits += 1;
  }
  return hits / unique.length;
}
