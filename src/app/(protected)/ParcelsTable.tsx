"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export interface ParcelRow {
  id: string;
  label: string;
  addressText: string;
  status: string;
  lastCheckedAt: Date | null;
  jimok: string | null;
  area: number | null;
  ownerType: string | null;
  hasChange: boolean;
}

function statusPill(parcel: ParcelRow) {
  if (parcel.status === "pending") return <span className="status-pill pending">PNU 확인중</span>;
  if (parcel.status === "failed") return <span className="status-pill failed">확인 실패</span>;
  if (parcel.hasChange) return <span className="status-pill changed">변동 감지</span>;
  return <span className="status-pill ok">정상</span>;
}

export default function ParcelsTable({ parcels }: { parcels: ParcelRow[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const allSelected = parcels.length > 0 && selected.size === parcels.length;

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(parcels.map((p) => p.id)));
  }

  async function handleDeleteSelected() {
    if (selected.size === 0) return;

    setBusy(true);
    try {
      await fetch("/api/parcels/bulk-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: Array.from(selected) }),
      });
      setSelected(new Set());
      setConfirming(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {selected.size > 0 && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            marginBottom: 8,
            padding: "8px 12px",
            background: "var(--red-100)",
            borderRadius: 6,
          }}
        >
          <span className="tnum">{selected.size}건 선택됨</span>
          {!confirming ? (
            <button className="btn btn-danger" onClick={() => setConfirming(true)}>
              선택 삭제
            </button>
          ) : (
            <>
              <span style={{ color: "var(--red-600)" }}>
                정말 삭제할까요? 변동 이력도 함께 삭제됩니다.
              </span>
              <button className="btn btn-danger" onClick={handleDeleteSelected} disabled={busy}>
                {busy ? "삭제 중..." : "예, 삭제"}
              </button>
              <button className="btn" onClick={() => setConfirming(false)} disabled={busy}>
                취소
              </button>
            </>
          )}
        </div>
      )}

      <div className="table-wrap">
        <table className="parcels">
          <thead>
            <tr>
              <th style={{ width: 28 }}>
                <input type="checkbox" checked={allSelected} onChange={toggleAll} />
              </th>
              <th>주소</th>
              <th>지목</th>
              <th>면적</th>
              <th>소유구분</th>
              <th>상태</th>
              <th>마지막 확인</th>
            </tr>
          </thead>
          <tbody>
            {parcels.map((parcel) => (
              <tr key={parcel.id}>
                <td>
                  <input
                    type="checkbox"
                    checked={selected.has(parcel.id)}
                    onChange={() => toggle(parcel.id)}
                  />
                </td>
                <td>
                  <Link href={`/parcels/${parcel.id}`}>{parcel.addressText}</Link>
                </td>
                <td className="tnum">{parcel.jimok ?? "-"}</td>
                <td className="tnum">{parcel.area ?? "-"}</td>
                <td>{parcel.ownerType ?? "-"}</td>
                <td>{statusPill(parcel)}</td>
                <td className="muted tnum">
                  {parcel.lastCheckedAt
                    ? new Date(parcel.lastCheckedAt).toLocaleString("ko-KR")
                    : "-"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
