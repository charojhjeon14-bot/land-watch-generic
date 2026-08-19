"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface SearchResult {
  pnu: string;
  addressText: string;
}

export default function NewParcelPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [selected, setSelected] = useState<SearchResult | null>(null);
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/parcels/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "검색 실패");
      setResults(data.results);
    } catch (err) {
      setError(err instanceof Error ? err.message : "검색 실패");
    } finally {
      setBusy(false);
    }
  }

  async function handleSave() {
    if (!selected) return;
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/parcels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: label || selected.addressText,
          pnu: selected.pnu,
          addressText: selected.addressText,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "등록 실패");
      router.push("/parcels");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "등록 실패");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="container">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <h1 style={{ fontSize: 20, marginBottom: 16 }}>지번 추가</h1>
        <Link href="/parcels/import" className="muted">
          엑셀로 대량 등록 →
        </Link>
      </div>

      <form onSubmit={handleSearch} style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        <input
          className="input"
          placeholder="예: 삼평동 688-1"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button className="btn" type="submit" disabled={busy}>
          검색
        </button>
      </form>

      {error && <p style={{ color: "var(--red-600)" }}>{error}</p>}

      {results.map((r) => (
        <div
          key={r.pnu}
          className="card"
          style={{
            cursor: "pointer",
            borderColor: selected?.pnu === r.pnu ? "var(--tomato-700)" : undefined,
            borderWidth: selected?.pnu === r.pnu ? 2 : 1,
          }}
          onClick={() => setSelected(r)}
        >
          <p>{r.addressText}</p>
          <p className="muted">PNU: {r.pnu}</p>
        </div>
      ))}

      {selected && (
        <div className="card">
          <p className="muted" style={{ marginBottom: 8 }}>
            선택됨: {selected.addressText}
          </p>
          <input
            className="input"
            placeholder="별칭 (예: 우리집 대지)"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            style={{ marginBottom: 8 }}
          />
          <button className="btn btn-primary" onClick={handleSave} disabled={busy}>
            등록
          </button>
        </div>
      )}
    </main>
  );
}
