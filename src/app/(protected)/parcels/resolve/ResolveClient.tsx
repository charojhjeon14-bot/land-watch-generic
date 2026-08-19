"use client";

import { useRef, useState } from "react";

export default function ResolveClient({ initialPending }: { initialPending: number }) {
  const [pending, setPending] = useState(initialPending);
  const [resolved, setResolved] = useState(0);
  const [failed, setFailed] = useState(0);
  const [running, setRunning] = useState(false);
  const stopRef = useRef(false);

  async function handleStart() {
    setRunning(true);
    stopRef.current = false;

    while (!stopRef.current) {
      const res = await fetch("/api/parcels/resolve-batch", { method: "POST" });
      const data = await res.json();
      setResolved((n) => n + data.resolved);
      setFailed((n) => n + data.failed);
      setPending(data.remainingPending);
      if (data.processed === 0 || data.remainingPending === 0) break;
    }

    setRunning(false);
  }

  function handleStop() {
    stopRef.current = true;
    setRunning(false);
  }

  return (
    <>
      <div className="card">
        <p>대기중: <b className="tnum">{pending}</b>건</p>
        <p className="muted" style={{ marginTop: 4 }}>
          이번 세션에서 확인됨: {resolved}건 · 실패: {failed}건
        </p>

        <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
          {!running ? (
            <button className="btn btn-primary" onClick={handleStart} disabled={pending === 0}>
              {pending === 0 ? "확인할 항목 없음" : "시작"}
            </button>
          ) : (
            <button className="btn" onClick={handleStop}>
              중지
            </button>
          )}
        </div>
      </div>

      {failed > 0 && (
        <p className="muted">
          실패한 항목은 주소 형식을 확인한 뒤 필지 상세 화면에서 개별적으로 다시 등록해보세요.
        </p>
      )}
    </>
  );
}
