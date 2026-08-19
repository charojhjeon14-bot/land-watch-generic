export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "var(--tomato-950)",
        padding: 16,
      }}
    >
      <div style={{ width: "100%", maxWidth: 360 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            justifyContent: "center",
            marginBottom: 24,
            color: "#fff",
          }}
        >
          <span aria-hidden="true" style={{ fontSize: 26, lineHeight: 1 }}>
            🗺️
          </span>
          <h1 style={{ fontSize: 20, fontWeight: 800, letterSpacing: "0.02em" }}>
            랜드워치
          </h1>
        </div>

        <div className="card" style={{ background: "var(--surface)" }}>
          <p className="muted" style={{ marginBottom: 16, textAlign: "center" }}>
            토지정보 변동 감지 도구
          </p>
          <form method="POST" action="/api/auth/login">
            <input
              className="input"
              type="password"
              name="password"
              placeholder="비밀번호"
              autoFocus
              style={{ marginBottom: 12 }}
            />
            <button type="submit" className="btn btn-primary" style={{ width: "100%" }}>
              로그인
            </button>
          </form>
          {error && (
            <p style={{ color: "var(--red-600)", marginTop: 12, fontSize: 13 }}>
              비밀번호가 올바르지 않습니다.
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
