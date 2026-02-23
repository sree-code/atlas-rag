import { DEFAULT_EMBEDDING_MODEL, getOpenAIClient } from "./openai";

const BATCH_SIZE = 64;

export async function embedTexts(texts: string[]) {
  const client = getOpenAIClient();
  const embeddings: number[][] = [];
  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const batch = texts.slice(i, i + BATCH_SIZE);
    const response = await client.embeddings.create({
      model: DEFAULT_EMBEDDING_MODEL,
      input: batch,
    });
    for (const item of response.data) {
      embeddings.push(item.embedding as number[]);
    }
  }
  return embeddings;
}

export async function embedQuery(text: string) {
  const [embedding] = await embedTexts([text]);
  return embedding;
}
