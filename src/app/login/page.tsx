import Link from "next/link";

export default function LoginPage({
  searchParams,
}: {
  searchParams?: { error?: string; from?: string };
}) {
  const showError = Boolean(searchParams?.error);
  const callbackUrl = searchParams?.from || "/rag";
  return (
    <main className="page">
      <div className="pill">Access control</div>
      <section className="hero">
        <div>
          <h1 className="hero-title">Sign in to Atlas.</h1>
          <p className="hero-subtitle">
            Use GitHub or Google to access your RAG workspace.
          </p>
          <Link className="btn btn-secondary" href="/">
            Back to overview
          </Link>
        </div>
        <div className="hero-card" style={{ maxWidth: 420 }}>
          <h2 style={{ fontFamily: "var(--font-serif)", fontSize: "1.6rem" }}>
            Workspace Login
          </h2>
          {showError && (
            <p style={{ color: "#9f3f2f", fontSize: "0.9rem" }}>
              Login failed. Try again.
            </p>
          )}
          <div style={{ display: "grid", gap: 12, marginTop: 20 }}>
            <a
              className="btn btn-primary"
              href={`/api/auth/signin/github?callbackUrl=${encodeURIComponent(
                callbackUrl
              )}`}
            >
              Continue with GitHub
            </a>
            <a
              className="btn btn-secondary"
              href={`/api/auth/signin/google?callbackUrl=${encodeURIComponent(
                callbackUrl
              )}`}
            >
              Continue with Google
            </a>
          </div>
          <p style={{ marginTop: 16, fontSize: "0.9rem", color: "#5a534c" }}>
            Tip: Configure OAuth env vars before deploying.
          </p>
        </div>
      </section>
    </main>
  );
}
