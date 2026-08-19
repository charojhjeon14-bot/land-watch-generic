import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCadastralInfo } from "@/lib/vworld";

export async function GET() {
  const parcels = await db.parcel.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      snapshots: { orderBy: { fetchedAt: "desc" }, take: 1 },
      changeLogs: { orderBy: { detectedAt: "desc" }, take: 1 },
    },
  });
  return NextResponse.json({ parcels });
}

export async function POST(request: NextRequest) {
  const { label, pnu, addressText } = await request.json();
  if (!label || !pnu || !addressText) {
    return NextResponse.json(
      { error: "label, pnu, addressText가 필요합니다" },
      { status: 400 }
    );
  }

  const existing = await db.parcel.findUnique({ where: { pnu } });
  if (existing) {
    return NextResponse.json({ error: "이미 등록된 지번입니다" }, { status: 409 });
  }

  const parcel = await db.parcel.create({
    data: { label, pnu, addressText },
  });

  try {
    const cadastral = await getCadastralInfo(pnu);
    await db.snapshot.create({
      data: {
        parcelId: parcel.id,
        jimok: cadastral.jimok,
        area: cadastral.area,
        ownerType: cadastral.ownerType,
        ownershipChangeReason: cadastral.ownershipChangeReason,
        ownershipChangeDate: cadastral.ownershipChangeDate,
        exists: cadastral.exists,
      },
    });
    await db.parcel.update({
      where: { id: parcel.id },
      data: { lastCheckedAt: new Date() },
    });
  } catch {
    // 초기 스냅샷 실패는 무시 - 다음 정기 체크 때 다시 시도된다
  }

  return NextResponse.json({ parcel });
}
