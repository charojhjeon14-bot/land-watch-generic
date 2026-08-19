"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function ResetChangesButton() {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleReset() {
    setBusy(true);
    try {
      await fetch("/api/changes/reset", { method: "POST" });
      setConfirming(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  if (!confirming) {
    return (
      <button className="btn btn-danger" onClick={() => setConfirming(true)}>
        변동 감지 초기화
      </button>
    );
  }

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <span style={{ color: "var(--red-600)", fontSize: 13 }}>
        모든 변동 감지 내역을 삭제할까요?
      </span>
      <button className="btn btn-danger" onClick={handleReset} disabled={busy}>
        {busy ? "초기화 중..." : "예, 초기화"}
      </button>
      <button className="btn" onClick={() => setConfirming(false)} disabled={busy}>
        취소
      </button>
    </div>
  );
}
