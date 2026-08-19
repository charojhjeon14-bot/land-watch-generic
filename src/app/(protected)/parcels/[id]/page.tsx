import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import DeleteParcelButton from "./DeleteParcelButton";

export const dynamic = "force-dynamic";

export default async function ParcelDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const parcel = await db.parcel.findUnique({
    where: { id },
    include: {
      snapshots: { orderBy: { fetchedAt: "desc" } },
      changeLogs: { orderBy: { detectedAt: "desc" } },
    },
  });

  if (!parcel) notFound();

  const latest = parcel.snapshots[0];

  return (
    <main className="container">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1 style={{ fontSize: 20 }}>{parcel.label}</h1>
        <DeleteParcelButton parcelId={parcel.id} />
      </div>
      <p className="muted">{parcel.addressText} (PNU: {parcel.pnu})</p>

      <div className="card" style={{ marginTop: 16 }}>
        <h2 style={{ fontSize: 16, marginBottom: 8 }}>현재 상태</h2>
        {latest ? (
          <ul className="muted">
            <li>지목: {latest.jimok ?? "-"}</li>
            <li>면적: {latest.area ?? "-"}</li>
            <li>소유구분: {latest.ownerType ?? "-"}</li>
            <li>최근 소유권변동일자: {latest.ownershipChangeDate ?? "-"}</li>
            <li>최근 소유권변동원인: {latest.ownershipChangeReason ?? "-"}</li>
            <li>마지막 확인: {latest.fetchedAt.toLocaleString("ko-KR")}</li>
          </ul>
        ) : (
          <p className="muted">아직 조회된 데이터가 없습니다.</p>
        )}
      </div>

      <h2 style={{ fontSize: 16, margin: "24px 0 8px" }}>변동 이력</h2>
      {parcel.changeLogs.length === 0 && (
        <p className="muted">아직 감지된 변동사항이 없습니다.</p>
      )}
      {parcel.changeLogs.map((log) => (
        <div key={log.id} className="card">
          <p>
            <b>{log.field}</b>: {log.oldValue ?? "(없음)"} → {log.newValue ?? "(없음)"}
          </p>
          <p className="muted">{log.detectedAt.toLocaleString("ko-KR")}</p>
        </div>
      ))}
    </main>
  );
}
