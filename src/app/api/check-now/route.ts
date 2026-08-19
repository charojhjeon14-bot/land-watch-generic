import { NextResponse } from "next/server";
import { runCheckBatch } from "@/lib/checkRun";

export const maxDuration = 60;

// 대시보드의 "지금 확인" 버튼용. 세션 보호는 proxy.ts에서 처리된다.
// 한 번에 한 배치만 처리하고, 여러 배치가 필요하면 클라이언트가 반복 호출한다.
export async function POST() {
  const result = await runCheckBatch();
  return NextResponse.json(result);
}
