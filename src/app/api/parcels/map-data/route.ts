import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { categorizeField, type ChangeCategory } from "@/lib/changeCategory";

// 대시보드 지도에 표시할 마커 목록. 변동이 감지됐고 좌표가 채워진 필지만 반환하며,
// 각 필지가 어떤 카테고리(지목/면적/소유권변경)에 해당하는지도 함께 내려준다.
export async function GET() {
  const parcels = await db.parcel.findMany({
    where: {
      lat: { not: null },
      lng: { not: null },
      changeLogs: { some: {} },
    },
    select: {
      id: true,
      label: true,
      addressText: true,
      lat: true,
      lng: true,
      changeLogs: { select: { field: true } },
    },
  });

  const result = parcels.map((p) => {
    const categories = Array.from(
      new Set(
        p.changeLogs
          .map((c) => categorizeField(c.field))
          .filter((c): c is ChangeCategory => c !== null)
      )
    );
    return {
      id: p.id,
      label: p.label,
      addressText: p.addressText,
      lat: p.lat,
      lng: p.lng,
      categories,
    };
  });

  const stats = { 지목변경: 0, 면적변경: 0, 소유권변경: 0 };
  for (const p of result) {
    for (const c of p.categories) stats[c] += 1;
  }

  return NextResponse.json({ parcels: result, stats });
}
