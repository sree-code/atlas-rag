import Link from "next/link";

export default function Home() {
  return (
    <main className="page">
      <div className="pill">Atlas RAG • Private knowledge workspace</div>
      <section className="hero">
        <div>
          <h1 className="hero-title">
            Build a RAG engine for your PDFs, docs, and notes.
          </h1>
          <p className="hero-subtitle">
            Upload your files, search across them, and get answers with citations.
            Atlas keeps a persistent chat history, advanced filters, and a modern
            workspace UI so teams can rely on the same source of truth.
          </p>
          <div className="hero-actions">
            <Link className="btn btn-primary" href="/rag">
              Open Workspace
            </Link>
            <Link className="btn btn-secondary" href="/login">
              Manage Access
            </Link>
          </div>
        </div>
        <div className="hero-card">
          <h2 style={{ fontFamily: "var(--font-serif)", fontSize: "1.8rem" }}>
            What you build
          </h2>
          <p className="hero-subtitle">
            An AI assistant grounded in your own knowledge base, with guardrails
            to reduce hallucinations and transparency baked into every answer.
          </p>
          <div className="section-grid" style={{ marginTop: "20px" }}>
            {[
              "Hybrid search and multi-doc retrieval",
              "Citations with source snippets",
              "Auth, chat history, and filters",
              "Upload PDFs, DOCX, TXT, and notes",
            ].map((item) => (
              <div key={item} className="feature-card">
                <h3>{item.split(" ")[0]}</h3>
                <p>{item}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="section-grid">
        {[
          {
            title: "Precision Mode",
            body: "Only answers with cited sources. If evidence is missing, it says so clearly.",
          },
          {
            title: "Atlas Memory",
            body: "Chats are stored per workspace with summary headers and quick recall.",
          },
          {
            title: "Smart Filters",
            body: "Narrow by file type, tag, or upload window without losing context.",
          },
          {
            title: "Vercel Ready",
            body: "Deploy in minutes with environment-based storage and OpenAI models.",
          },
        ].map((feature) => (
          <div key={feature.title} className="feature-card">
            <h3>{feature.title}</h3>
            <p>{feature.body}</p>
          </div>
        ))}
      </section>
      <div className="footer">
        Made for GitHub demos, internal tooling, and rapid AI prototyping.
      </div>
    </main>
  );
}
