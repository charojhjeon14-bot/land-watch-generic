import Link from "next/link";
import { db } from "@/lib/db";
import CheckNowButton from "./CheckNowButton";
import ChangeMap from "./ChangeMap";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [allCount, pendingCount, failedCount, changedCount, settings] =
    await Promise.all([
      db.parcel.count(),
      db.parcel.count({ where: { status: "pending" } }),
      db.parcel.count({ where: { status: "failed" } }),
      db.parcel.count({ where: { status: "resolved", changeLogs: { some: {} } } }),
      db.settings.findUnique({ where: { id: 1 } }),
    ]);

  return (
    <main className="container-wide">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <h1 style={{ fontSize: 20 }}>대시보드</h1>
        <CheckNowButton />
      </div>

      <div className="summary-row">
        <Link href="/parcels" className="summary-tile" style={{ display: "block" }}>
          <b className="tnum">{allCount.toLocaleString()}</b>
          <span className="muted">전체 필지 →</span>
        </Link>
        <Link
          href="/changes"
          className="summary-tile"
          style={{ display: "block", borderLeftColor: "var(--red-600)" }}
        >
          <b className="tnum" style={{ color: "var(--red-600)" }}>{changedCount.toLocaleString()}</b>
          <span className="muted">변동 감지 →</span>
        </Link>
        {pendingCount > 0 && (
          <Link
            href="/parcels/resolve"
            className="summary-tile"
            style={{ display: "block", borderLeftColor: "var(--amber)" }}
          >
            <b className="tnum" style={{ color: "var(--amber)" }}>{pendingCount.toLocaleString()}</b>
            <span className="muted">PNU 확인 대기 →</span>
          </Link>
        )}
        {failedCount > 0 && (
          <div className="summary-tile" style={{ borderLeftColor: "var(--gray)" }}>
            <b className="tnum" style={{ color: "var(--gray)" }}>{failedCount.toLocaleString()}</b>
            <span className="muted">확인 실패</span>
          </div>
        )}
      </div>

      <div style={{ marginBottom: 16 }}>
        <ChangeMap />
      </div>

      {allCount === 0 ? (
        <p className="muted">
          아직 등록된 지번이 없습니다. <Link href="/parcels">토지목록</Link>에서 추가해보세요.
        </p>
      ) : (
        <p className="muted">
          전체 목록과 검색은 <Link href="/parcels">토지목록</Link>에서 확인하세요.
        </p>
      )}

      <p className="muted" style={{ marginTop: 16 }}>
        마지막 확인: {settings?.lastCheckedAt?.toLocaleString("ko-KR") ?? "아직 없음"} (자동 실행 없음 - &quot;지금 확인&quot; 버튼으로 직접 실행)
      </p>
    </main>
  );
}
