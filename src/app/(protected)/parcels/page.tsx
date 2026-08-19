import Link from "next/link";
import { db } from "@/lib/db";
import ParcelsTable, { type ParcelRow } from "../ParcelsTable";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;

export default async function ParcelListPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string; changed?: string }>;
}) {
  const { page: pageParam, q, changed } = await searchParams;
  const page = Math.max(1, Number(pageParam) || 1);

  const where = {
    status: "resolved",
    ...(q
      ? {
          OR: [
            { label: { contains: q, mode: "insensitive" as const } },
            { addressText: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
    ...(changed === "1" ? { changeLogs: { some: {} } } : {}),
  };

  const [parcels, total, allCount] = await Promise.all([
    db.parcel.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        snapshots: { orderBy: { fetchedAt: "desc" }, take: 1 },
        changeLogs: { orderBy: { detectedAt: "desc" }, take: 1 },
      },
    }),
    db.parcel.count({ where }),
    db.parcel.count(),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const qs = (overrides: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (changed) params.set("changed", changed);
    if (pageParam) params.set("page", pageParam);
    for (const [k, v] of Object.entries(overrides)) {
      if (v === undefined) params.delete(k);
      else params.set(k, v);
    }
    return `?${params.toString()}`;
  };

  return (
    <main className="container-wide">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <h1 style={{ fontSize: 20 }}>토지목록</h1>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <Link href="/parcels/import" className="muted">
            엑셀로 대량 등록 →
          </Link>
          <Link href="/parcels/new" className="btn btn-primary">
            지번 추가
          </Link>
        </div>
      </div>

      <form method="GET" style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        <input
          className="input"
          type="text"
          name="q"
          placeholder="별칭 또는 주소 검색"
          defaultValue={q ?? ""}
        />
        <label style={{ display: "flex", alignItems: "center", gap: 4, whiteSpace: "nowrap" }}>
          <input type="checkbox" name="changed" value="1" defaultChecked={changed === "1"} />
          변동만
        </label>
        <button className="btn" type="submit">검색</button>
      </form>

      {allCount === 0 && (
        <p className="muted">
          아직 등록된 지번이 없습니다. 상단의 &quot;지번 추가&quot;에서 추가해보세요.
        </p>
      )}

      {allCount > 0 && parcels.length === 0 && (
        <p className="muted">조건에 맞는 필지가 없습니다.</p>
      )}

      {parcels.length > 0 && (
        <ParcelsTable
          parcels={parcels.map(
            (parcel): ParcelRow => ({
              id: parcel.id,
              label: parcel.label,
              addressText: parcel.addressText,
              status: parcel.status,
              lastCheckedAt: parcel.lastCheckedAt,
              jimok: parcel.snapshots[0]?.jimok ?? null,
              area: parcel.snapshots[0]?.area ?? null,
              ownerType: parcel.snapshots[0]?.ownerType ?? null,
              hasChange: parcel.changeLogs.length > 0,
            })
          )}
        />
      )}

      {totalPages > 1 && (
        <div className="pagination">
          <span className="muted">
            {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} / {total.toLocaleString()}건
          </span>
          {page > 1 && (
            <Link className="btn" href={qs({ page: String(page - 1) })}>
              이전
            </Link>
          )}
          {page < totalPages && (
            <Link className="btn" href={qs({ page: String(page + 1) })}>
              다음
            </Link>
          )}
        </div>
      )}
    </main>
  );
}
