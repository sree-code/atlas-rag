"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";

type DocRecord = {
  id: string;
  name: string;
  type: string;
  size: number;
  uploadedAt: string;
  chunks: number;
  tags?: string[];
};

type Citation = {
  index: number;
  docId: string;
  source: string;
  page?: number;
  snippet: string;
};

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  citations?: Citation[];
};

type Chat = {
  id: string;
  title: string;
  createdAt: string;
  messages: ChatMessage[];
};

type Filters = {
  types: string[];
  docIds: string[];
  tags: string[];
  uploadedFrom?: string;
  uploadedTo?: string;
  topK: number;
  mode: "precise" | "balanced" | "creative";
};

const defaultFilters: Filters = {
  types: [],
  docIds: [],
  tags: [],
  topK: 6,
  mode: "balanced",
};

export default function RagClient() {
  const [docs, setDocs] = useState<DocRecord[]>([]);
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [note, setNote] = useState("");
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [filters, setFilters] = useState<Filters>(defaultFilters);
  const [error, setError] = useState<string | null>(null);
  const [files, setFiles] = useState<File[]>([]);

  const activeChat = useMemo(
    () => chats.find((chat) => chat.id === activeChatId),
    [chats, activeChatId]
  );

  const refreshDocs = useCallback(async () => {
    const res = await fetch("/api/docs");
    if (!res.ok) return;
    const data = await res.json();
    setDocs(data.docs ?? []);
  }, []);

  const refreshHistory = useCallback(async () => {
    const res = await fetch("/api/history");
    if (!res.ok) return;
    const data = await res.json();
    setChats(data.chats ?? []);
    if (!activeChatId && data.chats?.length) {
      setActiveChatId(data.chats[0].id);
    }
  }, [activeChatId]);

  useEffect(() => {
    void refreshDocs();
    void refreshHistory();
  }, [refreshDocs, refreshHistory]);

  const handleUpload = async () => {
    if (!files.length && !note.trim()) {
      setError("Add files or a note to ingest.");
      return;
    }
    setError(null);
    setUploading(true);
    try {
      const formData = new FormData();
      files.forEach((file) => formData.append("files", file));
      if (note.trim()) {
        formData.append("note", note.trim());
        formData.append("noteTitle", note.split("\n")[0].slice(0, 48));
      }
      const tags = filters.tags.join(",");
      if (tags) formData.append("tags", tags);

      const res = await fetch("/api/ingest", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Upload failed.");
      }
      setFiles([]);
      setNote("");
      await refreshDocs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const sendMessage = async () => {
    if (!message.trim()) return;
    setError(null);
    setSending(true);
    const userMessage: ChatMessage = {
      role: "user",
      content: message.trim(),
      createdAt: new Date().toISOString(),
    };
    const draftChatId = activeChatId ?? `chat-${Date.now()}`;
    const updatedChats = activeChatId
      ? chats.map((chat) =>
          chat.id === draftChatId
            ? { ...chat, messages: [...chat.messages, userMessage] }
            : chat
        )
      : [
          {
            id: draftChatId,
            title: message.trim().slice(0, 42),
            createdAt: new Date().toISOString(),
            messages: [userMessage],
          },
          ...chats,
        ];

    setChats(updatedChats);
    setActiveChatId(draftChatId);
    setMessage("");

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userMessage.content,
          chatId: draftChatId,
          filters,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Chat failed.");
      }
      setChats((prev) =>
        prev.map((chat) =>
          chat.id === data.chatId
            ? {
                ...chat,
                title: chat.title || data.title,
                messages: [...chat.messages, data.answer],
              }
            : chat
        )
      );
      if (!activeChatId) setActiveChatId(data.chatId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chat failed.");
    } finally {
      setSending(false);
    }
  };

  const toggleFilter = (type: string) => {
    setFilters((prev) => {
      const types = prev.types.includes(type)
        ? prev.types.filter((t) => t !== type)
        : [...prev.types, type];
      return { ...prev, types };
    });
  };

  return (
    <main className="rag-shell">
      <aside className="rag-sidebar">
        <div className="rag-panel">
          <div className="rag-brand">
            <div>
              <p className="rag-eyebrow">Atlas RAG</p>
              <h2>Workspace</h2>
            </div>
            <Link className="rag-link" href="/">
              Overview
            </Link>
          </div>
          <div className="rag-upload">
            <label className="rag-label">Upload files</label>
            <input
              type="file"
              multiple
              onChange={(event) =>
                setFiles(event.target.files ? Array.from(event.target.files) : [])
              }
            />
            {files.length > 0 && (
              <div className="rag-file-list">
                {files.map((file) => (
                  <span key={file.name}>{file.name}</span>
                ))}
              </div>
            )}
            <label className="rag-label" style={{ marginTop: 12 }}>
              Quick note
            </label>
            <textarea
              rows={4}
              placeholder="Paste a note, summary, or snippet."
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
            <button
              className="rag-btn rag-btn-primary"
              onClick={handleUpload}
              disabled={uploading}
            >
              {uploading ? "Indexing..." : "Add to knowledge"}
            </button>
          </div>
        </div>

        <div className="rag-panel">
          <h3>Filters</h3>
          <div className="rag-filter-row">
            {["pdf", "docx", "txt", "md", "note"].map((type) => (
              <button
                key={type}
                className={
                  filters.types.includes(type)
                    ? "rag-chip rag-chip-active"
                    : "rag-chip"
                }
                onClick={() => toggleFilter(type)}
                type="button"
              >
                {type.toUpperCase()}
              </button>
            ))}
          </div>
          <label className="rag-label">Tags (comma separated)</label>
          <input
            type="text"
            placeholder="product, finance"
            value={filters.tags.join(",")}
            onChange={(event) =>
              setFilters((prev) => ({
                ...prev,
                tags: event.target.value
                  .split(",")
                  .map((tag) => tag.trim())
                  .filter(Boolean),
              }))
            }
          />
          <label className="rag-label">Uploaded between</label>
          <div className="rag-date-row">
            <input
              type="date"
              value={filters.uploadedFrom ?? ""}
              onChange={(event) =>
                setFilters((prev) => ({
                  ...prev,
                  uploadedFrom: event.target.value || undefined,
                }))
              }
            />
            <input
              type="date"
              value={filters.uploadedTo ?? ""}
              onChange={(event) =>
                setFilters((prev) => ({
                  ...prev,
                  uploadedTo: event.target.value || undefined,
                }))
              }
            />
          </div>
        </div>

        <div className="rag-panel">
          <h3>Documents</h3>
          <div className="rag-docs">
            {docs.length === 0 && <p>No documents yet.</p>}
            {docs.map((doc) => (
              <button
                key={doc.id}
                className={
                  filters.docIds.includes(doc.id)
                    ? "rag-doc rag-doc-active"
                    : "rag-doc"
                }
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    docIds: prev.docIds.includes(doc.id)
                      ? prev.docIds.filter((id) => id !== doc.id)
                      : [...prev.docIds, doc.id],
                  }))
                }
                type="button"
              >
                <div>
                  <strong>{doc.name}</strong>
                  <span>{doc.type.toUpperCase()}</span>
                </div>
                <small>
                  {doc.chunks} chunks · {new Date(doc.uploadedAt).toDateString()}
                </small>
              </button>
            ))}
          </div>
        </div>
      </aside>

      <section className="rag-main">
        <header className="rag-header">
          <div>
            <h1>Atlas Workspace</h1>
            <p>Ask questions and get answers backed by your sources.</p>
          </div>
          <div className="rag-controls">
            <label>
              Mode
              <select
                value={filters.mode}
                onChange={(event) =>
                  setFilters((prev) => ({
                    ...prev,
                    mode: event.target.value as Filters["mode"],
                  }))
                }
              >
                <option value="precise">Precise</option>
                <option value="balanced">Balanced</option>
                <option value="creative">Creative</option>
              </select>
            </label>
            <label>
              Depth
              <input
                type="range"
                min={3}
                max={10}
                value={filters.topK}
                onChange={(event) =>
                  setFilters((prev) => ({
                    ...prev,
                    topK: Number(event.target.value),
                  }))
                }
              />
            </label>
            <a
              className="rag-btn rag-btn-secondary"
              href="/api/auth/signout?callbackUrl=/"
            >
              Log out
            </a>
          </div>
        </header>

        <div className="rag-content">
          <aside className="rag-history">
            <h3>Chat history</h3>
            <div className="rag-history-list">
              {chats.length === 0 && <p>No chats yet.</p>}
              {chats.map((chat) => (
                <button
                  key={chat.id}
                  className={
                    chat.id === activeChatId
                      ? "rag-history-item rag-history-item-active"
                      : "rag-history-item"
                  }
                  onClick={() => setActiveChatId(chat.id)}
                  type="button"
                >
                  <strong>{chat.title || "New chat"}</strong>
                  <span>{new Date(chat.createdAt).toLocaleString()}</span>
                </button>
              ))}
            </div>
          </aside>

          <div className="rag-chat">
            <div className="rag-messages">
              {(activeChat?.messages ?? []).map((msg, index) => (
                <div
                  key={`${msg.role}-${index}`}
                  className={
                    msg.role === "user" ? "rag-message user" : "rag-message"
                  }
                >
                  <div className="rag-bubble">
                    <p>{msg.content}</p>
                    {msg.citations && msg.citations.length > 0 && (
                      <div className="rag-citations">
                        {msg.citations.map((citation) => (
                          <div key={citation.index} className="rag-citation">
                            <strong>[{citation.index}]</strong> {citation.source}
                            {citation.page ? ` · p.${citation.page}` : ""}
                            <div className="rag-snippet">{citation.snippet}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {sending && (
                <div className="rag-message">
                  <div className="rag-bubble">Thinking…</div>
                </div>
              )}
            </div>
            <div className="rag-input">
              <textarea
                rows={3}
                placeholder="Ask a question about your knowledge base."
                value={message}
                onChange={(event) => setMessage(event.target.value)}
              />
              <button
                className="rag-btn rag-btn-primary"
                onClick={sendMessage}
                disabled={sending}
              >
                Send
              </button>
              {error && <p className="rag-error">{error}</p>}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
