# Atlas RAG

Atlas RAG is a full-featured Retrieval-Augmented Generation workspace for PDFs, DOCX, and notes. It includes file upload, hybrid search, citations, chat history, filters, and OAuth login.

## Features
- Multi-document ingestion (PDF, DOCX, TXT, MD, and quick notes)
- Hybrid retrieval (vector + keyword)
- Citations with source snippets
- Chat history and session memory
- Filters by file type, tags, and upload window
- OAuth login (GitHub + Google)
- Vercel-friendly deployment (uses `/tmp` for storage by default)

## Quickstart
```bash
npm install
npm run dev
```

Visit `http://localhost:3000`.

## Environment Variables
Create `.env.local` from the sample below:

```bash
OPENAI_API_KEY=your_key
OPENAI_MODEL=gpt-4o-mini
OPENAI_EMBEDDING_MODEL=text-embedding-3-small
NEXTAUTH_SECRET=replace-with-32-char-random
NEXTAUTH_URL=http://localhost:3000
GITHUB_ID=
GITHUB_SECRET=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
```

Optional:
```bash
RAG_DATA_DIR=/absolute/path/to/data
```

## Notes on Storage
- Local dev uses `./data/store.json`.
- On Vercel, storage defaults to `/tmp/atlas-rag` (ephemeral). For persistence, connect a managed database or KV store and swap the storage layer.

## Deploy to Vercel (Preview)
```bash
vercel deploy -y
```

## Project Structure
- `src/app` UI routes and API handlers
- `src/lib` RAG logic and storage
- `data` local store (created on first run)

## Security
The OAuth layer is minimal. Add allowlists, roles, or SSO claims if you need stronger controls.
