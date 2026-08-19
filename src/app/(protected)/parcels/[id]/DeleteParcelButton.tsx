"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function DeleteParcelButton({ parcelId }: { parcelId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  async function handleDelete() {
    setBusy(true);
    try {
      await fetch(`/api/parcels/${parcelId}`, { method: "DELETE" });
      router.push("/parcels");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  if (!confirming) {
    return (
      <button className="btn btn-danger" onClick={() => setConfirming(true)}>
        삭제
      </button>
    );
  }

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <span className="muted" style={{ color: "var(--red-600)" }}>
        정말 삭제할까요?
      </span>
      <button className="btn btn-danger" onClick={handleDelete} disabled={busy}>
        {busy ? "삭제 중..." : "예, 삭제"}
      </button>
      <button className="btn" onClick={() => setConfirming(false)} disabled={busy}>
        취소
      </button>
    </div>
  );
}
