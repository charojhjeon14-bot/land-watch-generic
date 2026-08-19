import { NextResponse } from "next/server";
import { db } from "@/lib/db";

// 감지된 변동 이력을 전부 지운다(스냅샷/좌표는 그대로 둔다 - 다음 확인부터는
// 남아있는 최신 스냅샷을 기준으로 다시 비교하므로 재검증이 필요 없다).
export async function POST() {
  const result = await db.changeLog.deleteMany({});
  return NextResponse.json({ deleted: result.count });
}
