import { NextRequest, NextResponse } from "next/server";
import { searchParcel } from "@/lib/vworld";

export async function POST(request: NextRequest) {
  const { query } = await request.json();
  if (!query || typeof query !== "string") {
    return NextResponse.json({ error: "query가 필요합니다" }, { status: 400 });
  }

  try {
    const results = await searchParcel(query);
    return NextResponse.json({ results });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "검색 실패" },
      { status: 502 }
    );
  }
}
