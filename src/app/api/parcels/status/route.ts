import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  const [pending, resolved, failed, changed] = await Promise.all([
    db.parcel.count({ where: { status: "pending" } }),
    db.parcel.count({ where: { status: "resolved" } }),
    db.parcel.count({ where: { status: "failed" } }),
    db.parcel.count({ where: { changeLogs: { some: {} } } }),
  ]);

  return NextResponse.json({
    pending,
    resolved,
    failed,
    total: pending + resolved + failed,
    changed,
  });
}
