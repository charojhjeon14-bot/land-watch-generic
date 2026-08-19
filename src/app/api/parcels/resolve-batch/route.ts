import { NextResponse } from "next/server";
import { resolvePendingBatch } from "@/lib/resolvePnu";

export async function POST() {
  const result = await resolvePendingBatch(30);
  return NextResponse.json(result);
}
