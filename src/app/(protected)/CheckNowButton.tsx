"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

export default function CheckNowButton() {
  const router = useRouter();
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<{
    processed: number;
    changed: number;
    failed: number;
  } | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const stopRef = useRef(false);

  async function handleClick() {
    setRunning(true);
    stopRef.current = false;
    let processed = 0;
    let changed = 0;
    let failed = 0;
    setProgress({ processed, changed, failed });
    setLastError(null);

    while (!stopRef.current) {
      const res = await fetch("/api/check-now", { method: "POST" });
      const data = await res.json();
      processed += data.processed;
      changed += data.changedCount;
      failed += data.failedCount ?? 0;
      setProgress({ processed, changed, failed });
      if (data.lastError) setLastError(data.lastError);
      if (data.processed === 0 || data.remaining === 0) break;
    }

    setRunning(false);
    router.refresh();
  }

  function handleStop() {
    stopRef.current = true;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        {progress && (
          <span className="muted tnum">
            {progress.processed.toLocaleString()}건 확인
            {progress.changed > 0 && ` · 변동 ${progress.changed}건`}
            {progress.failed > 0 && ` · 실패 ${progress.failed}건`}
          </span>
        )}
        {running ? (
          <button className="btn" onClick={handleStop}>
            중지
          </button>
        ) : (
          <button className="btn btn-primary" onClick={handleClick}>
            지금 확인
          </button>
        )}
      </div>
      {lastError && (
        <span className="muted" style={{ color: "var(--red-600)", fontSize: 12 }}>
          {lastError}
        </span>
      )}
    </div>
  );
}
