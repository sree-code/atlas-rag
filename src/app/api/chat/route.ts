import { NextResponse } from "next/server";
import { DEFAULT_MODEL, getOpenAIClient } from "@/lib/openai";
import { embedQuery } from "@/lib/embeddings";
import { applyFilters, scoreChunks, topChunks } from "@/lib/rag";
import { readStore, withStore, type ChatMessage } from "@/lib/store";

export const runtime = "nodejs";

function buildSystemPrompt(mode: "precise" | "balanced" | "creative") {
  if (mode === "precise") {
    return (
      "You are a RAG assistant. Answer ONLY using the provided sources. " +
      "If the sources do not contain the answer, say you do not have enough information. " +
      "Cite sources with [1], [2], etc."
    );
  }
  if (mode === "creative") {
    return (
      "You are a RAG assistant. Use the provided sources as grounding, " +
      "but you may add light synthesis if helpful. Always cite sources with [1], [2], etc."
    );
  }
  return (
    "You are a RAG assistant. Use the provided sources to answer clearly and concisely. " +
    "If unsure, say so. Cite sources with [1], [2], etc."
  );
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const message = String(body.message ?? "").trim();
    if (!message) {
      return NextResponse.json({ error: "Message is required." }, { status: 400 });
    }

    const filters = body.filters ?? {};
    const chatId = body.chatId ? String(body.chatId) : `chat-${crypto.randomUUID()}`;
    const topK = Number(filters.topK ?? 6);

    const store = await readStore();
    const filtered = applyFilters(store.chunks, store.docs, filters);

    if (filtered.length === 0) {
      const fallback: ChatMessage = {
        role: "assistant",
        content:
          "I could not find any sources that match your filters. Try clearing filters or uploading more documents.",
        createdAt: new Date().toISOString(),
      };
      await withStore(async (state) => {
        const chat = state.chats.find((item) => item.id === chatId);
        if (chat) {
          chat.messages.push({
            role: "user",
            content: message,
            createdAt: new Date().toISOString(),
          });
          chat.messages.push(fallback);
        } else {
          state.chats.unshift({
            id: chatId,
            title: message.slice(0, 42),
            createdAt: new Date().toISOString(),
            messages: [
              { role: "user", content: message, createdAt: new Date().toISOString() },
              fallback,
            ],
          });
        }
      });
      return NextResponse.json({ chatId, answer: fallback, title: message.slice(0, 42) });
    }

    const queryEmbedding = await embedQuery(message);
    const scored = scoreChunks(message, queryEmbedding, filtered);
    const top = topChunks(scored, topK);

    const sources = top.map((chunk, index) => {
      return `[${index + 1}] ${chunk.text}\nSOURCE: ${chunk.metadata.source}`;
    });

    const userPrompt = `Question: ${message}\n\nSources:\n${sources.join("\n\n")}`;

    const mode = (filters.mode ?? "balanced") as "precise" | "balanced" | "creative";
    const response = await getOpenAIClient().responses.create({
      model: DEFAULT_MODEL,
      input: [
        {
          role: "system",
          content: [{ type: "input_text", text: buildSystemPrompt(mode) }],
        },
        {
          role: "user",
          content: [{ type: "input_text", text: userPrompt }],
        },
      ],
      max_output_tokens: 700,
      temperature: mode === "creative" ? 0.7 : 0.2,
    });

    const answerText = response.output_text ?? "";
    const citations = top.map((chunk, index) => ({
      index: index + 1,
      docId: chunk.docId,
      source: chunk.metadata.source,
      page: chunk.metadata.page,
      snippet: chunk.text.slice(0, 160) + (chunk.text.length > 160 ? "…" : ""),
    }));

    const assistantMessage: ChatMessage = {
      role: "assistant",
      content: answerText,
      createdAt: new Date().toISOString(),
      citations,
    };

    await withStore(async (state) => {
      const chat = state.chats.find((item) => item.id === chatId);
      if (chat) {
        chat.messages.push({
          role: "user",
          content: message,
          createdAt: new Date().toISOString(),
        });
        chat.messages.push(assistantMessage);
      } else {
        state.chats.unshift({
          id: chatId,
          title: message.slice(0, 42),
          createdAt: new Date().toISOString(),
          messages: [
            { role: "user", content: message, createdAt: new Date().toISOString() },
            assistantMessage,
          ],
        });
      }
    });

    return NextResponse.json({
      chatId,
      title: message.slice(0, 42),
      answer: assistantMessage,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Chat failed" },
      { status: 500 }
    );
  }
}
