import { NextResponse } from "next/server";
import path from "node:path";
import pdfParse from "pdf-parse";
import mammoth from "mammoth";
import { chunkText } from "@/lib/text";
import { embedTexts } from "@/lib/embeddings";
import { withStore, type DocRecord, type ChunkRecord } from "@/lib/store";

export const runtime = "nodejs";

const MAX_BYTES = 15 * 1024 * 1024;

const supportedTypes = new Set([".pdf", ".docx", ".txt", ".md"]);

async function extractText(file: File) {
  const buffer = Buffer.from(await file.arrayBuffer());
  const extension = path.extname(file.name).toLowerCase();
  if (extension === ".pdf") {
    const parsed = await pdfParse(buffer);
    return { text: parsed.text, pageCount: parsed.numpages ?? undefined };
  }
  if (extension === ".docx") {
    const result = await mammoth.extractRawText({ buffer });
    return { text: result.value, pageCount: undefined };
  }
  if (extension === ".txt" || extension === ".md") {
    return { text: buffer.toString("utf-8"), pageCount: undefined };
  }
  throw new Error(`Unsupported file type: ${extension}`);
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const files = formData.getAll("files") as File[];
    const note = String(formData.get("note") ?? "").trim();
    const noteTitle = String(formData.get("noteTitle") ?? "Note").trim();
    const tags = String(formData.get("tags") ?? "")
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);

    if (!files.length && !note) {
      return NextResponse.json(
        { error: "No files or notes provided." },
        { status: 400 }
      );
    }

    const docs: DocRecord[] = [];
    const chunks: ChunkRecord[] = [];

    for (const file of files) {
      if (file.size > MAX_BYTES) {
        throw new Error(`${file.name} exceeds the 15MB limit.`);
      }
      const extension = path.extname(file.name).toLowerCase();
      if (!supportedTypes.has(extension)) {
        throw new Error(`${file.name} is not a supported file type.`);
      }

      const { text, pageCount } = await extractText(file);
      const docId = `doc-${crypto.randomUUID()}`;
      const uploadedAt = new Date().toISOString();
      const docChunks = chunkText(text).map((chunk, index) => ({
        id: `chunk-${crypto.randomUUID()}`,
        docId,
        text: chunk,
        embedding: [],
        metadata: {
          source: file.name,
          type: extension.replace(".", ""),
          chunkIndex: index,
          uploadedAt,
          tags: tags.length ? tags : undefined,
          page: pageCount ? Math.min(index + 1, pageCount) : undefined,
        },
      }));

      const embeddings = await embedTexts(docChunks.map((chunk) => chunk.text));
      docChunks.forEach((chunk, idx) => {
        chunk.embedding = embeddings[idx];
      });

      docs.push({
        id: docId,
        name: file.name,
        type: extension.replace(".", ""),
        size: file.size,
        uploadedAt,
        chunks: docChunks.length,
        tags: tags.length ? tags : undefined,
      });
      chunks.push(...docChunks);
    }

    if (note) {
      const docId = `note-${crypto.randomUUID()}`;
      const uploadedAt = new Date().toISOString();
      const docChunks = chunkText(note).map((chunk, index) => ({
        id: `chunk-${crypto.randomUUID()}`,
        docId,
        text: chunk,
        embedding: [],
        metadata: {
          source: noteTitle || "Note",
          type: "note",
          chunkIndex: index,
          uploadedAt,
          tags: tags.length ? tags : undefined,
        },
      }));
      const embeddings = await embedTexts(docChunks.map((chunk) => chunk.text));
      docChunks.forEach((chunk, idx) => {
        chunk.embedding = embeddings[idx];
      });

      docs.push({
        id: docId,
        name: noteTitle || "Note",
        type: "note",
        size: note.length,
        uploadedAt,
        chunks: docChunks.length,
        tags: tags.length ? tags : undefined,
      });
      chunks.push(...docChunks);
    }

    await withStore(async (store) => {
      store.docs.push(...docs);
      store.chunks.push(...chunks);
    });

    return NextResponse.json({ success: true, docsAdded: docs.length });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Upload failed" },
      { status: 500 }
    );
  }
}
