"use client";

import { useState } from "react";
import Link from "next/link";

export default function ImportParcelsPage() {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ imported: number; totalRows: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleUpload() {
    if (!file) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/parcels/import", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "업로드 실패");
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "업로드 실패");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="container">
      <h1 style={{ fontSize: 20, marginBottom: 8 }}>엑셀로 대량 등록</h1>
      <p className="muted" style={{ marginBottom: 16 }}>
        헤더 행에 &quot;지번&quot; 또는 &quot;주소&quot; 열(필수), &quot;별칭&quot; 열(선택)이 있는
        .xlsx 파일을 업로드하세요. 등록 후에는 PNU 확인 단계를 거쳐야 정기 확인 대상이 됩니다.
      </p>

      <div className="card">
        <input
          type="file"
          accept=".xlsx"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          style={{ marginBottom: 12 }}
        />
        <div>
          <button className="btn btn-primary" onClick={handleUpload} disabled={!file || busy}>
            {busy ? "업로드 중..." : "업로드"}
          </button>
        </div>
      </div>

      {error && <p style={{ color: "var(--red-600)" }}>{error}</p>}

      {result && (
        <div className="card">
          <p>{result.imported.toLocaleString()}건 등록되었습니다 (총 {result.totalRows.toLocaleString()}행 인식).</p>
          <p className="muted" style={{ marginTop: 8 }}>
            이제 PNU를 확인해야 정기 확인 대상이 됩니다.
          </p>
          <Link href="/parcels/resolve" className="btn btn-primary" style={{ display: "inline-block", marginTop: 8 }}>
            PNU 확인 진행하기
          </Link>
        </div>
      )}
    </main>
  );
}
