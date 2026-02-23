import fs from "node:fs/promises";
import path from "node:path";

export type DocRecord = {
  id: string;
  name: string;
  type: string;
  size: number;
  uploadedAt: string;
  chunks: number;
  tags?: string[];
};

export type ChunkRecord = {
  id: string;
  docId: string;
  text: string;
  embedding: number[];
  metadata: {
    source: string;
    type: string;
    page?: number;
    chunkIndex: number;
    uploadedAt: string;
    tags?: string[];
  };
};

export type ChatMessage = {
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  citations?: Array<{
    index: number;
    docId: string;
    source: string;
    page?: number;
    snippet: string;
  }>;
};

export type ChatRecord = {
  id: string;
  title: string;
  createdAt: string;
  messages: ChatMessage[];
};

export type Store = {
  docs: DocRecord[];
  chunks: ChunkRecord[];
  chats: ChatRecord[];
};

const DATA_DIR =
  process.env.RAG_DATA_DIR ??
  (process.env.VERCEL
    ? "/tmp/atlas-rag"
    : path.join(process.cwd(), "data"));
const STORE_PATH = path.join(DATA_DIR, "store.json");

let writeQueue: Promise<void> = Promise.resolve();

async function ensureStore() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(STORE_PATH);
  } catch {
    const initial: Store = { docs: [], chunks: [], chats: [] };
    await fs.writeFile(STORE_PATH, JSON.stringify(initial, null, 2));
  }
}

export async function readStore(): Promise<Store> {
  await ensureStore();
  const raw = await fs.readFile(STORE_PATH, "utf-8");
  return JSON.parse(raw) as Store;
}

export async function writeStore(store: Store) {
  await ensureStore();
  await fs.writeFile(STORE_PATH, JSON.stringify(store, null, 2));
}

export async function withStore<T>(fn: (store: Store) => Promise<T>) {
  const next = writeQueue.then(async () => {
    const store = await readStore();
    const result = await fn(store);
    await writeStore(store);
    return result;
  });
  writeQueue = next.then(() => undefined, () => undefined);
  return next;
}
