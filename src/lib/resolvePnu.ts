import { db } from "@/lib/db";
import { searchParcel } from "@/lib/vworld";

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function resolvePendingBatch(batchSize = 30) {
  const pending = await db.parcel.findMany({
    where: { status: "pending" },
    take: batchSize,
    orderBy: { createdAt: "asc" },
  });

  let resolved = 0;
  let failed = 0;

  for (const parcel of pending) {
    try {
      const results = await searchParcel(parcel.addressText);
      if (results.length > 0) {
        await db.parcel.update({
          where: { id: parcel.id },
          data: {
            pnu: results[0].pnu,
            addressText: results[0].addressText,
            status: "resolved",
          },
        });
        resolved += 1;
      } else {
        await db.parcel.update({
          where: { id: parcel.id },
          data: { status: "failed" },
        });
        failed += 1;
      }
    } catch {
      await db.parcel.update({
        where: { id: parcel.id },
        data: { status: "failed" },
      });
      failed += 1;
    }
    // V-World 호출 과부하 방지용 짧은 대기
    await sleep(150);
  }

  const remainingPending = await db.parcel.count({ where: { status: "pending" } });

  return { processed: pending.length, resolved, failed, remainingPending };
}
