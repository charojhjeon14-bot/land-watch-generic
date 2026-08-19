import Link from "next/link";
import { db } from "@/lib/db";
import { CHANGE_CATEGORIES, categorizeField, type ChangeCategory } from "@/lib/changeCategory";
import ResetChangesButton from "./ResetChangesButton";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;

const CATEGORY_COLOR: Record<ChangeCategory, string> = {
  지목변경: "#d97706",
  면적변경: "#2563eb",
  소유권변경: "#dc2626",
};

function isChangeCategory(value: string): value is ChangeCategory {
  return (CHANGE_CATEGORIES as string[]).includes(value);
}

export default async function ChangesPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; page?: string }>;
}) {
  const { category: categoryParam, page: pageParam } = await searchParams;
  const category = categoryParam && isChangeCategory(categoryParam) ? categoryParam : undefined;
  const page = Math.max(1, Number(pageParam) || 1);

  const parcels = await db.parcel.findMany({
    where: { changeLogs: { some: {} } },
    orderBy: { createdAt: "desc" },
    include: {
      changeLogs: { orderBy: { detectedAt: "desc" } },
    },
  });

  const withCategories = parcels.map((p) => {
    const categories = Array.from(
      new Set(
        p.changeLogs
          .map((c) => categorizeField(c.field))
          .filter((c): c is ChangeCategory => c !== null)
      )
    );
    const latestDetectedAt = p.changeLogs[0]?.detectedAt ?? null;
    return { parcel: p, categories, latestDetectedAt };
  });

  const stats: Record<ChangeCategory, number> = { 지목변경: 0, 면적변경: 0, 소유권변경: 0 };
  for (const { categories } of withCategories) {
    for (const c of categories) stats[c] += 1;
  }

  const filtered = category
    ? withCategories.filter((w) => w.categories.includes(category))
    : withCategories;

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const qs = (overrides: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    if (category) params.set("category", category);
    if (pageParam) params.set("page", pageParam);
    for (const [k, v] of Object.entries(overrides)) {
      if (v === undefined) params.delete(k);
      else params.set(k, v);
    }
    const s = params.toString();
    return s ? `?${s}` : "";
  };

  return (
    <main className="container-wide">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 8 }}>
        <h1 style={{ fontSize: 20 }}>변동감지</h1>
        <ResetChangesButton />
      </div>

      <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
        <Link href={`/changes${qs({ category: undefined, page: undefined })}`} className={`app-tab${!category ? " active" : ""}`}>
          전체 {withCategories.length}
        </Link>
        {CHANGE_CATEGORIES.map((c) => (
          <Link
            key={c}
            href={`/changes${qs({ category: c, page: undefined })}`}
            className={`app-tab${category === c ? " active" : ""}`}
            style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <span style={{ width: 9, height: 9, borderRadius: "50%", background: CATEGORY_COLOR[c], display: "inline-block" }} />
            {c} {stats[c]}
          </Link>
        ))}
      </div>

      {total === 0 && <p className="muted">해당 조건에 감지된 변동이 없습니다.</p>}

      {total > 0 && (
        <div className="table-wrap">
          <table className="parcels">
            <thead>
              <tr>
                <th>주소</th>
                <th>분류</th>
                <th>최근 변동</th>
                <th>감지 시각</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.map(({ parcel, categories, latestDetectedAt }) => (
                <tr key={parcel.id}>
                  <td>
                    <Link href={`/parcels/${parcel.id}`}>{parcel.addressText}</Link>
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {categories.map((c) => (
                        <span
                          key={c}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 4,
                            fontSize: 12,
                            fontWeight: 600,
                            padding: "2px 8px",
                            borderRadius: 999,
                            background: "var(--gray-bg)",
                          }}
                        >
                          <span style={{ width: 7, height: 7, borderRadius: "50%", background: CATEGORY_COLOR[c] }} />
                          {c}
                        </span>
                      ))}
                      {categories.length === 0 && <span className="muted">-</span>}
                    </div>
                  </td>
                  <td>
                    {parcel.changeLogs[0]
                      ? `${parcel.changeLogs[0].field}: ${parcel.changeLogs[0].oldValue ?? "(없음)"} → ${parcel.changeLogs[0].newValue ?? "(없음)"}`
                      : "-"}
                  </td>
                  <td className="muted tnum">
                    {latestDetectedAt ? new Date(latestDetectedAt).toLocaleString("ko-KR") : "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="pagination">
          <span className="muted">
            {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} / {total.toLocaleString()}건
          </span>
          {page > 1 && (
            <Link className="btn" href={`/changes${qs({ page: String(page - 1) })}`}>
              이전
            </Link>
          )}
          {page < totalPages && (
            <Link className="btn" href={`/changes${qs({ page: String(page + 1) })}`}>
              다음
            </Link>
          )}
        </div>
      )}
    </main>
  );
}
