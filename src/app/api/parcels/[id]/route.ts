import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function DELETE(
  _request: Request,
  ctx: RouteContext<"/api/parcels/[id]">
) {
  const { id } = await ctx.params;
  await db.parcel.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

// 지도 마커 팝업(변동 전/후 비교)용. 가장 최근 확인에서 감지된 변동만 반환한다 -
// 같은 배치(runCheckBatch)에서 만들어진 ChangeLog는 detectedAt이 동일하므로
// 그 값으로 묶어서 "가장 최근 변동 묶음"만 가져온다.
export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/parcels/[id]">
) {
  const { id } = await ctx.params;
  const parcel = await db.parcel.findUnique({ where: { id } });
  if (!parcel) {
    return NextResponse.json({ error: "필지를 찾을 수 없습니다" }, { status: 404 });
  }

  const latest = await db.changeLog.findFirst({
    where: { parcelId: id },
    orderBy: { detectedAt: "desc" },
  });

  const latestChanges = latest
    ? await db.changeLog.findMany({
        where: { parcelId: id, detectedAt: latest.detectedAt },
        orderBy: { field: "asc" },
      })
    : [];

  return NextResponse.json({
    id: parcel.id,
    label: parcel.label,
    addressText: parcel.addressText,
    detectedAt: latest?.detectedAt ?? null,
    changes: latestChanges.map((c) => ({
      field: c.field,
      oldValue: c.oldValue,
      newValue: c.newValue,
    })),
  });
}
